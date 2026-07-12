"""Owner controls: conversation logs, EOD discount config, top-customer sorting."""
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import ChatLog
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _chat(rid, phone, message, reply="Ji, zaroor!"):
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {"reply": reply, "order_confirmed": None, "conversation_history": []}
        return client.post("/chat", json={"customer_phone": phone, "message": message, "restaurant_id": rid})


# --------------------------------------------------------------------------- #
# Conversation logs
# --------------------------------------------------------------------------- #
def test_chat_is_persisted_and_readable_by_owner(db):
    headers, rid = signup(client, email="conv1@test.com", name="Conv Diner")
    _chat(rid, "+923410000001", "salam", reply="Wa alaikum salam!")
    _chat(rid, "+923410000001", "menu?", reply="Ye raha menu...")

    convs = client.get("/conversations", headers=headers).json()
    assert convs["total"] == 1
    c = convs["conversations"][0]
    assert c["customer_phone"] == "+923410000001"
    assert c["message_count"] == 4  # 2 in + 2 out
    assert c["last_direction"] == "out"

    t = client.get("/conversations/%2B923410000001", headers=headers).json()
    assert [m["direction"] for m in t["messages"]] == ["in", "out", "in", "out"]
    assert t["messages"][0]["content"] == "salam"
    assert t["messages"][1]["content"] == "Wa alaikum salam!"


def test_conversations_are_tenant_isolated(db):
    ha, ra = signup(client, email="conv2a@test.com", name="Rest A")
    hb, rb = signup(client, email="conv2b@test.com", name="Rest B")
    _chat(ra, "+923410000002", "hello A")

    assert client.get("/conversations", headers=hb).json()["total"] == 0
    assert client.get("/conversations/%2B923410000002", headers=hb).status_code == 404
    assert client.get("/conversations/%2B923410000002", headers=ha).status_code == 200


def test_sandbox_chats_are_not_logged(db):
    headers, rid = signup(client, email="conv3@test.com", name="Sbx Diner")
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {"reply": "test hello", "order_confirmed": None, "conversation_history": []}
        client.post("/chat/test", json={"message": "sandbox hi"}, headers=headers)
    assert db.query(ChatLog).filter(ChatLog.restaurant_id == rid).count() == 0
    assert client.get("/conversations", headers=headers).json()["total"] == 0


# --------------------------------------------------------------------------- #
# EOD discount owner controls
# --------------------------------------------------------------------------- #
def _overstocked_restaurant(email):
    headers, rid = signup(client, email=email, name="EOD Diner")
    item = client.post("/menu", json={"name": "Karahi", "price": 1000, "category": "Food",
                                      "initial_stock": 100, "is_perishable": True}, headers=headers).json()
    # one sale so velocity exists -> heavily overstocked
    client.post("/orders", json={"customer_phone": "+923410000009",
                                 "items": [{"menu_item_id": item["id"], "quantity": 2}]}, headers=headers)
    return headers, rid


def test_owner_can_disable_eod_discounts(db):
    headers, _ = _overstocked_restaurant("eod1@test.com")
    assert client.get("/promotions/eod-discounts", headers=headers).json()["item_count"] >= 1

    client.patch("/restaurant", json={"eod_discounts_enabled": False}, headers=headers)
    plan = client.get("/promotions/eod-discounts", headers=headers).json()
    assert plan["enabled"] is False and plan["item_count"] == 0
    assert plan["broadcast_message"] is None


def test_owner_can_cap_discount_depth(db):
    headers, _ = _overstocked_restaurant("eod2@test.com")
    client.patch("/restaurant", json={"eod_max_discount_pct": 15}, headers=headers)
    plan = client.get("/promotions/eod-discounts", headers=headers).json()
    assert plan["item_count"] >= 1
    assert all(d["discount_pct"] <= 15 for d in plan["discounts"])


# --------------------------------------------------------------------------- #
# Top customers sorting
# --------------------------------------------------------------------------- #
def test_customers_sortable_by_orders_and_spend(db):
    headers, rid = signup(client, email="sort1@test.com", name="Sort Diner")
    item = client.post("/menu", json={"name": "Burger", "price": 100, "category": "Food",
                                      "initial_stock": 100}, headers=headers).json()
    # small spender, many orders
    for _ in range(3):
        client.post("/orders", json={"customer_phone": "+923410000021",
                                     "items": [{"menu_item_id": item["id"], "quantity": 1}]}, headers=headers)
    # big spender, one order
    client.post("/orders", json={"customer_phone": "+923410000022",
                                 "items": [{"menu_item_id": item["id"], "quantity": 50}]}, headers=headers)

    by_orders = client.get("/customers?sort=orders", headers=headers).json()["customers"]
    assert by_orders[0]["phone"] == "+923410000021"

    by_spent = client.get("/customers?sort=spent", headers=headers).json()["customers"]
    assert by_spent[0]["phone"] == "+923410000022"

    assert client.get("/customers?sort=bogus", headers=headers).status_code == 422
