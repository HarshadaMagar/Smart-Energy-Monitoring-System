import ipaddress
import hashlib
import hmac
import json
import logging
import math
import os
import re
import secrets
import smtplib
import ssl
from email.message import EmailMessage
from datetime import datetime, timedelta, timezone
from functools import wraps
from pathlib import Path
from urllib.parse import quote
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import click
import requests
from dotenv import load_dotenv
from flask import Flask, current_app, jsonify, request, session
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import inspect, select, text
from sqlalchemy.dialects.mysql import BIGINT
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

db = SQLAlchemy()
ID_TYPE = BIGINT(unsigned=True).with_variant(db.Integer, "sqlite")
PUBLIC_ROLES = {"Domestic", "Enterprise"}
ZERO_READING = {
    "voltage": 0,
    "current": 0,
    "power": 0,
    "energy": 0,
    "connected": False,
}


def _utcnow_naive():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Organization(db.Model):
    __tablename__ = "organizations"

    id = db.Column(ID_TYPE, primary_key=True)
    name = db.Column(db.String(160), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=_utcnow_naive)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(ID_TYPE, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False)
    phone_number = db.Column(db.String(16))
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False)
    organization_id = db.Column(ID_TYPE, db.ForeignKey("organizations.id"))
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    email_verified = db.Column(db.Boolean, nullable=False, default=True)
    organization = db.relationship("Organization")


class PasswordResetGrant(db.Model):
    __tablename__ = "password_reset_grants"

    id = db.Column(ID_TYPE, primary_key=True)
    email = db.Column(db.String(255), nullable=False, index=True)
    token_hash = db.Column(db.String(64), nullable=False, unique=True)
    expires_at = db.Column(db.DateTime, nullable=False)


class ContactMessage(db.Model):
    __tablename__ = "contact_messages"

    id = db.Column(ID_TYPE, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), nullable=False)
    phone_number = db.Column(db.String(30), nullable=False)
    subject = db.Column(db.String(160), nullable=False)
    message = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=_utcnow_naive)


class Building(db.Model):
    __tablename__ = "buildings"

    id = db.Column(ID_TYPE, primary_key=True)
    organization_id = db.Column(ID_TYPE, db.ForeignKey("organizations.id"), nullable=False)
    name = db.Column(db.String(160), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=_utcnow_naive)
    rooms = db.relationship("Room", back_populates="building", cascade="all, delete-orphan")


class Room(db.Model):
    __tablename__ = "rooms"

    id = db.Column(ID_TYPE, primary_key=True)
    building_id = db.Column(ID_TYPE, db.ForeignKey("buildings.id"), nullable=False)
    name = db.Column(db.String(160), nullable=False)
    building = db.relationship("Building", back_populates="rooms")


class Appliance(db.Model):
    __tablename__ = "appliances"

    id = db.Column(ID_TYPE, primary_key=True)
    user_id = db.Column(ID_TYPE, db.ForeignKey("users.id"))
    organization_id = db.Column(ID_TYPE, db.ForeignKey("organizations.id"))
    room_id = db.Column(ID_TYPE, db.ForeignKey("rooms.id"))
    name = db.Column(db.String(120), nullable=False)
    hardware_ip = db.Column(db.String(45))
    connected = db.Column(db.Boolean, nullable=False, default=False)
    user = db.relationship("User")
    organization = db.relationship("Organization")
    room = db.relationship("Room")


class EnergyReading(db.Model):
    __tablename__ = "energy_readings"

    id = db.Column(ID_TYPE, primary_key=True)
    appliance_id = db.Column(ID_TYPE, db.ForeignKey("appliances.id"), nullable=False)
    voltage = db.Column(db.Float, nullable=False)
    current = db.Column(db.Float, nullable=False)
    power = db.Column(db.Float, nullable=False)
    energy = db.Column(db.Float, nullable=False)
    recorded_at = db.Column(db.DateTime, nullable=False, default=_utcnow_naive, index=True)


class ConsumptionLimit(db.Model):
    __tablename__ = "consumption_limits"

    id = db.Column(ID_TYPE, primary_key=True)
    organization_id = db.Column(ID_TYPE, db.ForeignKey("organizations.id"), nullable=False)
    building_id = db.Column(ID_TYPE, db.ForeignKey("buildings.id"))
    room_id = db.Column(ID_TYPE, db.ForeignKey("rooms.id"))
    period = db.Column(db.String(12), nullable=False)
    limit_kwh = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=_utcnow_naive)


class UsageAlert(db.Model):
    __tablename__ = "usage_alerts"

    id = db.Column(ID_TYPE, primary_key=True)
    organization_id = db.Column(ID_TYPE, db.ForeignKey("organizations.id"), nullable=False)
    limit_id = db.Column(ID_TYPE, db.ForeignKey("consumption_limits.id"), nullable=False)
    period_key = db.Column(db.String(32), nullable=False)
    usage_kwh = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=_utcnow_naive)
    __table_args__ = (
        db.UniqueConstraint("limit_id", "period_key", name="uq_alert_limit_period"),
    )


class SystemSetting(db.Model):
    __tablename__ = "system_settings"

    key = db.Column(db.String(80), primary_key=True)
    value = db.Column(db.String(255), nullable=False)
    updated_at = db.Column(db.DateTime, nullable=False, default=_utcnow_naive)


