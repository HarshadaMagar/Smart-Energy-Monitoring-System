import pytest
from datetime import datetime, timedelta, timezone
from unittest.mock import Mock

import app as app_module
from app import Appliance, Building, ConsumptionLimit, EnergyReading, Room, create_app, db


@pytest.fixture()
def client():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-secret",
        "DATABASE_URL": "sqlite:///:memory:",
    })
    with app.test_client() as test_client:
        yield test_client


def register(client, role="Domestic", email="person@example.com"):
    return client.post("/api/auth/register", json={
        "name": "VoltWise User",
        "email": email,
        "password": "securepass123",
        "role": role,
    })


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_register_login_and_role_route(client):
    registered = register(client)
    assert registered.status_code == 201

    response = client.get("/api/domestic")
    assert response.status_code == 200

    client.post("/api/auth/logout")
    login = client.post("/api/auth/login", json={
        "email": "person@example.com",
        "password": "securepass123",
    })
    assert login.status_code == 200
    assert login.get_json()["role"] == "Domestic"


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
    assert register(client).status_code == 201
    assert register(client).status_code == 409
    response = register(client, role="Invalid", email="other@example.com")
    assert response.status_code == 400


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
        assert connected.get_json()["hardware_ip"] == "192.168.1.75"
        assert connected.get_json()["connected"] is True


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


def test_admin_manages_users_connections_and_settings(client):
    register(client, role="System Admin", email="admin@example.com")
    register(client, role="Domestic", email="managed@example.com")
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={
        "email": "admin@example.com",
        "password": "securepass123",
    })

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
