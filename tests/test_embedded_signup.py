from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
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


@pytest.fixture
def meta_configured():
    """Temporarily pretend the platform Meta app is configured."""
    old = (settings.META_APP_ID, settings.META_APP_SECRET, settings.META_CONFIG_ID)
    settings.META_APP_ID, settings.META_APP_SECRET, settings.META_CONFIG_ID = "app123", "secret456", "cfg789"
    yield
    settings.META_APP_ID, settings.META_APP_SECRET, settings.META_CONFIG_ID = old


ES_RESULT = {
    "waba_id": "WABA1", "phone_number_id": "PNID_ES_1",
    "display_phone_number": "+92 300 1234567", "access_token": "biz-token-xyz",
    "registered": True,
}


def test_es_unconfigured_returns_503(db):
    headers, _ = signup(client, email="es1@test.com", name="ES One")
    res = client.post("/restaurant/whatsapp/embedded-signup", json={"code": "authcode123"}, headers=headers)
    assert res.status_code == 503


def test_es_config_endpoint(db, meta_configured):
    headers, _ = signup(client, email="es2@test.com", name="ES Two")
    cfg = client.get("/restaurant/whatsapp/es-config", headers=headers).json()
    assert cfg["configured"] is True
    assert cfg["app_id"] == "app123" and cfg["config_id"] == "cfg789"


def test_es_success_connects_restaurant(db, meta_configured):
    headers, rid = signup(client, email="es3@test.com", name="ES Three")
    with patch("backend.core.embedded_signup.complete_embedded_signup", return_value=ES_RESULT):
        res = client.post("/restaurant/whatsapp/embedded-signup", json={"code": "authcode123"}, headers=headers)
    body = res.json()
    assert res.status_code == 200
    assert body["whatsapp_connected"] is True
    assert body["phone_number_id"] == "PNID_ES_1"

    profile = client.get("/restaurant", headers=headers).json()
    assert profile["whatsapp_connected"] is True
    assert profile["phone_number_id"] == "PNID_ES_1"


def test_es_number_uniqueness(db, meta_configured):
    h1, _ = signup(client, email="es4a@test.com", name="ES 4a")
    h2, _ = signup(client, email="es4b@test.com", name="ES 4b")
    with patch("backend.core.embedded_signup.complete_embedded_signup", return_value=ES_RESULT):
        assert client.post("/restaurant/whatsapp/embedded-signup", json={"code": "code-one"}, headers=h1).status_code == 200
        assert client.post("/restaurant/whatsapp/embedded-signup", json={"code": "code-two"}, headers=h2).status_code == 409


def test_es_meta_failure_returns_502(db, meta_configured):
    from backend.core.embedded_signup import EmbeddedSignupError
    headers, _ = signup(client, email="es5@test.com", name="ES Five")
    with patch("backend.core.embedded_signup.complete_embedded_signup",
               side_effect=EmbeddedSignupError("Meta API error: bad code")):
        res = client.post("/restaurant/whatsapp/embedded-signup", json={"code": "expired"}, headers=headers)
    assert res.status_code == 502
    assert "bad code" in res.json()["detail"]


def test_managed_setup_request_fallback(db):
    headers, _ = signup(client, email="es6@test.com", name="ES Six")
    res = client.post("/restaurant/whatsapp/request-setup",
                      json={"whatsapp_number": "+923001231234"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["status"] == "setup_requested"

    profile = client.get("/restaurant", headers=headers).json()
    assert profile["whatsapp_setup_pending"] is True
    assert profile["whatsapp_connected"] is False

    # Once connected (manually or via ES), pending flag clears.
    client.patch("/restaurant/whatsapp", json={"phone_number_id": "PNID_MANUAL"}, headers=headers)
    profile2 = client.get("/restaurant", headers=headers).json()
    assert profile2["whatsapp_setup_pending"] is False
    assert profile2["whatsapp_connected"] is True
