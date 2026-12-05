import sqlite3
from datetime import datetime, timedelta, timezone
from unittest.mock import Mock, patch

import pytest

import app as app_module
from werkzeug.security import generate_password_hash
from app import (
    Appliance,
    Building,
    ContactMessage,
    ConsumptionLimit,
    EmailChallenge,
    EnergyReading,
    Organization,
    PasswordResetGrant,
    Room,
    User,
    create_app,
    db,
)


@pytest.fixture()
def client():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-secret",
        "DATABASE_URL": "sqlite:///:memory:",
    })
    with app.test_client() as test_client:
        yield test_client


def register(client, role="Domestic", email="person@example.com", phone_number="9876543210"):
    sent_codes = []
    with patch.object(
        app_module,
        "_send_auth_code",
        side_effect=lambda address, purpose, code: sent_codes.append((address, purpose, code)),
    ):
        response = client.post("/api/auth/register", json={
            "name": "VoltWise User",
            "email": email,
            "phone_number": phone_number,
            "password": "securepass123",
            "role": role,
        })
    if response.status_code == 202:
        return client.post("/api/auth/register/verify", json={
            "email": email,
            "code": sent_codes[0][2],
        })
    return response


def create_admin_session(client, email="admin@example.com"):
    with client.application.app_context():
        admin = User(
            name="System Admin",
            email=email,
            phone_number="+911234567890",
            password_hash=generate_password_hash("securepass123"),
            role="System Admin",
        )
        db.session.add(admin)
        db.session.commit()
        admin_id = admin.id
    with client.session_transaction() as session:
        session["user_id"] = admin_id


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_non_test_app_requires_a_real_flask_secret(monkeypatch):
    monkeypatch.delenv("FLASK_SECRET", raising=False)
    with pytest.raises(RuntimeError, match="FLASK_SECRET"):
        create_app({"DATABASE_URL": "sqlite:///:memory:"})


def test_existing_users_remain_verified_after_schema_migration(tmp_path):
    database_path = tmp_path / "legacy.sqlite"
    with sqlite3.connect(database_path) as connection:
        connection.execute("""
            CREATE TABLE users (
                id INTEGER PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                role VARCHAR(20) NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT 1
            )
        """)
        connection.execute(
            "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
            ("Existing User", "existing@example.com", "hashed-password", "Domestic"),
        )

    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-secret",
        "DATABASE_URL": f"sqlite:///{database_path.as_posix()}",
    })
    with app.app_context():
        existing_user = User.query.filter_by(email="existing@example.com").one()
        assert existing_user.email_verified is True


def test_register_login_and_role_route(client, monkeypatch):
    registered = register(client)
    assert registered.status_code == 200

    response = client.get("/api/domestic")
    assert response.status_code == 200

    client.post("/api/auth/logout")
    sent_codes = []
    monkeypatch.setattr(app_module, "_send_auth_code", lambda email, purpose, code: sent_codes.append((email, purpose, code)))
    login = client.post("/api/auth/login", json={
        "email": "person@example.com",
        "password": "securepass123",
    })
    assert login.status_code == 202
    assert login.get_json()["verification_required"] is True
    assert login.get_json()["retry_after"] == app_module.OTP_RESEND_COOLDOWN_SECONDS
    assert sent_codes[0][:2] == ("person@example.com", "login")
    assert client.post("/api/auth/login", json={
        "email": "person@example.com",
        "password": "securepass123",
    }).status_code == 429
    verified = client.post("/api/auth/login/verify", json={
        "email": "person@example.com",
        "code": sent_codes[0][2],
    })
    assert verified.status_code == 200
    assert verified.get_json()["role"] == "Domestic"


