from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import Customer
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _restaurant_with_order(email, phone="+923450000000"):
    headers, rid = signup(client, email=email, name="Lifecycle Diner")
    item = client.post("/menu", json={
        "name": "Burger", "price": 300, "category": "Food", "initial_stock": 10,
    }, headers=headers).json()
    order = client.post("/orders", json={
        "customer_phone": phone, "items": [{"menu_item_id": item["id"], "quantity": 1}],
    }, headers=headers).json()
    return headers, rid, order["id"], phone


def _advance(headers, order_id, status, **body):
    return client.patch(f"/orders/{order_id}/status", json={"status": status, **body}, headers=headers)


def test_valid_progression_to_delivered(db):
    headers, rid, oid, phone = _restaurant_with_order("lc1@test.com")
    with patch("backend.api.routes.webhook.send_whatsapp_reply"):
        assert _advance(headers, oid, "preparing").status_code == 200
        assert _advance(headers, oid, "out_for_delivery").status_code == 200
        res = _advance(headers, oid, "delivered")
    assert res.status_code == 200
    assert res.json()["status"] == "delivered"
    assert res.json()["delivered_at"] is not None
    # success counted
    c = db.query(Customer).filter(Customer.restaurant_id == rid, Customer.phone == phone).first()
    assert c.successful_orders == 1


def test_invalid_transition_rejected(db):
    headers, rid, oid, _ = _restaurant_with_order("lc2@test.com")
    # confirmed -> delivered is not allowed
    assert _advance(headers, oid, "delivered").status_code == 409
    # unknown status
    assert _advance(headers, oid, "teleported").status_code == 422


def test_failed_requires_reason(db):
    headers, rid, oid, _ = _restaurant_with_order("lc3@test.com")
    _advance(headers, oid, "preparing")
    _advance(headers, oid, "out_for_delivery")
    assert _advance(headers, oid, "failed").status_code == 422  # no reason
    assert _advance(headers, oid, "failed", failure_reason="bogus").status_code == 422  # bad reason
    ok = _advance(headers, oid, "failed", failure_reason="wrong_address")
    assert ok.status_code == 200 and ok.json()["failure_reason"] == "wrong_address"


def test_order_detail_has_items(db):
    headers, rid, oid, _ = _restaurant_with_order("lc4@test.com")
    detail = client.get(f"/orders/{oid}", headers=headers).json()
    assert detail["status"] == "confirmed"
    assert len(detail["items"]) == 1
    assert detail["items"][0]["name"] == "Burger"


def test_status_filter(db):
    headers, rid, oid, _ = _restaurant_with_order("lc5@test.com")
    _advance(headers, oid, "preparing")
    confirmed = client.get("/orders?status=confirmed", headers=headers).json()
    preparing = client.get("/orders?status=preparing", headers=headers).json()
    assert confirmed["total"] == 0
    assert preparing["total"] == 1


def test_lifecycle_isolation(db):
    ha, _, oid, _ = _restaurant_with_order("lc6a@test.com")
    hb, _ = signup(client, email="lc6b@test.com", name="Other")
    # B cannot see or transition A's order
    assert client.get(f"/orders/{oid}", headers=hb).status_code == 404
    assert client.patch(f"/orders/{oid}/status", json={"status": "preparing"}, headers=hb).status_code == 404
