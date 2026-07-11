from unittest.mock import patch, MagicMock

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import Order
from backend.agents.waiter_agent import build_restaurant_identity
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


# --------------------------------------------------------------------------- #
# Persona
# --------------------------------------------------------------------------- #
def test_restaurant_identity_personalized():
    line = build_restaurant_identity({"name": "Napoli Pizza House", "cuisine": "Italian pizza"})
    assert "Napoli Pizza House" in line and "Italian pizza" in line
    default = build_restaurant_identity(None)
    assert "AgentDine" in default


# --------------------------------------------------------------------------- #
# AI menu import
# --------------------------------------------------------------------------- #
SAMPLE_EXTRACT = [
    {"name": "Margherita Pizza", "name_urdu": None, "price": 900.0, "category": "Pizza", "is_perishable": True},
    {"name": "Cola", "name_urdu": None, "price": 100.0, "category": "Drinks", "is_perishable": False},
    {"name": "Mystery Special", "name_urdu": None, "price": None, "category": "Pizza", "is_perishable": True},
]


def test_menu_import_preview_and_create(db):
    headers, rid = signup(client, email="imp@test.com", name="Import Diner")

    with patch("backend.agents.menu_import.extract_menu_items", return_value=SAMPLE_EXTRACT):
        prev = client.post("/menu/import", json={"text": "PIZZA MENU ... lots of text"}, headers=headers)
    assert prev.status_code == 200
    assert prev.json()["status"] == "preview" and prev.json()["count"] == 3

    with patch("backend.agents.menu_import.extract_menu_items", return_value=SAMPLE_EXTRACT):
        res = client.post("/menu/import", json={"text": "PIZZA MENU ...", "dry_run": False}, headers=headers)
    body = res.json()
    assert body["created_count"] == 2           # priced items created
    assert body["skipped_count"] == 1           # unpriced skipped, reported
    assert body["skipped"][0]["name"] == "Mystery Special"

    menu = client.get("/menu", headers=headers).json()["menu"]
    assert {m["name"] for m in menu} == {"Margherita Pizza", "Cola"}


def test_menu_import_confirm_bulk(db):
    headers, rid = signup(client, email="imp2@test.com", name="Bulk Diner")
    rows = [
        {"name": "Zinger", "price": 350, "category": "Burgers", "initial_stock": 20},
        {"name": "Fries", "price": 150, "category": "Sides", "initial_stock": 40},
    ]
    res = client.post("/menu/import/confirm", json={"items": rows}, headers=headers)
    assert res.status_code == 201
    assert res.json()["created_count"] == 2
    menu = client.get("/menu", headers=headers).json()["menu"]
    assert {m["name"] for m in menu} == {"Zinger", "Fries"}
    assert next(m for m in menu if m["name"] == "Zinger")["stock"] == 20


# --------------------------------------------------------------------------- #
# Sandbox bot test
# --------------------------------------------------------------------------- #
def test_sandbox_chat_never_saves_order(db):
    headers, rid = signup(client, email="sbx@test.com", name="Sandbox Diner")
    client.post("/menu", json={"name": "Burger", "price": 300, "category": "Food",
                               "initial_stock": 10}, headers=headers)

    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "Order confirmed!",
            "order_confirmed": {"items": [{"name": "Burger", "quantity": 1}]},
            "conversation_history": [],
        }
        res = client.post("/chat/test", json={"message": "one burger confirm"}, headers=headers)

    data = res.json()
    assert res.status_code == 200
    assert data["order_saved"]["sandbox"] is True
    assert data["order_saved"]["order_id"] is None
    assert "Test mode" in data["reply"]
    # nothing persisted
    assert db.query(Order).filter(Order.restaurant_id == rid).count() == 0


def test_sandbox_requires_auth(db):
    assert client.post("/chat/test", json={"message": "hi"}).status_code == 403


# --------------------------------------------------------------------------- #
# Onboarding checklist
# --------------------------------------------------------------------------- #
def test_onboarding_progress_flow(db):
    headers, rid = signup(client, email="onb@test.com", name="Wizard Diner")

    s0 = client.get("/restaurant/onboarding", headers=headers).json()
    assert s0["completed"] == 0 and s0["is_live"] is False

    client.patch("/restaurant", json={"cuisine": "Pakistani BBQ"}, headers=headers)
    client.post("/menu", json={"name": "Tikka", "price": 450, "category": "BBQ",
                               "initial_stock": 30}, headers=headers)
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {"reply": "Hello!", "order_confirmed": None, "conversation_history": []}
        client.post("/chat/test", json={"message": "salam"}, headers=headers)
    client.patch("/restaurant/whatsapp", json={"phone_number_id": "PNID_ONB"}, headers=headers)

    s1 = client.get("/restaurant/onboarding", headers=headers).json()
    assert s1["completed"] == 4 and s1["progress_pct"] == 100
    assert s1["is_live"] is True
    assert all(step["done"] for step in s1["steps"])