def test_registration_requires_email_verification_before_account_activation(client, monkeypatch):
    sent_codes = []
    monkeypatch.setattr(
        app_module,
        "_send_auth_code",
        lambda email, purpose, code: sent_codes.append((email, purpose, code)),
    )
    payload = {
        "name": "VoltWise User",
        "email": "new-user@example.com",
        "phone_number": "9876543210",
        "password": "securepass123",
        "role": "Domestic",
    }

    registered = client.post("/api/auth/register", json=payload)
    assert registered.status_code == 202
    assert registered.get_json()["verification_required"] is True
    assert sent_codes[0][:2] == ("new-user@example.com", "registration")
    assert client.get("/api/domestic").status_code == 401
    assert client.post("/api/auth/login", json={
        "email": payload["email"],
        "password": payload["password"],
    }).status_code == 401

    with client.application.app_context():
        pending_user = User.query.filter_by(email=payload["email"]).one()
        challenge = EmailChallenge.query.filter_by(
            email=payload["email"],
            purpose="registration",
        ).one()
        assert pending_user.is_active is False
        assert pending_user.email_verified is False
        assert challenge.code_hash != sent_codes[0][2]

    invalid = client.post("/api/auth/register/verify", json={
        "email": payload["email"],
        "code": "not-a-code",
    })
    assert invalid.status_code == 401
    verified = client.post("/api/auth/register/verify", json={
        "email": payload["email"],
        "code": sent_codes[0][2],
    })
    assert verified.status_code == 200
    assert verified.get_json()["role"] == "Domestic"
    assert client.get("/api/domestic").status_code == 200
    assert client.post("/api/auth/register/verify", json={
        "email": payload["email"],
        "code": sent_codes[0][2],
    }).status_code == 401

    with client.application.app_context():
        verified_user = User.query.filter_by(email=payload["email"]).one()
        assert verified_user.is_active is True
        assert verified_user.email_verified is True
        assert EmailChallenge.query.filter_by(
            email=payload["email"],
            purpose="registration",
        ).count() == 0


def test_registration_resend_respects_email_code_cooldown(client, monkeypatch):
    sent_codes = []
    monkeypatch.setattr(app_module.secrets, "randbelow", Mock(side_effect=[123456, 654321]))
    monkeypatch.setattr(
        app_module,
        "_send_auth_code",
        lambda email, purpose, code: sent_codes.append((email, purpose, code)),
    )
    response = client.post("/api/auth/register", json={
        "name": "VoltWise User",
        "email": "resend@example.com",
        "phone_number": "9876543210",
        "password": "securepass123",
        "role": "Domestic",
    })
    assert response.status_code == 202

    resent = client.post("/api/auth/register/resend", json={"email": "resend@example.com"})
    assert resent.status_code == 429
    assert resent.get_json()["retry_after"] > 0
    assert len(sent_codes) == 1

    with client.application.app_context():
        challenge = EmailChallenge.query.filter_by(
            email="resend@example.com",
            purpose="registration",
        ).one()
        challenge.sent_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(seconds=301)
        db.session.commit()

    resent = client.post("/api/auth/register/resend", json={"email": "resend@example.com"})
    assert resent.status_code == 202
    assert len(sent_codes) == 2
    assert client.post("/api/auth/register/verify", json={
        "email": "resend@example.com",
        "code": sent_codes[0][2],
    }).status_code == 401
    assert client.post("/api/auth/register/verify", json={
        "email": "resend@example.com",
        "code": sent_codes[1][2],
    }).status_code == 200


def test_failed_registration_email_does_not_leave_an_unverified_account(client, monkeypatch):
    def fail_sending(*args):
        raise RuntimeError("SMTP is unavailable")

    monkeypatch.setattr(app_module, "_send_auth_code", fail_sending)
    response = client.post("/api/auth/register", json={
        "name": "VoltWise User",
        "email": "mail-failure@example.com",
        "phone_number": "9876543210",
        "password": "securepass123",
        "role": "Enterprise",
    })
    assert response.status_code == 503
    with client.application.app_context():
        assert User.query.filter_by(email="mail-failure@example.com").first() is None
        assert EmailChallenge.query.filter_by(email="mail-failure@example.com").count() == 0
        assert Organization.query.count() == 0


