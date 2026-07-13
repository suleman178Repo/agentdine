"""
Many owners online at once — the core SaaS guarantee.

Simulates a fleet of restaurants each running its own operations simultaneously
and proves that under heavy parallel load every owner sees ONLY their own data,
and concurrent writes across different tenants never interfere.
"""
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from tests.factories import signup

client = TestClient(app)

N_OWNERS = 30  # each does several parallel calls -> ~150 concurrent requests


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _provision(i):
    """One restaurant with a uniquely-named menu item, a customer, and an order."""
    headers, rid = signup(client, email=f"fleet{i}@test.com", name=f"Restaurant {i}")
    item = client.post("/menu", json={
        "name": f"Signature Dish {i}", "price": 100 + i, "category": "Food", "initial_stock": 500,
    }, headers=headers).json()
    client.post("/orders", json={
        "customer_phone": f"+9231000{i:04d}",
        "items": [{"menu_item_id": item["id"], "quantity": i + 1}],
    }, headers=headers)
    return {"i": i, "headers": headers, "rid": rid, "item_id": item["id"],
            "dish": f"Signature Dish {i}", "phone": f"+9231000{i:04d}"}


def test_many_owners_operate_simultaneously_without_bleed(db):
    # Provision the whole fleet in parallel.
    with ThreadPoolExecutor(max_workers=N_OWNERS) as pool:
        owners = list(pool.map(_provision, range(N_OWNERS)))

    # Each restaurant_id is distinct.
    assert len({o["rid"] for o in owners}) == N_OWNERS

    def audit(o):
        """As this owner, hit the main dashboard endpoints in parallel and
        assert everything belongs to THIS restaurant only."""
        h = o["headers"]
        errors = []

        menu = client.get("/menu", headers=h).json()["menu"]
        names = {m["name"] for m in menu}
        if names != {o["dish"]}:
            errors.append(f"owner {o['i']} menu bleed: {names}")

        orders = client.get("/orders", headers=h).json()
        if orders["total"] != 1:
            errors.append(f"owner {o['i']} sees {orders['total']} orders (expected 1)")

        customers = client.get("/customers", headers=h).json()["customers"]
        phones = {c["phone"] for c in customers}
        if phones != {o["phone"]}:
            errors.append(f"owner {o['i']} customer bleed: {phones}")

        summ = client.get("/analytics/summary?days=1", headers=h).json()
        expected_revenue = (100 + o["i"]) * (o["i"] + 1)
        if summ["total_orders"] != 1 or summ["total_revenue"] != expected_revenue:
            errors.append(f"owner {o['i']} analytics wrong: {summ}")

        me = client.get("/auth/me", headers=h).json()
        if me["restaurant"]["id"] != o["rid"]:
            errors.append(f"owner {o['i']} identity bleed: got {me['restaurant']['id']}")

        return errors

    # Every owner audits their dashboard AT THE SAME TIME.
    with ThreadPoolExecutor(max_workers=N_OWNERS) as pool:
        all_errors = [e for result in pool.map(audit, owners) for e in result]

    assert not all_errors, "TENANT BLEED UNDER LOAD:\n" + "\n".join(all_errors)


def test_concurrent_writes_across_tenants_are_independent(db):
    """Two owners editing stock on their own items at the same time don't
    step on each other."""
    owners = [_provision(100), _provision(101)]

    def restock(o, value):
        return client.patch(f"/menu/{o['item_id']}/stock",
                            json={"quantity_available": value}, headers=o["headers"])

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(restock, owners[0], 7)
        f2 = pool.submit(restock, owners[1], 999)
        assert f1.result().status_code == 200
        assert f2.result().status_code == 200

    assert client.get("/menu", headers=owners[0]["headers"]).json()["menu"][0]["stock"] == 7
    assert client.get("/menu", headers=owners[1]["headers"]).json()["menu"][0]["stock"] == 999
