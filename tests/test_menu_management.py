import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _create(headers, name="Zinger Burger", price=350, stock=20, **extra):
    body = {"name": name, "price": price, "category": "Burgers", "initial_stock": stock, **extra}
    return client.post("/menu", json=body, headers=headers)


def test_create_list_update_stock_delete(db):
    headers, _ = signup(client, email="m1@test.com", name="Menu One")

    # create
    res = _create(headers, is_perishable=True, low_stock_threshold=5)
    assert res.status_code == 201
    item = res.json()
    item_id = item["id"]
    assert item["stock"] == 20 and item["is_perishable"] is True

    # list (default excludes unavailable; item is available)
    listed = client.get("/menu", headers=headers).json()
    assert any(i["id"] == item_id for i in listed["menu"])

    # update price + availability
    upd = client.patch(f"/menu/{item_id}", json={"price": 400, "is_available": False}, headers=headers).json()
    assert upd["price"] == 400.0 and upd["is_available"] is False

    # now excluded by default, included with flag
    assert all(i["id"] != item_id for i in client.get("/menu", headers=headers).json()["menu"])
    assert any(i["id"] == item_id for i in client.get("/menu?include_unavailable=true", headers=headers).json()["menu"])

    # stock: absolute set then delta
    s1 = client.patch(f"/menu/{item_id}/stock", json={"quantity_available": 8}, headers=headers).json()
    assert s1["stock"] == 8
    s2 = client.patch(f"/menu/{item_id}/stock", json={"delta": -3}, headers=headers).json()
    assert s2["stock"] == 5

    # delete (no orders) -> hard delete
    d = client.delete(f"/menu/{item_id}", headers=headers).json()
    assert d["status"] == "deleted"
    assert client.patch(f"/menu/{item_id}", json={"price": 1}, headers=headers).status_code == 404


def test_menu_management_is_tenant_isolated(db):
    ha, _ = signup(client, email="ma@test.com", name="Rest A")
    hb, _ = signup(client, email="mb@test.com", name="Rest B")

    item_id = _create(ha, name="A Burger").json()["id"]

    # B cannot see, edit, restock, or delete A's item
    assert all(i["id"] != item_id for i in client.get("/menu", headers=hb).json()["menu"])
    assert client.patch(f"/menu/{item_id}", json={"price": 999}, headers=hb).status_code == 404
    assert client.patch(f"/menu/{item_id}/stock", json={"quantity_available": 0}, headers=hb).status_code == 404
    assert client.delete(f"/menu/{item_id}", headers=hb).status_code == 404


def test_menu_endpoints_require_auth(db):
    assert client.get("/menu").status_code == 403
    assert client.post("/menu", json={"name": "X", "price": 1, "category": "Y"}).status_code == 403
