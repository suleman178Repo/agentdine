"""Tests for the agent hardening pass (kitchen matching, LLM resilience,
forecast fallback, timezone-correct analytics, feedback alerts, guards)."""
import json
from datetime import datetime, timedelta
from unittest.mock import patch, MagicMock

import pytest
import redis as redis_lib

from backend.db.database import SessionLocal, Base, engine
from backend.db.models import MenuItem, Inventory, Order, OrderItem, Feedback
from backend.agents.kitchen_agent import validate_order
from backend.agents import waiter_agent, manager_agent
from backend.agents.graph import _looks_like_order
from backend.core.config import settings
from backend.core.notifications import order_channel, announce_negative_feedback
from tests.factories import ensure_restaurant, RID


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    ensure_restaurant(session)
    yield session
    session.close()


def _seed_burgers(db):
    z = MenuItem(restaurant_id=RID, name="Zinger Burger", price=350, category="Burgers", is_available=True)
    b = MenuItem(restaurant_id=RID, name="Beef Burger", price=300, category="Burgers", is_available=True)
    db.add_all([z, b])
    db.flush()
    db.add(Inventory(restaurant_id=RID, menu_item_id=z.id, quantity_available=10))
    db.add(Inventory(restaurant_id=RID, menu_item_id=b.id, quantity_available=10))
    db.commit()
    return z, b


# --------------------------------------------------------------------------- #
# Kitchen: matching + quantity sanity
# --------------------------------------------------------------------------- #
def test_kitchen_ambiguous_name_refuses_to_guess(db):
    _seed_burgers(db)
    result = validate_order([{"name": "burger", "quantity": 1}], db, RID)
    assert result["approved"] is False
    assert result["issues"][0]["issue"] == "ambiguous"
    assert set(result["issues"][0]["candidates"]) == {"Zinger Burger", "Beef Burger"}


def test_kitchen_exact_and_unique_substring_match(db):
    z, b = _seed_burgers(db)
    exact = validate_order([{"name": "zinger burger", "quantity": 2}], db, RID)
    assert exact["approved"] is True and exact["validated_items"][0]["menu_item_id"] == z.id
    sub = validate_order([{"name": "zinger", "quantity": 1}], db, RID)
    assert sub["approved"] is True and sub["validated_items"][0]["menu_item_id"] == z.id


@pytest.mark.parametrize("qty", [0, -1, 51, "abc", None])
def test_kitchen_rejects_insane_quantities(db, qty):
    _seed_burgers(db)
    result = validate_order([{"name": "Zinger Burger", "quantity": qty}], db, RID)
    assert result["approved"] is False
    assert result["issues"][0]["issue"] == "invalid_quantity"


# --------------------------------------------------------------------------- #
# Waiter: LLM resilience (retry + model fallback)
# --------------------------------------------------------------------------- #
def test_resilient_completion_falls_back_to_smaller_model():
    ok = MagicMock()
    calls = []

    def fake_create(**kwargs):
        calls.append(kwargs["model"])
        if len(calls) < 3:
            raise RuntimeError("429 rate limit")
        return ok

    fake_client = MagicMock()
    fake_client.chat.completions.create.side_effect = fake_create
    with patch.object(waiter_agent, "client", fake_client), patch.object(waiter_agent.time, "sleep"):
        result = waiter_agent.resilient_chat_completion([{"role": "user", "content": "hi"}])
    assert result is ok
    assert calls == [waiter_agent.PRIMARY_MODEL, waiter_agent.PRIMARY_MODEL, waiter_agent.FALLBACK_MODEL]


def test_resilient_completion_raises_after_all_attempts():
    fake_client = MagicMock()
    fake_client.chat.completions.create.side_effect = RuntimeError("down")
    with patch.object(waiter_agent, "client", fake_client), patch.object(waiter_agent.time, "sleep"):
        with pytest.raises(RuntimeError):
            waiter_agent.resilient_chat_completion([{"role": "user", "content": "hi"}])


# --------------------------------------------------------------------------- #
# Graph: order-vs-rating guard handles short names
# --------------------------------------------------------------------------- #
def test_looks_like_order_matches_short_item_names():
    menu = [{"name": "7Up"}, {"name": "Zinger Burger"}]
    assert _looks_like_order("1 7up bhejo", menu) is True     # was the 1-star bug
    assert _looks_like_order("ek zinger de do", menu) is True
    assert _looks_like_order("5 zabardast", menu) is False    # a real rating


# --------------------------------------------------------------------------- #
# Manager: forecast fallback, velocity, timezone
# --------------------------------------------------------------------------- #
def _seed_sales(db, item, per_day, days):
    for d in range(days):
        o = Order(restaurant_id=RID, customer_phone="+920000000009", status="confirmed",
                  total_amount=item.price, order_source="seed",
                  created_at=datetime.utcnow() - timedelta(days=d))
        db.add(o)
        db.flush()
        db.add(OrderItem(restaurant_id=RID, order_id=o.id, menu_item_id=item.id,
                         quantity=per_day, price=item.price))
    db.commit()


def test_forecast_falls_back_when_prophet_breaks(db):
    z, _ = _seed_burgers(db)
    _seed_sales(db, z, per_day=3, days=20)
    with patch("prophet.Prophet", side_effect=RuntimeError("stan exploded")):
        fc = manager_agent.forecast_item_demand(db, RID, z.id, horizon_days=5)
    assert fc["status"] == "ok_fallback"
    assert len(fc["forecast"]) == 5
    assert all(f["predicted_quantity"] >= 0 for f in fc["forecast"])


def test_avg_daily_sales_uses_item_lifetime(db):
    z, _ = _seed_burgers(db)
    _seed_sales(db, z, per_day=3, days=5)  # 15 units across 5 days
    velocity = manager_agent._avg_daily_sales(db, RID, z.id, days=30)
    assert 2.0 <= velocity <= 3.5  # ~3/day, NOT 0.5/day


def test_peak_hours_in_restaurant_timezone(db):
    z, _ = _seed_burgers(db)
    # Order at 08:00 UTC == 13:00 in Asia/Karachi (+5)
    o = Order(restaurant_id=RID, customer_phone="+920000000010", status="confirmed",
              total_amount=350, order_source="seed",
              created_at=datetime.utcnow().replace(hour=8, minute=0, second=0, microsecond=0))
    db.add(o)
    db.commit()
    hours = manager_agent.peak_hours(db, RID, days=2)
    assert next(h["orders"] for h in hours if h["hour"] == 13) >= 1
    assert next(h["orders"] for h in hours if h["hour"] == 8) == 0


# --------------------------------------------------------------------------- #
# Feedback: negative review alerts the owner
# --------------------------------------------------------------------------- #
def test_negative_feedback_publishes_alert(db):
    fb = Feedback(restaurant_id=RID, customer_phone="+920000000011",
                  rating=1, sentiment="negative", comment="bakwas")
    db.add(fb)
    db.commit()

    sub = redis_lib.Redis.from_url(settings.REDIS_URL, decode_responses=True)
    pubsub = sub.pubsub()
    pubsub.subscribe(order_channel(RID))
    pubsub.get_message(timeout=1)  # drain subscribe confirmation

    announce_negative_feedback(db, RID, fb)

    event = None
    for _ in range(10):
        m = pubsub.get_message(timeout=1)
        if m and m.get("type") == "message":
            event = json.loads(m["data"])
            break
    pubsub.close()
    sub.close()
    assert event is not None
    assert event["type"] == "feedback_alert"
    assert event["rating"] == 1