def test_admin_cannot_activate_an_unverified_registration(client, monkeypatch):
    sent_codes = []
    monkeypatch.setattr(
        app_module,
        "_send_auth_code",
        lambda email, purpose, code: sent_codes.append((email, purpose, code)),
    )
    pending = client.post("/api/auth/register", json={
        "name": "Pending User",
        "email": "pending@example.com",
        "phone_number": "9876543210",
        "password": "securepass123",
        "role": "Domestic",
    })
    assert pending.status_code == 202
    with client.application.app_context():
        pending_id = User.query.filter_by(email="pending@example.com").one().id
    create_admin_session(client)

    activation = client.patch(f"/api/admin/users/{pending_id}", json={"is_active": True})
    assert activation.status_code == 400
    assert client.post("/api/auth/login", json={
        "email": "pending@example.com",
        "password": "securepass123",
    }).status_code == 401


def test_rejects_wrong_password(client):
    register(client)
    client.post("/api/auth/logout")
    response = client.post("/api/auth/login", json={
        "email": "person@example.com",
        "password": "wrong-password",
    })
    assert response.status_code == 401


def test_role_guard_rejects_mismatched_role(client):
    register(client, role="Enterprise")
    response = client.get("/api/domestic")
    assert response.status_code == 403


def test_duplicate_and_invalid_registration(client):
    assert register(client).status_code == 200
    with client.application.app_context():
        assert User.query.first().phone_number == "+919876543210"
    assert register(client).status_code == 409
    response = register(client, role="Invalid", email="other@example.com")
    assert response.status_code == 400
    assert register(client, email="not-an-email").status_code == 400
    assert register(client, email="phone@example.com", phone_number="12345").status_code == 400
    assert register(client, role="System Admin", email="admin@example.com").status_code == 400
    with client.application.app_context():
        assert User.query.filter_by(email="admin@example.com").first() is None


def test_password_reset_requires_email_code_and_updates_password(client, monkeypatch):
    register(client)
    sent_codes = []
    monkeypatch.setattr(app_module, "_send_auth_code", lambda email, purpose, code: sent_codes.append((email, purpose, code)))

    requested = client.post("/api/auth/forgot-password", json={"email": "PERSON@example.com"})
    assert requested.status_code == 200
    assert sent_codes[0][:2] == ("person@example.com", "password reset")
    generic_message = requested.get_json()["message"]
    missing_account = client.post("/api/auth/forgot-password", json={"email": "missing@example.com"})
    assert missing_account.status_code == 200
    assert missing_account.get_json()["message"] == generic_message

    invalid = client.post("/api/auth/verify-reset-code", json={
        "email": "person@example.com",
        "code": "invalid",
    })
    assert invalid.status_code == 401
    with client.application.app_context():
        challenge = EmailChallenge.query.one()
        assert challenge.code_hash != sent_codes[0][2]
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        assert challenge.expires_at - now <= timedelta(minutes=5)

    verified = client.post("/api/auth/verify-reset-code", json={
        "email": "person@example.com",
        "code": sent_codes[0][2],
    })
    assert verified.status_code == 200
    reset_token = verified.get_json()["reset_token"]
    reused_code = client.post("/api/auth/verify-reset-code", json={
        "email": "person@example.com",
        "code": sent_codes[0][2],
    })
    assert reused_code.status_code == 401
    mismatched = client.post("/api/auth/reset-password", json={
        "token": reset_token,
        "password": "newsecurepass123",
        "confirm_password": "does-not-match",
    })
    assert mismatched.status_code == 400
    reset = client.post("/api/auth/reset-password", json={
        "token": reset_token,
        "password": "newsecurepass123",
        "confirm_password": "newsecurepass123",
    })
    assert reset.status_code == 200
    assert client.post("/api/auth/reset-password", json={
        "token": reset_token,
        "password": "anothersecurepass",
        "confirm_password": "anothersecurepass",
    }).status_code == 401
    with client.application.app_context():
        assert PasswordResetGrant.query.count() == 0

    client.post("/api/auth/logout")
    monkeypatch.setattr(app_module, "_send_auth_code", lambda *args: None)
    old_password = client.post("/api/auth/login", json={
        "email": "person@example.com",
        "password": "securepass123",
    })
    assert old_password.status_code == 401