def _migrate_existing_schema():
    inspector = inspect(db.engine)
    user_columns = {column["name"] for column in inspector.get_columns("users")}
    migrations = []
    if "phone_number" not in user_columns:
        migrations.append("ALTER TABLE users ADD COLUMN phone_number VARCHAR(16)")
    if "email_verified" not in user_columns:
        migrations.append("ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT 1")
    if db.engine.dialect.name == "sqlite":
        appliance_columns = {column["name"] for column in inspector.get_columns("appliances")}
        if "organization_id" not in user_columns:
            migrations.append("ALTER TABLE users ADD COLUMN organization_id INTEGER")
        if "is_active" not in user_columns:
            migrations.append("ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1")
        if "organization_id" not in appliance_columns:
            migrations.append("ALTER TABLE appliances ADD COLUMN organization_id INTEGER")
        if "room_id" not in appliance_columns:
            migrations.append("ALTER TABLE appliances ADD COLUMN room_id INTEGER")
    if migrations:
        with db.engine.begin() as connection:
            for statement in migrations:
                connection.execute(text(statement))


def _send_password_reset_link(email, reset_url):
    config = current_app.config
    host = config.get("SMTP_HOST")
    sender = config.get("SMTP_FROM")
    if not host or not sender:
        raise RuntimeError("Email delivery is not configured. Set SMTP_HOST and SMTP_FROM.")

    username = config.get("SMTP_USER")
    password = config.get("SMTP_PASSWORD")
    if bool(username) != bool(password):
        raise RuntimeError("Set both SMTP_USER and SMTP_PASSWORD, or leave both empty.")

    message = EmailMessage()
    message["Subject"] = "Reset your VoltWise password"
    message["From"] = sender
    message["To"] = email
    message.set_content(
        "Use the following one-time link to reset your VoltWise password. "
        "It expires in 15 minutes. If you did not request this, ignore this email.\n\n"
        f"{reset_url}"
    )

    port = int(config.get("SMTP_PORT", 587))
    use_ssl = config.get("SMTP_USE_SSL", False)
    if isinstance(use_ssl, str):
        use_ssl = use_ssl.strip().lower() in {"1", "true", "yes"}
    if use_ssl:
        with smtplib.SMTP_SSL(host, port, timeout=10, context=ssl.create_default_context()) as server:
            if username:
                server.login(username, password)
            server.send_message(message)
    else:
        with smtplib.SMTP(host, port, timeout=10) as server:
            server.starttls(context=ssl.create_default_context())
            if username:
                server.login(username, password)
            server.send_message(message)


def _reset_token_hash(token):
    return hmac.new(
        current_app.config["SECRET_KEY"].encode("utf-8"),
        token.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()


def _valid_email(value):
    return bool(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value))


def _private_hardware_ip(value):
    try:
        address = ipaddress.ip_address(value)
    except ValueError:
        return None
    if (
        not address.is_private
        or address.is_loopback
        or address.is_link_local
        or address.is_multicast
        or address.is_reserved
    ):
        return None
    return address


def _parse_hardware_ip_config(raw):
    try:
        entries = json.loads(raw)
    except (json.JSONDecodeError, TypeError) as error:
        raise RuntimeError("HARDWARE_IPS_JSON must be a JSON object mapping appliance names to IP addresses") from error
    if not isinstance(entries, dict):
        raise RuntimeError("HARDWARE_IPS_JSON must be a JSON object mapping appliance names to IP addresses")

    addresses = {}
    for name, value in entries.items():
        if not isinstance(name, str) or not name.strip() or not isinstance(value, str):
            raise RuntimeError("HARDWARE_IPS_JSON entries must have appliance names and string IP addresses")
        address = _private_hardware_ip(value.strip())
        if not address:
            raise RuntimeError(f"HARDWARE_IPS_JSON contains an invalid private IP for appliance '{name}'")
        addresses[name.strip()] = address.compressed
    return addresses


def _finite_readings(payload):
    if not isinstance(payload, dict):
        raise ValueError("Hardware response must be a JSON object")
    values = {}
    for key in ("voltage", "current", "power", "energy"):
        value = payload.get(key)
        if isinstance(value, bool):
            raise ValueError("Hardware reading must be numeric")
        try:
            number = float(value)
        except (TypeError, ValueError) as error:
            raise ValueError("Hardware reading must be numeric") from error
        if not math.isfinite(number) or number < 0:
            raise ValueError("Hardware reading must be finite and non-negative")
        values[key] = number
    return values


def _meter_delta(readings, start=None):
    if not readings:
        return 0.0
    previous = None
    total = 0.0
    for reading in readings:
        energy = reading.energy
        if previous is None:
            if start is None or reading.recorded_at >= start:
                total += energy
        elif energy >= previous:
            if start is None or reading.recorded_at >= start:
                total += energy - previous
        else:
            if start is None or reading.recorded_at >= start:
                total += energy
        previous = energy
    return round(total, 6)


