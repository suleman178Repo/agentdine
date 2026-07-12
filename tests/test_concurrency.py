"""
Concurrency: 10 customers talking to the waiter AT THE SAME TIME.

Proves the three guarantees simultaneous traffic depends on:
  1. No conversation cross-talk (each phone gets its own session/history).
  2. Every confirmed order lands, exactly once, for the right customer.
  3. Inventory deduction is exact under parallel writes (row locks hold).
"""
import json
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import pytest
import redis as redis_lib
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import Order, Inventory
from backend.core.config import settings
from tests.factories import signup

client = TestClient(app)

N_CUSTOMERS = 10


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _fake_waiter(message, history, menu, customer_context=None, restaurant_context=None):
    """
    Stands in for the LLM (thread-safe, deterministic). Echoes the caller's
    phone tag so cross-talk would be visible, and confirms qty = customer index.
    """
    tag = message.split()[-1]              # e.g. "cust7x"
    idx = int(tag.replace("cust", "").replace("x", ""))
    reply = f"Order confirmed for {tag}!"
    new_history = list(history) + [
        {"role": "user", "content": message},
        {"role": "assistant", "content": reply},
    ]
    return {
        "reply": reply,
        "order_confirmed": {"items": [{"name": "Burger", "quantity": idx}],
                            "customer_name": tag, "delivery_address": f"House {idx}"},
        "conversation_history": new_history,
    }


def test_ten_simultaneous_customers(db):
    headers, rid = signup(client, email="conc@test.com", name="Rush Hour Diner")
    client.post("/menu", json={"name": "Burger", "price": 100, "category": "Food",
                               "initial_stock": 100}, headers=headers)

    phones = [f"+92399000000{i}" for i in range(1, N_CUSTOMERS + 1)]

    def one_customer(i):
        phone = phones[i - 1]
        return client.post("/chat", json={
            "customer_phone": phone,
            "message": f"order confirm cust{i}x",
            "restaurant_id": rid,
        }).json()

    with patch("backend.agents.graph.chat_with_waiter", side_effect=_fake_waiter):
        with ThreadPoolExecutor(max_workers=N_CUSTOMERS) as pool:
            results = list(pool.map(one_customer, range(1, N_CUSTOMERS + 1)))

    # 1. Every customer got THEIR OWN reply (no cross-talk).
    for i, res in enumerate(results, start=1):
        assert f"cust{i}x" in res["reply"], f"customer {i} got someone else's reply: {res['reply']}"
        assert res["order_saved"] is not None, f"customer {i} lost their order"

    # 2. Exactly N orders, one per customer, with the right totals (qty i x 100).
    orders = db.query(Order).filter(Order.restaurant_id == rid).all()
    assert len(orders) == N_CUSTOMERS
    by_phone = {o.customer_phone: float(o.total_amount) for o in orders}
    for i, phone in enumerate(phones, start=1):
        assert by_phone[phone] == i * 100.0

    # 3. Stock is EXACT under concurrency: 100 - (1+2+...+10) = 45.
    inv = db.query(Inventory).filter(Inventory.restaurant_id == rid).first()
    assert inv.quantity_available == 100 - sum(range(1, N_CUSTOMERS + 1))

    # 4. Redis sessions never mixed: each history mentions only its own tag.
    r = redis_lib.Redis.from_url(settings.REDIS_URL, decode_responses=True)
    for i, phone in enumerate(phones, start=1):
        history = json.loads(r.get(f"agentdine:{rid}:session:{phone}") or "[]")
        blob = json.dumps(history)
        assert f"cust{i}x" in blob
        for j in range(1, N_CUSTOMERS + 1):
            if j != i:
                assert f"cust{j}x" not in blob, f"customer {j}'s words leaked into {phone}'s session!"
    r.close()