def test_password_reset_code_expires_and_locks_after_five_attempts(client, monkeypatch):
    register(client)
    sent_codes = []
    monkeypatch.setattr(app_module, "_send_auth_code", lambda email, purpose, code: sent_codes.append(code))
    client.post("/api/auth/forgot-password", json={"email": "person@example.com"})
    assert len(sent_codes[0]) == 6 and sent_codes[0].isdigit()

    for _ in range(5):
        response = client.post("/api/auth/verify-reset-code", json={
            "email": "person@example.com",
            "code": "wrong!",
        })
        assert response.status_code == 401
    with client.application.app_context():
        assert EmailChallenge.query.count() == 0

    client.post("/api/auth/forgot-password", json={"email": "person@example.com"})
    with client.application.app_context():
        challenge = EmailChallenge.query.one()
        challenge.expires_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(seconds=1)
        db.session.commit()
    expired = client.post("/api/auth/verify-reset-code", json={
        "email": "person@example.com",
        "code": sent_codes[1],
    })
    assert expired.status_code == 401


def test_contact_form_validates_and_persists_submission(client):
    invalid = client.post("/api/contact", json={
        "full_name": "Test person",
        "email": "invalid-email",
        "phone_number": "+91 9876543210",
        "subject": "Question",
        "message": "Hello",
    })
    assert invalid.status_code == 400

    response = client.post("/api/contact", json={
        "full_name": "Test person",
        "email": "person@example.com",
        "phone_number": "+91 9876543210",
        "subject": "Question",
        "message": "Please contact me.",
    })
    assert response.status_code == 201
    assert response.get_json()["message"] == "Your message has been received."
    with client.application.app_context():
        saved = ContactMessage.query.one()
        assert saved.email == "person@example.com"
        assert saved.message == "Please contact me."


def create_appliance(client, name="Kitchen appliance"):
    register(client)
    response = client.post("/api/domestic/appliances", json={"name": name})
    assert response.status_code == 201
    return response.get_json()["id"]


def connect_appliance(client, appliance_id, hardware_ip="192.168.1.50"):
    return client.post(
        f"/api/domestic/appliances/{appliance_id}/connect",
        json={"hardware_ip": hardware_ip},
    )


def test_hardware_readings_are_validated_and_persisted(client, monkeypatch):
    create_appliance(client)
    appliance_id = 1
    assert connect_appliance(client, appliance_id).status_code == 200

    hardware_response = Mock()
    hardware_response.status_code = 200
    hardware_response.json.return_value = {
        "voltage": 230.1,
        "current": 1.4,
        "power": 322.14,
        "energy": 4.25,
    }
    hardware_response.raise_for_status.return_value = None
    def successful_request(url, **kwargs):
        assert url == "http://192.168.1.50/json"
        assert kwargs["allow_redirects"] is False
        assert sum(kwargs["timeout"]) <= 2
        return hardware_response

    monkeypatch.setattr(app_module.requests, "get", successful_request)

    response = client.get(f"/api/domestic/appliances/{appliance_id}/readings")
    assert response.status_code == 200
    assert response.get_json() == {
        "voltage": 230.1,
        "current": 1.4,
        "power": 322.14,
        "energy": 4.25,
        "connected": True,
    }
    with client.application.app_context():
        assert EnergyReading.query.count() == 1


