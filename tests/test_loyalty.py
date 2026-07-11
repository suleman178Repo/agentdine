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


def _setup(email, threshold=2, discount=15):
    headers, rid = signup(client, email=email, name="Loyal Diner")
    client.patch("/restaurant", json={"loyalty_threshold": threshold, "loyalty_discount_pct": discount}, headers=headers)
    item = client.post("/menu", json={
        "name": "Burger", "price": 300, "category": "Food", "initial_stock": 100,
    }, headers=headers).json()
    return headers, rid, item["id"]


def _deliver_order(headers, item_id, phone):
    oid = client.post("/orders", json={
        "customer_phone": phone, "items": [{"menu_item_id": item_id, "quantity": 1}],
    }, headers=headers).json()["id"]
    with patch("backend.api.routes.webhook.send_whatsapp_reply"):
        client.patch(f"/orders/{oid}/status", json={"status": "preparing"}, headers=headers)
        client.patch(f"/orders/{oid}/status", json={"status": "out_for_delivery"}, headers=headers)
        client.patch(f"/orders/{oid}/status", json={"status": "delivered"}, headers=headers)


def test_reward_granted_at_milestone(db):
    headers, rid, item_id = _setup("loy1@test.com", threshold=2, discount=15)
    phone = "+923470000001"
    _deliver_order(headers, item_id, phone)
    c = db.query(Customer).filter(Customer.restaurant_id == rid, Customer.phone == phone).first()
    assert c.successful_orders == 1 and c.loyalty_reward_pct is None  # not yet

    _deliver_order(headers, item_id, phone)
    db.refresh(c)
    assert c.successful_orders == 2 and c.loyalty_reward_pct == 15  # milestone reached


def test_reward_applied_and_consumed_on_next_order(db):
    headers, rid, item_id = _setup("loy2@test.com", threshold=2, discount=10)
    phone = "+923470000002"
    # Simulate an earned reward with no recent order (avoid the append window).
    db.add(Customer(restaurant_id=rid, phone=phone, total_orders=2, successful_orders=2,
                    loyalty_reward_pct=10, tag="active"))
    db.commit()
    redis_client.delete(_feedback_pending_key(rid, phone))

    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "Confirmed with your loyalty discount!",
            "order_confirmed": {"items": [{"name": "Burger", "quantity": 1}]},
            "conversation_history": [],
        }
        res = client.post("/chat", json={"customer_phone": phone, "message": "one burger confirm", "restaurant_id": rid})

    saved = res.json()["order_saved"]
    assert saved["total_amount"] == 270.0   # 300 - 10%
    assert saved["loyalty_discount_pct"] == 10

    # reward consumed
    c = db.query(Customer).filter(Customer.restaurant_id == rid, Customer.phone == phone).first()
    assert c.loyalty_reward_pct is None


def test_no_reward_no_discount(db):
    headers, rid, item_id = _setup("loy3@test.com")
    phone = "+923470000003"
    redis_client.delete(_feedback_pending_key(rid, phone))
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "Confirmed",
            "order_confirmed": {"items": [{"name": "Burger", "quantity": 1}]},
            "conversation_history": [],
        }
        res = client.post("/chat", json={"customer_phone": phone, "message": "one burger confirm", "restaurant_id": rid})
    saved = res.json()["order_saved"]
    assert saved["total_amount"] == 300.0
    assert saved["loyalty_discount_pct"] is None
