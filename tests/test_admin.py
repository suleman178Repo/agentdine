import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.create_admin import create_admin
from tests.factories import signup

client = TestClient(app)

ADMIN_EMAIL, ADMIN_PASS = "founder@agentdine.pk", "founderpass123"


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture
def admin_headers(db):
    create_admin(ADMIN_EMAIL, ADMIN_PASS)
    res = client.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASS})
    assert res.status_code == 200
    body = res.json()
    assert body["role"] == "platform_admin" and body["restaurant_id"] is None
    return {"Authorization": f"Bearer {body['access_token']}"}


def _restaurant_with_order(email, name):
    headers, rid = signup(client, email=email, name=name)
    item = client.post("/menu", json={"name": "Burger", "price": 300, "category": "Food",
                                      "initial_stock": 50}, headers=headers).json()
    client.post("/orders", json={"customer_phone": "+923490000001",
                                 "items": [{"menu_item_id": item["id"], "quantity": 2}]}, headers=headers)
    return headers, rid


def test_admin_routes_forbidden_for_owners(db):
    headers, _ = signup(client, email="own@adm.com", name="Owner Diner")
    for path in ("/admin/overview", "/admin/restaurants", "/admin/setup-requests"):
        assert client.get(path, headers=headers).status_code == 403
    assert client.get("/admin/overview").status_code == 403  # unauthenticated


def test_overview_kpis(db, admin_headers):
    _restaurant_with_order("kpi1@adm.com", "KPI One")
    _restaurant_with_order("kpi2@adm.com", "KPI Two")

    ov = client.get("/admin/overview", headers=admin_headers).json()
    assert ov["restaurants"]["total"] == 2
    assert ov["restaurants"]["active"] == 2
    assert ov["restaurants"]["signups_7d"] == 2
    assert ov["orders"]["last_30d"] == 2
    assert ov["orders"]["gmv_30d"] == 1200.0  # 2 orders x (2 x 300)


def test_restaurant_list_and_detail(db, admin_headers):
    _, rid = _restaurant_with_order("list1@adm.com", "Listed Diner")

    rows = client.get("/admin/restaurants", headers=admin_headers).json()["restaurants"]
    row = next(r for r in rows if r["id"] == rid)
    assert row["owner_email"] == "list1@adm.com"
    assert row["orders_30d"] == 1 and row["revenue_30d"] == 600.0
    assert row["menu_items"] == 1

    detail = client.get(f"/admin/restaurants/{rid}", headers=admin_headers).json()
    assert detail["name"] == "Listed Diner"
    assert detail["users"][0]["email"] == "list1@adm.com"
    assert detail["orders_30d"] == 1


def test_suspend_blocks_owner_and_webhook(db, admin_headers):
    owner_headers, rid = _restaurant_with_order("susp@adm.com", "Suspend Diner")

    res = client.patch(f"/admin/restaurants/{rid}",
                       json={"is_active": False, "subscription_status": "suspended"},
                       headers=admin_headers)
    assert res.json()["is_active"] is False

    # Suspended restaurant's owner is locked out of tenant APIs...
    assert client.get("/menu", headers=owner_headers).status_code == 403
    # ...and its WhatsApp number no longer routes.
    from backend.api.routes.webhook import resolve_restaurant
    client.patch(f"/admin/restaurants/{rid}", json={"phone_number_id": "PNID_SUSP"}, headers=admin_headers)
    assert resolve_restaurant(db, "PNID_SUSP") is None  # still inactive -> unrouted

    # Reactivate -> both work again.
    client.patch(f"/admin/restaurants/{rid}", json={"is_active": True}, headers=admin_headers)
    assert client.get("/menu", headers=owner_headers).status_code == 200
    assert resolve_restaurant(db, "PNID_SUSP") is not None


def test_setup_queue_and_managed_connect(db, admin_headers):
    owner_headers, rid = signup(client, email="queue@adm.com", name="Queue Diner")
    client.post("/restaurant/whatsapp/request-setup",
                json={"whatsapp_number": "+923001110000"}, headers=owner_headers)

    queue = client.get("/admin/setup-requests", headers=admin_headers).json()
    assert queue["total"] == 1
    assert queue["requests"][0]["whatsapp_number"] == "+923001110000"
    assert queue["requests"][0]["owner_email"] == "queue@adm.com"

    # Founder completes the managed setup -> queue clears, owner shows connected.
    client.patch(f"/admin/restaurants/{rid}",
                 json={"phone_number_id": "PNID_QUEUE", "whatsapp_token": "tok"},
                 headers=admin_headers)
    assert client.get("/admin/setup-requests", headers=admin_headers).json()["total"] == 0
    profile = client.get("/restaurant", headers=owner_headers).json()
    assert profile["whatsapp_connected"] is True
    assert profile["whatsapp_setup_pending"] is False