def test_hardware_ip_rejects_public_and_loopback_targets(client):
    appliance_id = create_appliance(client)
    for address in ("8.8.8.8", "127.0.0.1", "169.254.1.2"):
        response = connect_appliance(client, appliance_id, address)
        assert response.status_code == 400


def test_configured_appliance_ip_is_used_by_auto_connect():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-secret",
        "DATABASE_URL": "sqlite:///:memory:",
        "HARDWARE_IPS_JSON": '{"Kitchen appliance":"192.168.1.75"}',
    })
    with app.test_client() as client:
        register(client)
        created = client.post("/api/domestic/appliances", json={"name": "Kitchen appliance"})
        appliance_id = created.get_json()["id"]
        assert created.get_json()["hardware_configured"] is True

        connected = client.post(f"/api/domestic/appliances/{appliance_id}/connect", json={})
        assert connected.status_code == 200
        assert connected.get_json()["connected"] is True
        assert connected.get_json()["hardware_configured"] is True
        assert "hardware_ip" not in connected.get_json()
        listed = client.get("/api/domestic/appliances")
        assert "hardware_ip" not in listed.get_json()[0]


def test_configured_appliance_ip_rejects_non_private_addresses():
    with pytest.raises(RuntimeError, match="invalid private IP"):
        create_app({
            "TESTING": True,
            "SECRET_KEY": "test-secret",
            "DATABASE_URL": "sqlite:///:memory:",
            "HARDWARE_IPS_JSON": '{"Kitchen appliance":"8.8.8.8"}',
        })


def test_failed_hardware_poll_returns_zero_and_marks_disconnected(client, monkeypatch):
    appliance_id = create_appliance(client)
    assert connect_appliance(client, appliance_id).status_code == 200

    def fail_request(*args, **kwargs):
        raise app_module.requests.Timeout("timeout")

    monkeypatch.setattr(app_module.requests, "get", fail_request)
    response = client.get(f"/api/domestic/appliances/{appliance_id}/readings")
    assert response.status_code == 200
    assert response.get_json() == {
        "voltage": 0,
        "current": 0,
        "power": 0,
        "energy": 0,
        "connected": False,
    }
    assert client.post(f"/api/domestic/appliances/{appliance_id}/disconnect").status_code == 200


def test_malformed_hardware_data_is_zeroed(client, monkeypatch):
    appliance_id = create_appliance(client)
    assert connect_appliance(client, appliance_id).status_code == 200
    hardware_response = Mock()
    hardware_response.status_code = 200
    hardware_response.json.return_value = {"voltage": float("nan")}
    monkeypatch.setattr(app_module.requests, "get", lambda *args, **kwargs: hardware_response)

    response = client.get(f"/api/domestic/appliances/{appliance_id}/readings")
    assert response.get_json() == {
        "voltage": 0,
        "current": 0,
        "power": 0,
        "energy": 0,
        "connected": False,
    }


def test_appliance_endpoints_require_domestic_role(client):
    register(client, role="Enterprise")
    response = client.get("/api/domestic/appliances")
    assert response.status_code == 403


def test_energy_summary_uses_cumulative_meter_deltas(client):
    create_appliance(client)
    with client.application.app_context():
        appliance = Appliance.query.first()
        appliance_id = appliance.id
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        db.session.add_all([
            EnergyReading(
                appliance_id=appliance.id,
                voltage=230,
                current=1,
                power=230,
                energy=1.5,
                recorded_at=now - timedelta(days=35),
            ),
            EnergyReading(
                appliance_id=appliance.id,
                voltage=230,
                current=1,
                power=230,
                energy=1.5,
                recorded_at=now - timedelta(hours=2),
            ),
            EnergyReading(
                appliance_id=appliance.id,
                voltage=230,
                current=1,
                power=230,
                energy=2.0,
                recorded_at=now,
            ),
        ])
        db.session.commit()

    response = client.get(f"/api/domestic/appliances/{appliance_id}/summary")
    assert response.status_code == 200
    summary = response.get_json()
    assert summary["today"] == pytest.approx(0.5)
    assert summary["weekly"] == pytest.approx(0.5)
    assert summary["monthly"] == pytest.approx(0.5)
    assert summary["total"] == pytest.approx(2.0)


