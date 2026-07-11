import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.db.models import MenuItem, Inventory
from tests.factories import ensure_restaurant, RID

client = TestClient(app)

@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    ensure_restaurant(session)
    yield session
    session.close()

def test_chat_flow_waiter_only(db):
    """Test chat flow when no order is confirmed."""
    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "How can I help you?",
            "order_confirmed": None,
            "conversation_history": [{"role": "user", "content": "hi"}, {"role": "assistant", "content": "How can I help you?"}]
        }
        
        response = client.post("/chat", json={"customer_phone": "+923001111111", "message": "hi"})
        
        assert response.status_code == 200
        data = response.json()
        assert data["reply"] == "How can I help you?"
        assert data["order_confirmed"] is None
        assert data["kitchen_validation"] is None
        assert data["order_saved"] is None

def test_chat_flow_order_confirmed_and_saved(db):
    """Test chat flow when an order is confirmed and passes kitchen validation."""
    # Seed menu item
    item = MenuItem(restaurant_id=RID, name="Zinger Burger", price=350, category="Burgers", is_available=True)
    db.add(item)
    db.flush()
    db.add(Inventory(restaurant_id=RID, menu_item_id=item.id, quantity_available=10))
    db.commit()

    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "ORDER_CONFIRMED: {\"items\": [{\"name\": \"Zinger Burger\", \"quantity\": 1}]}",
            "order_confirmed": {"items": [{"name": "Zinger Burger", "quantity": 1}]},
            "conversation_history": []
        }
        
        response = client.post("/chat", json={"customer_phone": "+923002222222", "message": "I want a zinger"})
        
        assert response.status_code == 200
        data = response.json()
        assert data["order_confirmed"] is not None
        assert data["kitchen_validation"]["approved"] is True
        assert data["order_saved"] is not None
        assert data["order_saved"]["total_amount"] == 350.0

def test_chat_flow_out_of_stock(db):
    """Test chat flow when an item is out of stock."""
    # Seed menu item with 0 stock
    item = MenuItem(restaurant_id=RID, name="Out Stock Item", price=100, category="Test", is_available=True)
    db.add(item)
    db.flush()
    db.add(Inventory(restaurant_id=RID, menu_item_id=item.id, quantity_available=0))
    db.commit()

    with patch("backend.agents.graph.chat_with_waiter") as mock_waiter:
        mock_waiter.return_value = {
            "reply": "ORDER_CONFIRMED: {\"items\": [{\"name\": \"Out Stock Item\", \"quantity\": 1}]}",
            "order_confirmed": {"items": [{"name": "Out Stock Item", "quantity": 1}]},
            "conversation_history": []
        }
        
        response = client.post("/chat", json={"customer_phone": "+923003333333", "message": "I want the out of stock item"})
        
        assert response.status_code == 200
        data = response.json()
        assert data["order_confirmed"] is not None
        assert data["kitchen_validation"]["approved"] is False
        assert data["order_saved"] is None
