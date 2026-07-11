import json
from unittest.mock import patch

import pytest
import redis
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.core.config import settings
from backend.core.notifications import order_channel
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
    headers, rid = signup(client, email=email, name="Notify Diner")
    item = client.post("/menu", json={
        "name": "Burger", "price": 300, "category": "Food", "initial_stock": 50,
    }, headers=headers).json()
    return headers, rid, item["id"]


def _read_event(pubsub, tries=15):
    for _ in range(tries):
        m = pubsub.get_message(timeout=1)
        if m and m.get("type") == "message":
            return json.loads(m["data"])
    return None


def test_new_order_publishes_event(db):
    headers, rid, item_id = _setup("nt1@test.com")
    sub = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
    pubsub = sub.pubsub()
    pubsub.subscribe(order_channel(rid))
    pubsub.get_message(timeout=1)  # drain subscribe confirmation

    client.post("/orders", json={
        "customer_phone": "+923480000001", "items": [{"menu_item_id": item_id, "quantity": 2}],
    }, headers=headers)

    event = _read_event(pubsub)
    pubsub.close()
    sub.close()
    assert event is not None
    assert event["type"] == "new_order"
    assert event["total_amount"] == 600.0
    assert event["items_count"] == 1


def test_status_update_publishes_event(db):
    headers, rid, item_id = _setup("nt2@test.com")
    oid = client.post("/orders", json={
        "customer_phone": "+923480000002", "items": [{"menu_item_id": item_id, "quantity": 1}],
    }, headers=headers).json()["id"]

    sub = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
    pubsub = sub.pubsub()
    pubsub.subscribe(order_channel(rid))
    pubsub.get_message(timeout=1)

    client.patch(f"/orders/{oid}/status", json={"status": "preparing"}, headers=headers)
    event = _read_event(pubsub)
    pubsub.close()
    sub.close()
    assert event is not None
    assert event["type"] == "order_updated"
    assert event["status"] == "preparing"


def test_owner_whatsapp_alert_when_configured(db):
    headers, rid, item_id = _setup("nt3@test.com")
    client.patch("/restaurant", json={"notification_phone": "+923009998877"}, headers=headers)
    client.patch("/restaurant/whatsapp", json={"phone_number_id": "PNID_NT3"}, headers=headers)

    with patch("backend.api.routes.webhook.send_whatsapp_reply") as mock_send:
        client.post("/orders", json={
            "customer_phone": "+923480000003", "items": [{"menu_item_id": item_id, "quantity": 1}],
        }, headers=headers)
        assert mock_send.called
        to_phone, message = mock_send.call_args[0][0], mock_send.call_args[0][1]
        assert to_phone == "+923009998877"
        assert "new order" in message.lower()


def test_no_owner_alert_without_config(db):
    headers, rid, item_id = _setup("nt4@test.com")  # no notification_phone / whatsapp
    with patch("backend.api.routes.webhook.send_whatsapp_reply") as mock_send:
        client.post("/orders", json={
            "customer_phone": "+923480000004", "items": [{"menu_item_id": item_id, "quantity": 1}],
        }, headers=headers)
        mock_send.assert_not_called()


def test_stream_requires_valid_token(db):
    assert client.get("/orders/stream").status_code == 422          # missing token
    assert client.get("/orders/stream?token=garbage").status_code == 401  # bad token