def test_energy_summary_handles_empty_history_and_calendar_boundaries(client, monkeypatch):
    appliance_id = create_appliance(client)
    frozen_now = datetime(2026, 1, 7, 12, 0, tzinfo=timezone.utc)

    class FrozenDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return frozen_now if tz else frozen_now.replace(tzinfo=None)

    monkeypatch.setattr(app_module, "datetime", FrozenDateTime)
    empty = client.get(f"/api/domestic/appliances/{appliance_id}/summary")
    assert empty.get_json() == {"today": 0, "weekly": 0, "monthly": 0, "total": 0}

    with client.application.app_context():
        db.session.add_all([
            EnergyReading(
                appliance_id=appliance_id,
                voltage=230,
                current=1,
                power=230,
                energy=10,
                recorded_at=datetime(2025, 12, 31, 23, 59),
            ),
            EnergyReading(
                appliance_id=appliance_id,
                voltage=230,
                current=1,
                power=230,
                energy=11,
                recorded_at=datetime(2026, 1, 4, 23, 59),
            ),
            EnergyReading(
                appliance_id=appliance_id,
                voltage=230,
                current=1,
                power=230,
                energy=12,
                recorded_at=datetime(2026, 1, 5, 0, 0),
            ),
            EnergyReading(
                appliance_id=appliance_id,
                voltage=230,
                current=1,
                power=230,
                energy=14,
                recorded_at=datetime(2026, 1, 7, 11, 59),
            ),
        ])
        db.session.commit()

    response = client.get(f"/api/domestic/appliances/{appliance_id}/summary")
    assert response.get_json() == {
        "today": 2.0,
        "weekly": 3.0,
        "monthly": 4.0,
        "total": 14.0,
    }


def test_enterprise_room_limits_alerts_and_role_isolation(client):
    register(client, role="Enterprise")
    building = client.post("/api/enterprise/buildings", json={"name": "Office"})
    assert building.status_code == 201
    building_id = building.get_json()["id"]
    room = client.post(
        f"/api/enterprise/buildings/{building_id}/rooms",
        json={"name": "Server room"},
    )
    assert room.status_code == 201
    room_id = room.get_json()["id"]
    appliance = client.post(
        f"/api/enterprise/rooms/{room_id}/appliances",
        json={"name": "Rack monitor"},
    )
    assert appliance.status_code == 201
    appliance_id = appliance.get_json()["id"]
    limit = client.post("/api/enterprise/limits", json={
        "room_id": room_id,
        "period": "daily",
        "limit_kwh": 0.1,
    })
    assert limit.status_code == 201
    with client.application.app_context():
        db.session.add(EnergyReading(
            appliance_id=appliance_id,
            voltage=230,
            current=1,
            power=230,
            energy=0.25,
            recorded_at=datetime.now(timezone.utc).replace(tzinfo=None),
        ))
        db.session.commit()
    overview = client.get("/api/enterprise/overview")
    assert overview.status_code == 200
    assert overview.get_json()["buildings"][0]["rooms"][0]["name"] == "Server room"
    assert len(overview.get_json()["alerts"]) == 1
    repeated_overview = client.get("/api/enterprise/overview")
    assert len(repeated_overview.get_json()["alerts"]) == 1

    client.post("/api/auth/logout")
    register(client, role="Domestic", email="domestic@example.com")
    assert client.get("/api/enterprise/overview").status_code == 403
    assert client.get("/api/admin/users").status_code == 403

    client.post("/api/auth/logout")
    register(client, role="Enterprise", email="other.enterprise@example.com")
    assert client.get("/api/enterprise/overview").get_json()["buildings"] == []
    assert client.post(
        f"/api/enterprise/buildings/{building_id}/rooms",
        json={"name": "Unauthorized room"},
    ).status_code == 404