def create_app(test_config=None):
    test_config = test_config or {}
    app = Flask(__name__)
    secret_key = test_config.get("SECRET_KEY") or os.getenv("FLASK_SECRET")
    if not secret_key:
        if test_config.get("TESTING"):
            secret_key = "test-only-secret"
        else:
            raise RuntimeError("Set FLASK_SECRET in the environment before starting Flask.")
    if not test_config.get("TESTING") and (
        len(secret_key) < 32 or secret_key.startswith("replace-with-")
    ):
        raise RuntimeError("FLASK_SECRET must be a random value with at least 32 characters.")
    app.config["SECRET_KEY"] = secret_key
    app.config["SQLALCHEMY_DATABASE_URI"] = (
        test_config.get("DATABASE_URL")
        or os.getenv("DATABASE_URL")
        or f"sqlite:///{Path(app.root_path).parent / 'voltwise.db'}"
    )
    app.config["HARDWARE_ENDPOINT_PATH"] = test_config.get(
        "HARDWARE_ENDPOINT_PATH",
        os.getenv("HARDWARE_ENDPOINT_PATH") or "/json",
    )
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=7)
    app.config["FRONTEND_ORIGIN"] = test_config.get(
        "FRONTEND_ORIGIN",
        os.getenv("FRONTEND_ORIGIN", "http://127.0.0.1:5173"),
    ).rstrip("/")
    app.config["SMTP_HOST"] = test_config.get("SMTP_HOST", os.getenv("SMTP_HOST"))
    app.config["SMTP_PORT"] = test_config.get("SMTP_PORT", os.getenv("SMTP_PORT", "587"))
    app.config["SMTP_USER"] = test_config.get("SMTP_USER", os.getenv("SMTP_USER"))
    app.config["SMTP_PASSWORD"] = test_config.get("SMTP_PASSWORD", os.getenv("SMTP_PASSWORD"))
    app.config["SMTP_FROM"] = test_config.get("SMTP_FROM", os.getenv("SMTP_FROM"))
    app.config["SMTP_USE_SSL"] = test_config.get("SMTP_USE_SSL", os.getenv("SMTP_USE_SSL", "false"))
    try:
        app.config["APP_TIMEZONE"] = ZoneInfo(os.getenv("APP_TIMEZONE", "UTC"))
    except ZoneInfoNotFoundError as error:
        raise RuntimeError("APP_TIMEZONE must be a valid IANA timezone") from error

    app.config["HARDWARE_IPS"] = _parse_hardware_ip_config(
        test_config.get(
            "HARDWARE_IPS_JSON",
            os.getenv("HARDWARE_IPS_JSON", "{}")
        )
    )

    db.init_app(app)

    CORS(
        app,
        origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
        supports_credentials=True,
    )

    with app.app_context():
        db.create_all()
        _migrate_existing_schema()

    def current_user():
        user_id = session.get("user_id")
        if not user_id:
            return None
        user = db.session.scalar(select(User).where(User.id == user_id))
        return user if user and user.is_active else None

    def role_required(*roles):
        def decorator(function):
            @wraps(function)
            def wrapped(*args, **kwargs):
                user = current_user()
                if not user:
                    return jsonify({"error": "Authentication required"}), 401
                if user.role not in roles:
                    return jsonify({"error": "Forbidden"}), 403
                return function(user, *args, **kwargs)
            return wrapped
        return decorator

    def appliance_accessible(user, appliance):
        if user.role == "Domestic":
            return appliance.user_id == user.id
        if user.role == "Enterprise":
            return bool(user.organization_id and appliance.organization_id == user.organization_id)
        return False

    def get_appliance_readings(appliance_id, start=None, end=None):
        statement = select(EnergyReading).where(EnergyReading.appliance_id == appliance_id)
        if start is not None:
            statement = statement.where(EnergyReading.recorded_at >= start)
        if end is not None:
            statement = statement.where(EnergyReading.recorded_at <= end)
        return list(db.session.scalars(statement.order_by(EnergyReading.recorded_at.asc())))

    def period_windows():
        now_local = datetime.now(timezone.utc).astimezone(app.config["APP_TIMEZONE"])
        today = now_local.replace(hour=0, minute=0, second=0, microsecond=0)
        week = (today - timedelta(days=today.weekday()))
        month = today.replace(day=1)

        def to_utc_naive(value):
            return value.astimezone(timezone.utc).replace(tzinfo=None)

        return {
            "today": to_utc_naive(today),
            "weekly": to_utc_naive(week),
            "monthly": to_utc_naive(month),
            "now": _utcnow_naive(),
        }

    def appliance_summary(appliance_id):
        windows = period_windows()
        all_readings = get_appliance_readings(appliance_id, end=windows["now"])
        summary = {"total": _meter_delta(all_readings)}
        for key in ("today", "weekly", "monthly"):
            start = windows[key]
            prior = db.session.scalar(
                select(EnergyReading)
                .where(
                    EnergyReading.appliance_id == appliance_id,
                    EnergyReading.recorded_at < start,
                )
                .order_by(EnergyReading.recorded_at.desc())
                .limit(1)
            )
            window_readings = get_appliance_readings(appliance_id, start=start, end=windows["now"])
            samples = ([prior] if prior else []) + window_readings
            summary[key] = _meter_delta(samples, start=start)
        return summary

    def setting_value(key, default):
        setting = db.session.get(SystemSetting, key)
        return setting.value if setting else default

    def hardware_timeout():
        try:
            return min(2.0, max(0.1, float(setting_value(
                "hardware_poll_timeout",
                os.getenv("HARDWARE_POLL_TIMEOUT", "1.5"),
            ))))
        except ValueError:
            app.logger.exception("Invalid configured hardware polling timeout")
            return 1.5

    def configured_hardware_ip(appliance):
        return app.config["HARDWARE_IPS"].get(appliance.name) or appliance.hardware_ip

    def hardware_endpoint_path():
        path = setting_value(
            "hardware_endpoint_path",
            app.config["HARDWARE_ENDPOINT_PATH"],
        )
        if not re.fullmatch(r"/[A-Za-z0-9/_-]*", path) or path.startswith("//"):
            raise RuntimeError("Configured hardware endpoint path is invalid")
        return path

    def read_hardware(appliance):
        address = _private_hardware_ip(appliance.hardware_ip or "")
        if not address:
            appliance.connected = False
            db.session.commit()
            return dict(ZERO_READING)
        host = f"[{address.compressed}]" if address.version == 6 else address.compressed
        url = f"http://{host}{hardware_endpoint_path()}"
        try:
            timeout = hardware_timeout()
            connect_timeout = min(0.5, timeout)
            response = requests.get(
                url,
                timeout=(connect_timeout, max(0.1, timeout - connect_timeout)),
                allow_redirects=False,
            )
            if response.status_code != 200:
                raise requests.HTTPError(f"Unexpected hardware status: {response.status_code}")
            values = _finite_readings(response.json())
        except (requests.RequestException, ValueError, TypeError) as error:
            app.logger.warning("Hardware poll failed for appliance %s: %s", appliance.id, error)
            appliance.connected = False
            db.session.commit()
            return dict(ZERO_READING)

        db.session.add(EnergyReading(appliance_id=appliance.id, **values))
        appliance.connected = True
        db.session.commit()
        return {**values, "connected": True}

    def current_period(period):
        windows = period_windows()
        start = windows[period]
        today_local = datetime.now(timezone.utc).astimezone(app.config["APP_TIMEZONE"]).date()
        if period == "today":
            key = today_local.isoformat()
        elif period == "weekly":
            key = start.date().isoformat()
        elif period == "monthly":
            key = today_local.strftime("%Y-%m")
        else:
            key = "all-time"
        return start, windows["now"], key

    def organization_usage(organization_id, period, building_id=None, room_id=None):
        appliances_query = select(Appliance.id).where(Appliance.organization_id == organization_id)
        if building_id:
            room_ids = select(Room.id).where(Room.building_id == building_id)
            appliances_query = appliances_query.where(Appliance.room_id.in_(room_ids))
        if room_id:
            appliances_query = appliances_query.where(Appliance.room_id == room_id)
        appliance_ids = list(db.session.scalars(appliances_query))
        usage_period = {"daily": "today"}.get(period, period)
        start, end, period_key = current_period(usage_period)
        total = 0.0
        for appliance_id in appliance_ids:
            prior = db.session.scalar(
                select(EnergyReading)
                .where(
                    EnergyReading.appliance_id == appliance_id,
                    EnergyReading.recorded_at < start,
                )
                .order_by(EnergyReading.recorded_at.desc())
                .limit(1)
            )
            readings = get_appliance_readings(appliance_id, start=start, end=end)
            total += _meter_delta(([prior] if prior else []) + readings, start=start)
        return round(total, 6), period_key

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    @app.post("/api/auth/register")
    def register():
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        phone_number = str(data.get("phone_number", "")).strip()
        password = str(data.get("password", ""))
        role = str(data.get("role", "")).strip()

        if not name or not email or not password or role not in PUBLIC_ROLES:
            return jsonify({"error": "Name, email, password, and a valid role are required"}), 400
        if not _valid_email(email):
            return jsonify({"error": "Enter a valid email address"}), 400
        if len(phone_number) != 10 or not phone_number.isascii() or not phone_number.isdigit():
            return jsonify({"error": "Contact number must contain exactly 10 digits"}), 400
        if len(password) < 8:
            return jsonify({"error": "Password must be at least 8 characters"}), 400
        if db.session.scalar(select(User).where(User.email == email)):
            return jsonify({"error": "An account with that email already exists"}), 409

        organization = Organization(name=f"{name}'s organization") if role == "Enterprise" else None
        if organization:
            db.session.add(organization)
            db.session.flush()
        user = User(
            name=name,
            email=email,
            phone_number=f"+91{phone_number}",
            password_hash=generate_password_hash(password),
            role=role,
            organization_id=organization.id if organization else None,
            is_active=True,
            email_verified=True,
        )
        db.session.add(user)
        db.session.commit()
        session.permanent = True
        session["user_id"] = user.id
        return jsonify({"id": user.id, "name": user.name, "email": user.email, "role": user.role}), 201

    @app.post("/api/auth/login")
    def login():
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        role = str(data.get("role", "")).strip()
        if not _valid_email(email):
            return jsonify({"error": "Enter a valid email address"}), 400
        if role and role not in {"Domestic", "Enterprise", "System Admin"}:
            return jsonify({"error": "Choose a valid account type"}), 400
        user = db.session.scalar(select(User).where(User.email == email))
        if (
            not user
            or not user.is_active
            or (role and user.role != role)
            or not check_password_hash(user.password_hash, password)
        ):
            return jsonify({"error": "Invalid email or password"}), 401

        if not user.email_verified:
            user.email_verified = True
        session.permanent = True
        session["user_id"] = user.id
        db.session.commit()
        return jsonify({"id": user.id, "name": user.name, "email": user.email, "role": user.role})

    @app.post("/api/auth/forgot-password")
    def forgot_password():
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        if not _valid_email(email):
            return jsonify({"error": "Enter a valid email address"}), 400

        user = db.session.scalar(select(User).where(
            User.email == email,
            User.is_active.is_(True),
        ))
        if user:
            now = _utcnow_naive()
            existing_grant = db.session.scalar(select(PasswordResetGrant).where(
                PasswordResetGrant.email == email,
                PasswordResetGrant.expires_at > now,
            ))
            if not existing_grant:
                token = secrets.token_urlsafe(32)
                db.session.execute(db.delete(PasswordResetGrant).where(
                    PasswordResetGrant.email == email,
                ))
                db.session.add(PasswordResetGrant(
                    email=email,
                    token_hash=_reset_token_hash(token),
                    expires_at=now + timedelta(minutes=15),
                ))
                db.session.commit()
                reset_url = (
                    f"{current_app.config['FRONTEND_ORIGIN']}/"
                    f"#reset_token={quote(token, safe='')}"
                )
                try:
                    _send_password_reset_link(email, reset_url)
                except (RuntimeError, OSError, smtplib.SMTPException, ValueError):
                    current_app.logger.exception("Unable to send password reset email")
                    db.session.execute(db.delete(PasswordResetGrant).where(
                        PasswordResetGrant.email == email,
                    ))
                    db.session.commit()
        return jsonify({
            "message": "If an active account exists, a password reset link has been sent. Check your email shortly."
        })

    @app.post("/api/auth/reset-password")
    def reset_password():
        data = request.get_json(silent=True) or {}
        token = str(data.get("token", ""))
        password = str(data.get("password", ""))
        confirm_password = str(data.get("confirm_password", ""))
        if len(password) < 8:
            return jsonify({"error": "Password must be at least 8 characters"}), 400
        if password != confirm_password:
            return jsonify({"error": "Passwords do not match"}), 400

        grant = db.session.scalar(
            select(PasswordResetGrant).where(
                PasswordResetGrant.token_hash == _reset_token_hash(token),
            )
        ) if re.fullmatch(r"[A-Za-z0-9_-]{43}", token) else None
        if not grant or grant.expires_at <= _utcnow_naive():
            if grant:
                db.session.delete(grant)
                db.session.commit()
            return jsonify({"error": "The password reset request is invalid or expired"}), 401

        user = db.session.scalar(select(User).where(User.email == grant.email, User.is_active.is_(True)))
        if not user:
            db.session.delete(grant)
            db.session.commit()
            return jsonify({"error": "The password reset request is invalid or expired"}), 401
        user.password_hash = generate_password_hash(password)
        db.session.delete(grant)
        db.session.commit()
        return jsonify({"message": "Password reset successfully"})

    @app.post("/api/contact")
    def submit_contact_message():
        data = request.get_json(silent=True) or {}
        full_name = str(data.get("full_name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        phone_number = str(data.get("phone_number", "")).strip()
        subject = str(data.get("subject", "")).strip()
        message = str(data.get("message", "")).strip()

        if not full_name or len(full_name) > 120:
            return jsonify({"error": "Enter your name (up to 120 characters)."}), 400
        if not _valid_email(email) or len(email) > 255:
            return jsonify({"error": "Enter a valid email address."}), 400
        if not re.fullmatch(r"\+?[0-9][0-9\s()-]{6,19}", phone_number):
            return jsonify({"error": "Enter a valid phone number."}), 400
        if not subject or len(subject) > 160:
            return jsonify({"error": "Enter a subject (up to 160 characters)."}), 400
        if not message or len(message) > 5000:
            return jsonify({"error": "Enter a message (up to 5000 characters)."}), 400

        db.session.add(ContactMessage(
            full_name=full_name,
            email=email,
            phone_number=phone_number,
            subject=subject,
            message=message,
        ))
        db.session.commit()
        return jsonify({"message": "Your message has been received."}), 201

    @app.post("/api/auth/logout")
    def logout():
        session.clear()
        return jsonify({"status": "logged out"})

    @app.get("/api/auth/me")
    def me():
        user = current_user()
        if not user:
            return jsonify({"error": "Authentication required"}), 401
        return jsonify({"id": user.id, "name": user.name, "email": user.email, "role": user.role})

    @app.get("/api/domestic")
    @role_required("Domestic")
    def domestic(user):
        return jsonify({"message": "Domestic dashboard", "user": user.name})

    @app.get("/api/domestic/appliances")
    @role_required("Domestic")
    def domestic_appliances(user):
        appliances = db.session.scalars(
            select(Appliance).where(Appliance.user_id == user.id).order_by(Appliance.id)
        )
        return jsonify([serialize_appliance(item) for item in appliances])

    @app.post("/api/domestic/appliances")
    @role_required("Domestic")
    def create_domestic_appliance(user):
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        if not name or len(name) > 120:
            return jsonify({"error": "Appliance name is required and must be at most 120 characters"}), 400
        appliance = Appliance(user_id=user.id, name=name)
        db.session.add(appliance)
        db.session.commit()
        return jsonify(serialize_appliance(appliance)), 201

    def serialize_appliance(appliance):
        return {
            "id": appliance.id,
            "name": appliance.name,
            "hardware_configured": bool(configured_hardware_ip(appliance)),
            "connected": appliance.connected,
            "room_id": appliance.room_id,
        }

    def owned_appliance_or_404(user, appliance_id):
        appliance = db.session.get(Appliance, appliance_id)
        if not appliance or not appliance_accessible(user, appliance):
            return None
        return appliance

    @app.post("/api/domestic/appliances/<int:appliance_id>/connect")
    @role_required("Domestic")
    def connect_domestic_appliance(user, appliance_id):
        appliance = owned_appliance_or_404(user, appliance_id)
        if not appliance:
            return jsonify({"error": "Appliance not found"}), 404
        data = request.get_json(silent=True) or {}
        hardware_ip = (
            data.get("hardware_ip")
            if "hardware_ip" in data
            else configured_hardware_ip(appliance)
        )
        address = _private_hardware_ip(str(hardware_ip or "").strip())
        if not address:
            return jsonify({"error": "No valid private hardware IP is configured for this appliance"}), 400
        appliance.hardware_ip = address.compressed
        appliance.connected = True
        db.session.commit()
        return jsonify(serialize_appliance(appliance))

    @app.post("/api/domestic/appliances/<int:appliance_id>/disconnect")
    @role_required("Domestic")
    def disconnect_domestic_appliance(user, appliance_id):
        appliance = owned_appliance_or_404(user, appliance_id)
        if not appliance:
            return jsonify({"error": "Appliance not found"}), 404
        appliance.hardware_ip = None
        appliance.connected = False
        db.session.commit()
        return jsonify(serialize_appliance(appliance))

    @app.get("/api/domestic/appliances/<int:appliance_id>/readings")
    @role_required("Domestic")
    def domestic_readings(user, appliance_id):
        appliance = owned_appliance_or_404(user, appliance_id)
        if not appliance:
            return jsonify({"error": "Appliance not found"}), 404
        if not appliance.connected or not appliance.hardware_ip:
            return jsonify(dict(ZERO_READING))
        return jsonify(read_hardware(appliance))

    @app.get("/api/domestic/appliances/<int:appliance_id>/summary")
    @role_required("Domestic")
    def domestic_summary(user, appliance_id):
        appliance = owned_appliance_or_404(user, appliance_id)
        if not appliance:
            return jsonify({"error": "Appliance not found"}), 404
        return jsonify(appliance_summary(appliance.id))

    @app.get("/api/enterprise")
    @role_required("Enterprise")
    def enterprise(user):
        return jsonify({"message": "Enterprise dashboard", "user": user.name})

    @app.post("/api/enterprise/buildings")
    @role_required("Enterprise")
    def create_building(user):
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        if not name or len(name) > 160:
            return jsonify({"error": "Building name is required and must be at most 160 characters"}), 400
        building = Building(organization_id=user.organization_id, name=name)
        db.session.add(building)
        db.session.commit()
        return jsonify({"id": building.id, "name": building.name}), 201

    @app.post("/api/enterprise/buildings/<int:building_id>/rooms")
    @role_required("Enterprise")
    def create_room(user, building_id):
        building = db.session.get(Building, building_id)
        if not building or building.organization_id != user.organization_id:
            return jsonify({"error": "Building not found"}), 404
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        if not name or len(name) > 160:
            return jsonify({"error": "Room name is required and must be at most 160 characters"}), 400
        room = Room(building_id=building.id, name=name)
        db.session.add(room)
        db.session.commit()
        return jsonify({"id": room.id, "name": room.name, "building_id": building.id}), 201

    @app.post("/api/enterprise/rooms/<int:room_id>/appliances")
    @role_required("Enterprise")
    def create_enterprise_appliance(user, room_id):
        room = db.session.get(Room, room_id)
        if not room or room.building.organization_id != user.organization_id:
            return jsonify({"error": "Room not found"}), 404
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        if not name or len(name) > 120:
            return jsonify({"error": "Appliance name is required"}), 400
        appliance = Appliance(
            user_id=user.id,
            organization_id=user.organization_id,
            room_id=room.id,
            name=name,
        )
        db.session.add(appliance)
        db.session.commit()
        return jsonify(serialize_appliance(appliance)), 201

    @app.post("/api/enterprise/appliances/<int:appliance_id>/connect")
    @role_required("Enterprise")
    def connect_enterprise_appliance(user, appliance_id):
        appliance = owned_appliance_or_404(user, appliance_id)
        if not appliance:
            return jsonify({"error": "Appliance not found"}), 404
        data = request.get_json(silent=True) or {}
        hardware_ip = data.get("hardware_ip") if "hardware_ip" in data else configured_hardware_ip(appliance)
        address = _private_hardware_ip(str(hardware_ip or "").strip())
        if not address:
            return jsonify({"error": "No valid private hardware IP is configured for this appliance"}), 400
        appliance.hardware_ip = address.compressed
        appliance.connected = True
        db.session.commit()
        return jsonify(serialize_appliance(appliance))

    @app.get("/api/enterprise/appliances/<int:appliance_id>/readings")
    @role_required("Enterprise")
    def enterprise_readings(user, appliance_id):
        appliance = owned_appliance_or_404(user, appliance_id)
        if not appliance:
            return jsonify({"error": "Appliance not found"}), 404
        if not appliance.connected or not appliance.hardware_ip:
            return jsonify(dict(ZERO_READING))
        return jsonify(read_hardware(appliance))

    @app.post("/api/enterprise/appliances/<int:appliance_id>/disconnect")
    @role_required("Enterprise")
    def disconnect_enterprise_appliance(user, appliance_id):
        appliance = owned_appliance_or_404(user, appliance_id)
        if not appliance:
            return jsonify({"error": "Appliance not found"}), 404
        appliance.hardware_ip = None
        appliance.connected = False
        db.session.commit()
        return jsonify(serialize_appliance(appliance))

    @app.post("/api/enterprise/limits")
    @role_required("Enterprise")
    def create_or_update_limit(user):
        data = request.get_json(silent=True) or {}
        period = str(data.get("period", "")).lower()
        try:
            limit_kwh = float(data.get("limit_kwh"))
        except (TypeError, ValueError):
            return jsonify({"error": "limit_kwh must be a positive number"}), 400
        if period not in {"daily", "weekly", "monthly"} or not math.isfinite(limit_kwh) or limit_kwh <= 0:
            return jsonify({"error": "Use a positive limit and period daily, weekly, or monthly"}), 400
        room_id = data.get("room_id")
        building_id = data.get("building_id")
        if room_id is not None:
            room = db.session.get(Room, room_id)
            if not room or room.building.organization_id != user.organization_id:
                return jsonify({"error": "Room not found"}), 404
            building_id = room.building_id
        if building_id is not None:
            building = db.session.get(Building, building_id)
            if not building or building.organization_id != user.organization_id:
                return jsonify({"error": "Building not found"}), 404
        existing = db.session.scalar(
            select(ConsumptionLimit).where(
                ConsumptionLimit.organization_id == user.organization_id,
                ConsumptionLimit.building_id == building_id,
                ConsumptionLimit.room_id == room_id,
                ConsumptionLimit.period == period,
            )
        )
        limit = existing or ConsumptionLimit(
            organization_id=user.organization_id,
            building_id=building_id,
            room_id=room_id,
            period=period,
            limit_kwh=limit_kwh,
        )
        limit.limit_kwh = limit_kwh
        db.session.add(limit)
        db.session.commit()
        return jsonify({
            "id": limit.id,
            "period": limit.period,
            "limit_kwh": limit.limit_kwh,
            "building_id": limit.building_id,
            "room_id": limit.room_id,
        }), 201

    @app.get("/api/enterprise/overview")
    @role_required("Enterprise")
    def enterprise_overview(user):
        buildings = db.session.scalars(
            select(Building)
            .where(Building.organization_id == user.organization_id)
            .order_by(Building.name)
        )
        building_data = []
        for building in buildings:
            rooms_data = []
            for room in sorted(building.rooms, key=lambda item: item.name):
                appliances = db.session.scalars(
                    select(Appliance).where(
                        Appliance.organization_id == user.organization_id,
                        Appliance.room_id == room.id,
                    )
                )
                appliance_data = []
                for appliance in appliances:
                    summary = appliance_summary(appliance.id)
                    appliance_data.append({
                        **serialize_appliance(appliance),
                        "summary": summary,
                    })
                rooms_data.append({
                    "id": room.id,
                    "name": room.name,
                    "appliances": appliance_data,
                })
            building_data.append({
                "id": building.id,
                "name": building.name,
                "rooms": rooms_data,
            })

        limits = db.session.scalars(
            select(ConsumptionLimit).where(
                ConsumptionLimit.organization_id == user.organization_id
            )
        )
        limit_data = []
        alerts = []
        for limit in limits:
            usage, period_key = organization_usage(
                user.organization_id,
                limit.period,
                limit.building_id,
                limit.room_id,
            )
            item = {
                "id": limit.id,
                "period": limit.period,
                "limit_kwh": limit.limit_kwh,
                "usage_kwh": usage,
                "building_id": limit.building_id,
                "room_id": limit.room_id,
            }
            limit_data.append(item)
            if usage > limit.limit_kwh:
                alert = db.session.scalar(
                    select(UsageAlert).where(
                        UsageAlert.limit_id == limit.id,
                        UsageAlert.period_key == period_key,
                    )
                )
                if not alert:
                    alert = UsageAlert(
                        organization_id=user.organization_id,
                        limit_id=limit.id,
                        period_key=period_key,
                        usage_kwh=usage,
                    )
                    db.session.add(alert)
                else:
                    alert.usage_kwh = usage
                alerts.append({
                    "id": alert.id,
                    "limit_id": limit.id,
                    "period": limit.period,
                    "usage_kwh": usage,
                    "limit_kwh": limit.limit_kwh,
                    "period_key": period_key,
                })
        db.session.commit()
        return jsonify({
            "buildings": building_data,
            "limits": limit_data,
            "alerts": alerts,
        })

    @app.get("/api/admin")
    @role_required("System Admin")
    def admin(user):
        return jsonify({"message": "System admin dashboard", "user": user.name})

    @app.get("/api/admin/users")
    @role_required("System Admin")
    def admin_users(user):
        users = db.session.scalars(
            select(User)
            .where(User.role.in_(("Domestic", "Enterprise")))
            .order_by(User.id)
        )
        return jsonify([{
            "id": item.id,
            "name": item.name,
            "email": item.email,
            "role": item.role,
            "is_active": item.is_active,
        } for item in users])

    @app.get("/api/admin/system-admins")
    @role_required("System Admin")
    def admin_system_admins(admin_user):
        admins = db.session.scalars(
            select(User)
            .where(User.role == "System Admin")
            .order_by(User.id)
        )
        return jsonify([{
            "id": item.id,
            "name": item.name,
            "email": item.email,
        } for item in admins])

    @app.post("/api/admin/system-admins")
    @role_required("System Admin")
    def create_system_admin_account(admin_user):
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        confirm_password = str(data.get("confirm_password", ""))

        if not name or len(name) > 120:
            return jsonify({"error": "Admin name is required and must be at most 120 characters"}), 400
        if not _valid_email(email) or len(email) > 255:
            return jsonify({"error": "Enter a valid email address"}), 400
        if len(password) < 8:
            return jsonify({"error": "Password must be at least 8 characters"}), 400
        if password != confirm_password:
            return jsonify({"error": "Passwords do not match"}), 400
        if db.session.scalar(select(User).where(User.email == email)):
            return jsonify({"error": "An account with that email already exists"}), 409

        admin_account = User(
            name=name,
            email=email,
            password_hash=generate_password_hash(password),
            role="System Admin",
            is_active=True,
            email_verified=True,
        )
        db.session.add(admin_account)
        db.session.commit()
        return jsonify({
            "id": admin_account.id,
            "name": admin_account.name,
            "email": admin_account.email,
            "role": admin_account.role,
        }), 201

    @app.post("/api/admin/accounts")
    @role_required("System Admin")
    def create_admin_managed_account(admin_user):
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        phone_number = str(data.get("phone_number", "")).strip()
        password = str(data.get("password", ""))
        confirm_password = str(data.get("confirm_password", ""))
        role = str(data.get("role", "")).strip()

        if not name or len(name) > 120:
            return jsonify({"error": "Name is required and must be at most 120 characters"}), 400
        if not _valid_email(email) or len(email) > 255:
            return jsonify({"error": "Enter a valid email address"}), 400
        if role not in {"Domestic", "Enterprise", "System Admin"}:
            return jsonify({"error": "Choose a valid account type"}), 400
        if role in PUBLIC_ROLES and (
            len(phone_number) != 10 or not phone_number.isascii() or not phone_number.isdigit()
        ):
            return jsonify({"error": "Contact number must contain exactly 10 digits"}), 400
        if len(password) < 8:
            return jsonify({"error": "Password must be at least 8 characters"}), 400
        if password != confirm_password:
            return jsonify({"error": "Passwords do not match"}), 400
        if db.session.scalar(select(User).where(User.email == email)):
            return jsonify({"error": "An account with that email already exists"}), 409

        organization = Organization(name=f"{name}'s organization") if role == "Enterprise" else None
        if organization:
            db.session.add(organization)
            db.session.flush()
        account = User(
            name=name,
            email=email,
            phone_number=f"+91{phone_number}" if phone_number else None,
            password_hash=generate_password_hash(password),
            role=role,
            organization_id=organization.id if organization else None,
            is_active=True,
            email_verified=True,
        )
        db.session.add(account)
        db.session.commit()
        return jsonify({
            "id": account.id,
            "name": account.name,
            "email": account.email,
            "role": account.role,
        }), 201

    @app.patch("/api/admin/users/<int:user_id>")
    @role_required("System Admin")
    def admin_update_user(admin_user, user_id):
        user = db.session.get(User, user_id)
        if not user or user.role not in {"Domestic", "Enterprise"}:
            return jsonify({"error": "User not found"}), 404
        data = request.get_json(silent=True) or {}
        if "role" in data:
            return jsonify({"error": "User roles cannot be changed through this endpoint"}), 400
        if "name" in data:
            name = str(data["name"]).strip()
            if not name or len(name) > 120:
                return jsonify({"error": "Name is required and must be at most 120 characters"}), 400
            user.name = name
        if "is_active" in data:
            if not isinstance(data["is_active"], bool):
                return jsonify({"error": "is_active must be a boolean"}), 400
            user.is_active = data["is_active"]
        db.session.commit()
        return jsonify({"id": user.id, "name": user.name, "email": user.email, "role": user.role, "is_active": user.is_active})

    @app.get("/api/admin/connections")
    @role_required("System Admin")
    def admin_connections(user):
        appliances = db.session.scalars(
            select(Appliance).order_by(Appliance.id)
        )
        devices = []
        for appliance in appliances:
            latest_reading = db.session.scalar(
                select(EnergyReading)
                .where(EnergyReading.appliance_id == appliance.id)
                .order_by(EnergyReading.recorded_at.desc())
                .limit(1)
            )
            devices.append({
                "id": appliance.id,
                "name": appliance.name,
                "status": "Online" if appliance.connected else "Offline",
                "last_seen": (
                    latest_reading.recorded_at.replace(tzinfo=timezone.utc).isoformat()
                    if latest_reading else None
                ),
                "owner": appliance.user.name if appliance.user else None,
            })
        return jsonify(devices)

    @app.get("/api/admin/settings")
    @role_required("System Admin")
    def admin_settings(user):
        timeout = hardware_timeout()
        return jsonify({
            "hardware_poll_timeout": timeout,
            "hardware_endpoint_path": hardware_endpoint_path(),
        })

    @app.put("/api/admin/settings")
    @role_required("System Admin")
    def update_admin_settings(user):
        data = request.get_json(silent=True) or {}
        if not data or set(data) - {"hardware_poll_timeout", "hardware_endpoint_path"}:
            return jsonify({"error": "Only hardware_poll_timeout and hardware_endpoint_path can be updated"}), 400
        settings = {}
        if "hardware_poll_timeout" in data:
            try:
                timeout = float(data["hardware_poll_timeout"])
            except (TypeError, ValueError):
                return jsonify({"error": "hardware_poll_timeout must be between 0.1 and 2 seconds"}), 400
            if not math.isfinite(timeout) or not 0.1 <= timeout <= 2:
                return jsonify({"error": "hardware_poll_timeout must be between 0.1 and 2 seconds"}), 400
            settings["hardware_poll_timeout"] = str(timeout)
        if "hardware_endpoint_path" in data:
            path = str(data["hardware_endpoint_path"])
            if not re.fullmatch(r"/[A-Za-z0-9/_-]*", path) or path.startswith("//"):
                return jsonify({"error": "hardware_endpoint_path must be a local absolute path"}), 400
            settings["hardware_endpoint_path"] = path
        for key, value in settings.items():
            setting = db.session.get(SystemSetting, key)
            if setting:
                setting.value = value
                setting.updated_at = _utcnow_naive()
            else:
                db.session.add(SystemSetting(key=key, value=value))
        db.session.commit()
        return jsonify({
            "hardware_poll_timeout": hardware_timeout(),
            "hardware_endpoint_path": hardware_endpoint_path(),
        })

    @app.cli.command("create-system-admin")
    def create_system_admin():
        name = click.prompt("Admin name").strip()
        email = click.prompt("Admin email").strip().lower()
        password = click.prompt("Password", hide_input=True)
        confirmation = click.prompt("Confirm password", hide_input=True)
        if not name or len(name) > 120:
            raise click.ClickException("Admin name is required and must be at most 120 characters.")
        if not _valid_email(email):
            raise click.ClickException("Enter a valid email address.")
        if db.session.scalar(select(User).where(User.email == email)):
            raise click.ClickException("An account with that email already exists.")
        if len(password) < 8:
            raise click.ClickException("Password must be at least 8 characters.")
        if password != confirmation:
            raise click.ClickException("Passwords do not match.")

        db.session.add(User(
            name=name,
            email=email,
            password_hash=generate_password_hash(password),
            role="System Admin",
            is_active=True,
        ))
        db.session.commit()
        click.echo(f"Created System Admin account for {email}.")

    return app


def serialize_appliance(appliance):
    return {
        "id": appliance.id,
        "name": appliance.name,
        "connected": appliance.connected,
        "room_id": appliance.room_id,
    }


if __name__ == "__main__":
    create_app().run(host="127.0.0.1", port=5000, debug=True)
