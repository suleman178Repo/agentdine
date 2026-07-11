import os
import json
from fastapi.testclient import TestClient


# Ensure test environment variables are set before importing app/config
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_agentdine.db")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/0")
os.environ.setdefault("GROQ_API_KEY", "test_groq_key")
os.environ.setdefault("WHATSAPP_TOKEN", "test_whatsapp_token")
os.environ.setdefault("WHATSAPP_PHONE_NUMBER_ID", "test_phone_id")
os.environ.setdefault("WHATSAPP_VERIFY_TOKEN", "test_verify_token")


from backend.db.database import SessionLocal, Base, engine
from backend.db.models import MenuItem, Inventory, Customer, Order, OrderItem
from tests.factories import ensure_restaurant, RID


def setup_module(module):
    """Create test database and tables."""
    # Create tables in the test DB
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    _s = SessionLocal()
    ensure_restaurant(_s)
    _s.close()


def teardown_module(module):
    # remove test DB file if exists
    try:
        os.remove("test_agentdine.db")
    except Exception:
        pass


def create_menu_item(session, name="Test Item", price=100, qty=10):
    item = MenuItem(restaurant_id=RID, name=name, name_urdu=None, price=price, category="Test", is_available=True)
    session.add(item)
    session.flush()
    inv = Inventory(restaurant_id=RID, menu_item_id=item.id, quantity_available=qty, low_stock_threshold=1)
    session.add(inv)
    session.commit()
    return item


def test_create_order_creates_customer_and_deducts_inventory():
    from backend.main import app

    client = TestClient(app)

    db = SessionLocal()
    # seed one menu item
    item = create_menu_item(db, name="Zinger Test", price=200, qty=5)

    payload = {
        "customer_phone": "+923001111111",
        "order_source": "dashboard",
        "items": [{"menu_item_id": item.id, "quantity": 2}]
    }

    resp = client.post("/orders", json=payload)
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["customer_phone"] == payload["customer_phone"]
    assert body["total_amount"] == 400.0

    # verify customer created and metrics updated
    customer = db.query(Customer).filter(Customer.phone == payload["customer_phone"]).first()
    assert customer is not None
    assert customer.total_orders == 1
    assert float(customer.total_spent) == 400.0

    # inventory deducted
    inv = db.query(Inventory).filter(Inventory.menu_item_id == item.id).first()
    assert inv.quantity_available == 3
    db.close()


def test_insufficient_stock_returns_400_and_no_customer_created():
    from backend.main import app

    client = TestClient(app)

    db = SessionLocal()
    # seed one menu item with low stock
    item = create_menu_item(db, name="Low Stock Item", price=50, qty=1)

    payload = {
        "customer_phone": "+923002222222",
        "order_source": "dashboard",
        "items": [{"menu_item_id": item.id, "quantity": 2}]
    }

    resp = client.post("/orders", json=payload)
    assert resp.status_code == 400

    # verify no customer created
    customer = db.query(Customer).filter(Customer.phone == payload["customer_phone"]).first()
    assert customer is None
    db.close()