def test_domestic_user_cannot_access_another_users_appliance(client):
    appliance_id = create_appliance(client)
    client.post("/api/auth/logout")
    register(client, email="other@example.com")
    response = client.get(f"/api/domestic/appliances/{appliance_id}/readings")
    assert response.status_code == 404


def test_admin_manages_users_connections_and_settings(client, monkeypatch):
    register(client, role="Domestic", email="managed@example.com")
    create_admin_session(client)
    sent_codes = []
    monkeypatch.setattr(app_module, "_send_auth_code", lambda email, purpose, code: sent_codes.append(code))
    login = client.post("/api/auth/login", json={
        "email": "admin@example.com",
        "password": "securepass123",
    })
    assert login.status_code == 202
    verified = client.post("/api/auth/login/verify", json={
        "email": "admin@example.com",
        "code": sent_codes[0],
    })
    assert verified.status_code == 200

    users = client.get("/api/admin/users")
    assert users.status_code == 200
    managed = next(user for user in users.get_json() if user["email"] == "managed@example.com")
    changed = client.patch(f"/api/admin/users/{managed['id']}", json={"is_active": False})
    assert changed.status_code == 200
    forbidden_promotion = client.patch(
        f"/api/admin/users/{managed['id']}",
        json={"role": "System Admin"},
    )
    assert forbidden_promotion.status_code == 400

    setting = client.put("/api/admin/settings", json={"hardware_poll_timeout": 1.5})
    assert setting.status_code == 200
    invalid = client.put("/api/admin/settings", json={"hardware_poll_timeout": 10})
    assert invalid.status_code == 400
    assert client.get("/api/admin/connections").status_code == 200


def test_admin_connections_hide_private_ips_and_include_device_status(client):
    appliance_id = create_appliance(client)
    assert connect_appliance(client, appliance_id).status_code == 200
    with client.application.app_context():
        db.session.add(EnergyReading(
            appliance_id=appliance_id,
            voltage=230,
            current=1,
            power=230,
            energy=1,
            recorded_at=datetime.now(timezone.utc).replace(tzinfo=None),
        ))
        owner = User.query.filter_by(email="person@example.com").one()
        db.session.add(Appliance(user_id=owner.id, name="Spare meter", connected=False))
        db.session.commit()
    create_admin_session(client)

    response = client.get("/api/admin/connections")
    assert response.status_code == 200
    devices = response.get_json()
    device = next(item for item in devices if item["id"] == appliance_id)
    assert device["id"] == appliance_id
    assert device["status"] == "Online"
    assert device["last_seen"]
    assert "hardware_ip" not in device
    offline = next(item for item in devices if item["name"] == "Spare meter")
    assert offline["status"] == "Offline"
    assert offline["last_seen"] is None


def test_admin_routes_reject_non_admin_users(client):
    register(client)
    assert client.get("/api/admin/users").status_code == 403
    assert client.get("/api/admin/connections").status_code == 403
    assert client.put("/api/admin/settings", json={"hardware_poll_timeout": 1.5}).status_code == 403


def test_system_admin_is_created_only_by_operator_cli(client, monkeypatch):
    answers = iter(["VoltWise Admin", "admin@example.com", "securepass123", "securepass123"])
    monkeypatch.setattr(app_module.click, "prompt", lambda *args, **kwargs: next(answers))

    result = client.application.test_cli_runner().invoke(args=["create-system-admin"])

    assert result.exit_code == 0
    with client.application.app_context():
        admin = User.query.filter_by(email="admin@example.com").one()
        assert admin.role == "System Admin"
        assert admin.password_hash != "securepass123"
