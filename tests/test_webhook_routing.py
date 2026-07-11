from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import Restaurant
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _payload(phone_number_id: str, msg_id: str, body: str = "hi"):
    return {
        "entry": [{
            "changes": [{
                "value": {
                    "metadata": {"phone_number_id": phone_number_id},
                    "messages": [{
                        "type": "text", "from": "923001112223", "id": msg_id,
                        "text": {"body": body},
                    }],
                }
            }]
        }]
    }


def test_webhook_routes_to_restaurant_by_phone_number_id(db):
    r = Restaurant(name="Alpha", slug="alpha", phone_number_id="PNID_ALPHA", is_active=True)
    db.add(r)
    db.commit()
    rid = r.id

    with patch("backend.api.routes.webhook.validate_webhook_signature", return_value=True), \
         patch("backend.api.routes.webhook.send_whatsapp_reply"), \
         patch("backend.api.routes.webhook.process_chat_message", return_value={"reply": "hello"}) as mock_proc:
        res = client.post("/webhook", json=_payload("PNID_ALPHA", "wamid.route1"))

    assert res.status_code == 200
    assert res.json()["processed"] == 1
    # The message was routed to Alpha's restaurant_id.
    chat_msg = mock_proc.call_args[0][0]
    assert chat_msg.restaurant_id == rid


def test_webhook_ignores_unknown_number(db):
    with patch("backend.api.routes.webhook.validate_webhook_signature", return_value=True), \
         patch("backend.api.routes.webhook.send_whatsapp_reply"), \
         patch("backend.api.routes.webhook.process_chat_message") as mock_proc:
        res = client.post("/webhook", json=_payload("PNID_NOBODY", "wamid.route2"))

    assert res.status_code == 200
    assert res.json()["processed"] == 0
    mock_proc.assert_not_called()  # no restaurant -> not processed


def test_connect_whatsapp_and_uniqueness(db):
    headers, _ = signup(client, email="wa1@test.com", name="WA One")
    res = client.patch("/restaurant/whatsapp", json={"phone_number_id": "PNID_100"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["whatsapp_connected"] is True

    # A different restaurant cannot claim the same number.
    headers2, _ = signup(client, email="wa2@test.com", name="WA Two")
    res2 = client.patch("/restaurant/whatsapp", json={"phone_number_id": "PNID_100"}, headers=headers2)
    assert res2.status_code == 409


def test_get_restaurant_shows_connection_state(db):
    headers, _ = signup(client, email="wa3@test.com", name="WA Three")
    before = client.get("/restaurant", headers=headers).json()
    assert before["whatsapp_connected"] is False

    client.patch("/restaurant/whatsapp", json={"phone_number_id": "PNID_200"}, headers=headers)
    after = client.get("/restaurant", headers=headers).json()
    assert after["whatsapp_connected"] is True
    assert after["phone_number_id"] == "PNID_200"
