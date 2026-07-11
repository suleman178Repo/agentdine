import pytest
from unittest.mock import patch
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import MenuItem, Inventory, Feedback
from backend.agents.feedback_agent import parse_feedback
from backend.agents.graph import redis_client, _feedback_pending_key
from tests.factories import ensure_restaurant, signup, RID

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    ensure_restaurant(session)
    yield session
    session.close()


# --------------------------------------------------------------------------- #
# Unit: rating / sentiment parser
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("message,rating,sentiment", [
    ("5", 5, "positive"),
    ("4/5", 4, "positive"),
    ("bohat acha tha maza aa gaya", 5, "positive"),
    ("bakwas tha bura experience", 1, "negative"),
    ("theek tha", 3, "neutral"),
    ("⭐⭐⭐⭐", 4, "positive"),
])
def test_parse_feedback_variants(message, rating, sentiment):
    parsed = parse_feedback(message)
    assert parsed["is_feedback"] is True
    assert parsed["rating"] == rating
    assert parsed["sentiment"] == sentiment


def test_parse_feedback_ignores_non_feedback():
    parsed = parse_feedback("menu dikhao please")
    assert parsed["is_feedback"] is False


# --------------------------------------------------------------------------- #
# Integration: order -> survey invite -> rating captured
# --------------------------------------------------------------------------- #
def test_feedback_requested_after_delivery(db):
    """Feedback fires on delivery (not at order confirmation), then is captured."""
    headers, rid = signup(client, email="fb@test.com", name="FB Diner")
    item = client.post("/menu", json={
        "name": "Zinger Burger", "price": 350, "category": "Burgers", "initial_stock": 10,
    }, headers=headers).json()
    phone = "+923004440001"
    redis_client.delete(_feedback_pending_key(rid, phone))

    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "Confirmed",
            "order_confirmed": {"items": [{"name": "Zinger Burger", "quantity": 1}]},
            "conversation_history": [],
        }
        res = client.post("/chat", json={"customer_phone": phone, "message": "one zinger confirm", "restaurant_id": rid})

    data = res.json()
    assert res.status_code == 200
    order_id = data["order_saved"]["order_id"]
    # Feedback is NOT requested at confirmation anymore.
    assert redis_client.get(_feedback_pending_key(rid, phone)) is None

    # Move the order through to delivered (don't actually hit WhatsApp).
    with patch("backend.api.routes.webhook.send_whatsapp_reply"):
        for status in ("preparing", "out_for_delivery", "delivered"):
            r = client.patch(f"/orders/{order_id}/status", json={"status": status}, headers=headers)
            assert r.status_code == 200

    # Now the feedback window is open.
    assert redis_client.get(_feedback_pending_key(rid, phone)) is not None

    # Customer replies with a rating -> routed to Feedback Agent.
    res2 = client.post("/chat", json={"customer_phone": phone, "message": "5 zabardast maza aya", "restaurant_id": rid})
    data2 = res2.json()
    assert data2["feedback_saved"] is not None
    assert data2["feedback_saved"]["rating"] == 5
    assert redis_client.get(_feedback_pending_key(rid, phone)) is None
    assert db.query(Feedback).filter(Feedback.customer_phone == phone).count() == 1


def test_new_order_while_feedback_pending_is_not_a_rating(db):
    item = MenuItem(restaurant_id=RID, name="Zinger Burger", price=350, category="Burgers", is_available=True)
    db.add(item)
    db.flush()
    db.add(Inventory(restaurant_id=RID, menu_item_id=item.id, quantity_available=10))
    db.commit()

    phone = "+923004440002"
    # Simulate an open feedback window.
    redis_client.set(_feedback_pending_key(RID, phone), "999", ex=3600)

    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "We have Zinger Burger for Rs.350",
            "order_confirmed": None,
            "conversation_history": [],
        }
        res = client.post("/chat", json={"customer_phone": phone, "message": "1 zinger burger"})

    data = res.json()
    assert res.status_code == 200
    # Message named a menu item -> Waiter handled it, no feedback stored.
    assert data["feedback_saved"] is None
    assert db.query(Feedback).filter(Feedback.customer_phone == phone).count() == 0
