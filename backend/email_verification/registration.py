import smtplib

from flask import Blueprint, current_app, jsonify, request, session
from sqlalchemy import select
from werkzeug.security import generate_password_hash


def create_registration_blueprint(
    *,
    db,
    user_model,
    organization_model,
    public_roles,
    email_is_valid,
    issue_email_challenge,
    consume_email_challenge,
    cooldown_error,
    resend_cooldown_seconds,
):
    registration = Blueprint("registration_verification", __name__)

    def verification_response(email, retry_after=None):
        return jsonify({
            "verification_required": True,
            "email": email,
            "retry_after": retry_after or resend_cooldown_seconds,
        }), 202

    def email_delivery_error():
        current_app.logger.exception("Unable to send registration verification email")
        return jsonify({
            "error": "Unable to send a verification email. Check the email server settings and try again.",
        }), 503

    @registration.post("/api/auth/register")
    def register():
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        phone_number = str(data.get("phone_number", "")).strip()
        password = str(data.get("password", ""))
        role = str(data.get("role", "")).strip()

        if not name or not email or not password or role not in public_roles:
            return jsonify({"error": "Name, email, password, and a valid role are required"}), 400
        if not email_is_valid(email):
            return jsonify({"error": "Enter a valid email address"}), 400
        if not re_fullmatch_phone(phone_number):
            return jsonify({"error": "Contact number must contain exactly 10 digits"}), 400
        if len(password) < 8:
            return jsonify({"error": "Password must be at least 8 characters"}), 400

        user = db.session.scalar(select(user_model).where(user_model.email == email))
        if user and user.email_verified:
            return jsonify({"error": "An account with that email already exists"}), 409
        created_user = user is None
        if not user:
            organization = (
                organization_model(name=f"{name}'s organization")
                if role == "Enterprise"
                else None
            )
            if organization:
                db.session.add(organization)
                db.session.flush()
            user = user_model(
                name=name,
                email=email,
                phone_number=f"+91{phone_number}",
                password_hash=generate_password_hash(password),
                role=role,
                organization_id=organization.id if organization else None,
                is_active=False,
                email_verified=False,
            )
            db.session.add(user)
            db.session.commit()

        try:
            issue_email_challenge(email, "registration")
        except cooldown_error as error:
            return verification_response(email, error.retry_after)
        except (RuntimeError, OSError, smtplib.SMTPException, ValueError):
            if created_user:
                organization_id = user.organization_id
                db.session.delete(user)
                if organization_id:
                    organization = db.session.get(organization_model, organization_id)
                    if organization:
                        db.session.delete(organization)
                db.session.commit()
            return email_delivery_error()

        return verification_response(email)

    @registration.post("/api/auth/register/resend")
    def resend_registration_code():
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        if not email_is_valid(email):
            return jsonify({"error": "Enter a valid email address"}), 400

        user = db.session.scalar(
            select(user_model).where(
                user_model.email == email,
                user_model.email_verified.is_(False),
            )
        )
        if not user:
            return jsonify({
                "message": "If a registration is awaiting verification, a code has been sent.",
            })

        try:
            issue_email_challenge(email, "registration")
        except cooldown_error as error:
            return jsonify({
                "error": f"Request another code in {error.retry_after} seconds.",
                "retry_after": error.retry_after,
            }), 429
        except (RuntimeError, OSError, smtplib.SMTPException, ValueError):
            return email_delivery_error()
        return jsonify({"message": "A new registration verification code has been sent."}), 202

    @registration.post("/api/auth/register/verify")
    def verify_registration():
        data = request.get_json(silent=True) or {}
        email = str(data.get("email", "")).strip().lower()
        code = str(data.get("code", "")).strip()
        if not email_is_valid(email):
            return jsonify({"error": "Enter a valid email address"}), 400

        user = db.session.scalar(
            select(user_model).where(
                user_model.email == email,
                user_model.email_verified.is_(False),
            )
        )
        if not user or not consume_email_challenge(email, "registration", code):
            return jsonify({"error": "The verification code is invalid or expired"}), 401

        user.email_verified = True
        user.is_active = True
        session.permanent = True
        session["user_id"] = user.id
        db.session.commit()
        return jsonify({
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
        })

    return registration


def re_fullmatch_phone(value):
    return len(value) == 10 and value.isascii() and value.isdigit()
