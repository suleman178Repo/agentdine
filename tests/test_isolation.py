"""
Cross-tenant isolation suite (M6).

Sets up two fully-populated restaurants (A and B) and proves, endpoint by
endpoint, that one restaurant can NEVER read or mutate the other's data. This is
the guarantee the whole multi-tenant SaaS rests on.
"""
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import Feedback
from tests.factories import signup

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def _setup(session, email, name, item_name, phone, rating):
    """Create a restaurant with a menu item, an order, a customer, and feedback."""
    headers, rid = signup(client, email=email, name=name)
    item = client.post("/menu", json={
        "name": item_name, "price": 300, "category": "Food",
        "initial_stock": 50, "is_perishable": True,
    }, headers=headers).json()
    order = client.post("/orders", json={
        "customer_phone": phone, "order_source": "dashboard",
        "items": [{"menu_item_id": item["id"], "quantity": 2}],
    }, headers=headers).json()
    customer_id = client.get("/customers", headers=headers).json()["customers"][0]["id"]
    session.add(Feedback(restaurant_id=rid, customer_phone=phone, rating=rating,
                         sentiment="positive", comment="ok"))
    session.commit()
    return {
        "headers": headers, "rid": rid, "item_id": item["id"],
        "order_id": order["id"], "customer_id": customer_id, "phone": phone,
    }


@pytest.fixture
def two(db):
    a = _setup(db, "a@iso.com", "Rest A", "A Special", "+920000000001", 5)
    b = _setup(db, "b@iso.com", "Rest B", "B Special", "+920000000002", 1)
    return a, b


def test_menu_isolation(two):
    a, b = two
    a_menu = client.get("/menu", headers=a["headers"]).json()["menu"]
    ids = {i["id"] for i in a_menu}
    assert a["item_id"] in ids
    assert b["item_id"] not in ids  # B's item never leaks into A's menu


def test_orders_isolation(two):
    a, b = two
    a_orders = client.get("/orders", headers=a["headers"]).json()
    ids = {o["id"] for o in a_orders["orders"]}
    assert a_orders["total"] == 1
    assert a["order_id"] in ids and b["order_id"] not in ids


def test_customers_isolation(two):
    a, b = two
    a_customers = client.get("/customers", headers=a["headers"]).json()
    phones = {c["phone"] for c in a_customers["customers"]}
    assert a_customers["total"] == 1
    assert a["phone"] in phones and b["phone"] not in phones
    # A cannot fetch B's customer by id
    assert client.get(f"/customers/{b['customer_id']}", headers=a["headers"]).status_code == 404
    # but can fetch its own
    assert client.get(f"/customers/{a['customer_id']}", headers=a["headers"]).status_code == 200


def test_analytics_isolation(two):
    a, b = two
    summ = client.get("/analytics/summary?days=30", headers=a["headers"]).json()
    assert summ["total_orders"] == 1
    assert summ["total_revenue"] == 600.0  # 2 x 300, only A's order

    top = client.get("/analytics/top-items?days=30", headers=a["headers"]).json()["items"]
    assert all(i["name"] == "A Special" for i in top)


def test_feedback_isolation(two):
    a, b = two
    fb = client.get("/analytics/feedback?days=30", headers=a["headers"]).json()
    assert fb["summary"]["total_responses"] == 1
    assert fb["summary"]["average_rating"] == 5.0  # A gave 5; B's 1-star excluded
    assert all(r["customer_phone"] == a["phone"] for r in fb["recent"])


def test_promotions_isolation(two):
    a, b = two
    plan = client.get("/promotions/eod-discounts", headers=a["headers"]).json()
    item_ids = {d["menu_item_id"] for d in plan["discounts"]}
    assert b["item_id"] not in item_ids
    assert all(d["name"] == "A Special" for d in plan["discounts"])


def test_menu_mutation_isolation(two):
    a, b = two
    # A cannot edit / restock / delete B's item
    assert client.patch(f"/menu/{b['item_id']}", json={"price": 1}, headers=a["headers"]).status_code == 404
    assert client.patch(f"/menu/{b['item_id']}/stock", json={"quantity_available": 0}, headers=a["headers"]).status_code == 404
    assert client.delete(f"/menu/{b['item_id']}", headers=a["headers"]).status_code == 404
    # B's item is untouched
    b_item = next(i for i in client.get("/menu", headers=b["headers"]).json()["menu"] if i["id"] == b["item_id"])
    assert b_item["price"] == 300.0 and b_item["stock"] == 48  # 50 - 2 ordered


def test_pairings_and_forecast_scoped(two):
    a, b = two
    # pairing for B's item id, queried with A's token, must not expose B data
    pair = client.get(f"/analytics/pairings/{b['item_id']}", headers=a["headers"]).json()
    assert pair["pairings"] == []
    fc = client.get(f"/analytics/forecast/{b['item_id']}", headers=a["headers"]).json()
    assert fc["status"] == "insufficient_history"  # A has no history for B's item


@pytest.mark.parametrize("method,path", [
    ("get", "/menu"),
    ("post", "/menu"),
    ("get", "/orders"),
    ("post", "/orders"),
    ("get", "/customers"),
    ("get", "/analytics/summary"),
    ("get", "/analytics/feedback"),
    ("get", "/promotions/eod-discounts"),
    ("get", "/restaurant"),
])
def test_dashboard_endpoints_require_auth(db, method, path):
    resp = client.post(path, json={}) if method == "post" else client.get(path)
    assert resp.status_code == 403
