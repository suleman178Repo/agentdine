from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import Customer
from backend.agents.graph import redis_client, _feedback_pending_key
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _setup(email):
    headers, rid = signup(client, email=email, name="BL Diner")
    item = client.post("/menu", json={
        "name": "Burger", "price": 300, "category": "Food", "initial_stock": 100,
    }, headers=headers).json()
    return headers, rid, item["id"]


def _fail_one_order(headers, item_id, phone, reason):
    oid = client.post("/orders", json={
        "customer_phone": phone, "items": [{"menu_item_id": item_id, "quantity": 1}],
    }, headers=headers).json()["id"]
    client.patch(f"/orders/{oid}/status", json={"status": "preparing"}, headers=headers)
    client.patch(f"/orders/{oid}/status", json={"status": "out_for_delivery"}, headers=headers)
    return client.patch(f"/orders/{oid}/status", json={"status": "failed", "failure_reason": reason}, headers=headers)


def test_three_customer_fault_failures_blacklist(db):
    headers, rid, item_id = _setup("bl1@test.com")
    phone = "+923460000001"
    for i in range(3):
        _fail_one_order(headers, item_id, phone, "customer_unreachable")
    c = db.query(Customer).filter(Customer.restaurant_id == rid, Customer.phone == phone).first()
    assert c.failed_deliveries == 3
    assert c.is_blacklisted is True


def test_restaurant_fault_failures_do_not_blacklist(db):
    headers, rid, item_id = _setup("bl2@test.com")
    phone = "+923460000002"
    for i in range(3):
        _fail_one_order(headers, item_id, phone, "restaurant_error")
    c = db.query(Customer).filter(Customer.restaurant_id == rid, Customer.phone == phone).first()
    assert c.failed_deliveries == 0
    assert c.is_blacklisted is False


def test_blacklisted_customer_cannot_order(db):
    headers, rid, item_id = _setup("bl3@test.com")
    phone = "+923460000003"
    for i in range(3):
        _fail_one_order(headers, item_id, phone, "wrong_address")

    redis_client.delete(_feedback_pending_key(rid, phone))
    # A blacklisted customer messaging in is refused; the waiter never runs.
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        res = client.post("/chat", json={"customer_phone": phone, "message": "ek burger", "restaurant_id": rid})
        mock_waiter.assert_not_called()
    data = res.json()
    assert data["order_confirmed"] is None
    assert data["order_saved"] is None
    assert "accept" in data["reply"].lower() or "nahi" in data["reply"].lower()


def test_owner_can_unblacklist(db):
    headers, rid, item_id = _setup("bl4@test.com")
    phone = "+923460000004"
    for i in range(3):
        _fail_one_order(headers, item_id, phone, "customer_refused")
    cid = client.get("/customers", headers=headers).json()["customers"][0]["id"]

    res = client.delete(f"/customers/{cid}/blacklist", headers=headers)
    assert res.status_code == 200
    assert res.json()["is_blacklisted"] is False
    c = db.query(Customer).filter(Customer.id == cid).first()
    assert c.is_blacklisted is False and c.failed_deliveries == 0

    # can order again
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {"reply": "Sure!", "order_confirmed": None, "conversation_history": []}
        client.post("/chat", json={"customer_phone": phone, "message": "hi", "restaurant_id": rid})
        mock_waiter.assert_called()


def test_blacklist_is_per_restaurant(db):
    ha, ra, item_a = _setup("bl5a@test.com")
    hb, rb, item_b = _setup("bl5b@test.com")
    phone = "+923460000005"
    # Blacklisted at A
    for i in range(3):
        _fail_one_order(ha, item_a, phone, "wrong_address")
    # Same phone orders fine at B (different tenant)
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {"reply": "Welcome!", "order_confirmed": None, "conversation_history": []}
        client.post("/chat", json={"customer_phone": phone, "message": "hi", "restaurant_id": rb})
        mock_waiter.assert_called()
