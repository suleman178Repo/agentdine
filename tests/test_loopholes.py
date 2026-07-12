"""Tests for the loophole-closing sweep (security + business-logic edges)."""
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import Restaurant, Order
from backend.core.config import settings
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _setup(email, stock=50):
    headers, rid = signup(client, email=email, name="Loophole Diner")
    item = client.post("/menu", json={"name": "Burger", "price": 300, "category": "Food",
                                      "initial_stock": stock}, headers=headers).json()
    return headers, rid, item["id"]


# --------------------------------------------------------------------------- #
# Append window must not touch started/finished orders
# --------------------------------------------------------------------------- #
def test_append_window_skips_preparing_orders(db):
    headers, rid, item_id = _setup("lh1@test.com")
    phone = "+923400000001"

    def confirm_order(qty):
        # Different quantities -> different idempotency hashes, so the order
        # dedupe lock (a separate, correct mechanism) doesn't interfere.
        with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
            mock_waiter.return_value = {
                "reply": "Confirmed", "conversation_history": [],
                "order_confirmed": {"items": [{"name": "Burger", "quantity": qty}]},
            }
            return client.post("/chat", json={
                "customer_phone": phone, "message": "burger confirm", "restaurant_id": rid,
            }).json()

    first = confirm_order(1)
    oid = first["order_saved"]["order_id"]
    # Kitchen starts the order.
    client.patch(f"/orders/{oid}/status", json={"status": "preparing"}, headers=headers)

    second = confirm_order(2)
    # Must be a NEW order, not appended onto the one being cooked.
    assert second["order_saved"]["order_id"] != oid
    assert second["order_saved"]["appended"] is False
    assert db.query(Order).filter(Order.restaurant_id == rid).count() == 2


# --------------------------------------------------------------------------- #
# Schema validation: negative/zero quantities rejected
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("qty", [0, -5, 51])
def test_dashboard_order_rejects_bad_quantity(db, qty):
    headers, rid, item_id = _setup("lh2@test.com")
    res = client.post("/orders", json={
        "customer_phone": "+923400000002",
        "items": [{"menu_item_id": item_id, "quantity": qty}],
    }, headers=headers)
    assert res.status_code == 422


# --------------------------------------------------------------------------- #
# Login brute-force protection
# --------------------------------------------------------------------------- #
def test_login_rate_limited_after_10_attempts(db):
    signup(client, email="brute@test.com", name="Brute Diner")
    for i in range(10):
        r = client.post("/auth/login", json={"email": "brute@test.com", "password": "wrong"})
        assert r.status_code == 401
    r11 = client.post("/auth/login", json={"email": "brute@test.com", "password": "wrong"})
    assert r11.status_code == 429


# --------------------------------------------------------------------------- #
# Change password
# --------------------------------------------------------------------------- #
def test_change_password_flow(db):
    headers, _ = signup(client, email="pw@test.com", name="PW Diner", password="oldpass123")

    bad = client.post("/auth/change-password",
                      json={"current_password": "nope", "new_password": "newpass123"}, headers=headers)
    assert bad.status_code == 401

    ok = client.post("/auth/change-password",
                     json={"current_password": "oldpass123", "new_password": "newpass123"}, headers=headers)
    assert ok.status_code == 200

    assert client.post("/auth/login", json={"email": "pw@test.com", "password": "oldpass123"}).status_code == 401
    assert client.post("/auth/login", json={"email": "pw@test.com", "password": "newpass123"}).status_code == 200


# --------------------------------------------------------------------------- #
# Broadcast never targets blacklisted customers
# --------------------------------------------------------------------------- #
def test_broadcast_excludes_blacklisted(db):
    headers, rid, item_id = _setup("lh3@test.com", stock=100)
    # Two customers order; then one gets blacklisted.
    for phone in ("+923400000010", "+923400000011"):
        client.post("/orders", json={"customer_phone": phone,
                                     "items": [{"menu_item_id": item_id, "quantity": 30}]}, headers=headers)
    customers = client.get("/customers", headers=headers).json()["customers"]
    bad = next(c for c in customers if c["phone"] == "+923400000011")
    client.post(f"/customers/{bad['id']}/blacklist", headers=headers)

    preview = client.post("/promotions/eod-broadcast", json={"dry_run": True}, headers=headers).json()
    if preview["status"] == "dry_run":
        assert "+923400000011" not in preview["recipients"]


# --------------------------------------------------------------------------- #
# Webhook: non-text gets a polite reply; send-failure doesn't re-run agents
# --------------------------------------------------------------------------- #
def _wa_payload(pnid, msg_id, msg_type="text", body="hi"):
    msg = {"type": msg_type, "from": "923001112223", "id": msg_id}
    if msg_type == "text":
        msg["text"] = {"body": body}
    return {"entry": [{"changes": [{"value": {
        "metadata": {"phone_number_id": pnid}, "messages": [msg]}}]}]}


def test_webhook_voice_note_gets_polite_reply(db):
    r = Restaurant(name="Voice", slug="voice", phone_number_id="PNID_VOICE", is_active=True)
    db.add(r)
    db.commit()

    with patch("backend.api.routes.webhook.validate_webhook_signature", return_value=True), \
         patch("backend.api.routes.webhook.send_whatsapp_reply") as mock_send, \
         patch("backend.api.routes.webhook.process_chat_message") as mock_proc:
        res = client.post("/webhook", json=_wa_payload("PNID_VOICE", "wamid.voice1", msg_type="audio"))

    assert res.json()["processed"] == 1
    mock_proc.assert_not_called()           # agents never ran
    assert mock_send.called                 # but the customer got an explanation
    assert "text" in mock_send.call_args[0][1].lower()


def test_webhook_send_failure_does_not_release_dedupe_lock(db):
    r = Restaurant(name="Sendfail", slug="sendfail", phone_number_id="PNID_SF", is_active=True)
    db.add(r)
    db.commit()

    with patch("backend.api.routes.webhook.validate_webhook_signature", return_value=True), \
         patch("backend.api.routes.webhook.process_chat_message", return_value={"reply": "ok"}) as mock_proc, \
         patch("backend.api.routes.webhook.send_whatsapp_reply", side_effect=RuntimeError("meta down")):
        first = client.post("/webhook", json=_wa_payload("PNID_SF", "wamid.sf1"))
        # Meta retries the same message id:
        second = client.post("/webhook", json=_wa_payload("PNID_SF", "wamid.sf1"))

    assert first.json()["processed"] == 1          # counted as processed
    assert second.json()["duplicates_skipped"] == 1  # retry deduped
    assert mock_proc.call_count == 1               # agents ran exactly once


# --------------------------------------------------------------------------- #
# /chat locked down in production; pagination works
# --------------------------------------------------------------------------- #
def test_public_chat_disabled_in_production(db):
    old = settings.APP_ENV
    settings.APP_ENV = "production"
    try:
        res = client.post("/chat", json={"customer_phone": "+92300", "message": "hi", "restaurant_id": 1})
        assert res.status_code == 404
    finally:
        settings.APP_ENV = old


def test_orders_pagination(db):
    headers, rid, item_id = _setup("lh4@test.com", stock=100)
    for i in range(5):
        client.post("/orders", json={"customer_phone": f"+92340000010{i}",
                                     "items": [{"menu_item_id": item_id, "quantity": 1}]}, headers=headers)
    page = client.get("/orders?limit=2&offset=0", headers=headers).json()
    assert len(page["orders"]) == 2
    assert page["total"] == 5
    page2 = client.get("/orders?limit=2&offset=4", headers=headers).json()
    assert len(page2["orders"]) == 1
