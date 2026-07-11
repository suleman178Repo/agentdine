from unittest.mock import patch, MagicMock

from backend.agents import waiter_agent
from backend.agents.waiter_agent import _is_confirmation_request, build_customer_context


# --------------------------------------------------------------------------- #
# Safety net: "still asking to confirm" detection
# --------------------------------------------------------------------------- #
def test_confirmation_request_detects_asking():
    for asking in [
        "Order: 1 Mutton Karahi = Rs.1200, address: X. Confirm kar dun?",
        "Shall I confirm the order?",
        "Kya yeh sahi hai?",
        "کیا کنفرم کر دوں؟",
    ]:
        assert _is_confirmation_request(asking) is True


def test_confirmation_request_ignores_statements():
    for done in [
        "Order confirm ho gaya, shukriya!",
        "Aapka order confirm ho gaya hai.",
        "Your order is confirmed, thank you!",
    ]:
        assert _is_confirmation_request(done) is False


def _fake_groq(content: str):
    resp = MagicMock()
    resp.choices = [MagicMock()]
    resp.choices[0].message.content = content
    client = MagicMock()
    client.chat.completions.create.return_value = resp
    return client


def test_order_not_placed_while_reply_still_asks():
    """Even if the model emits the block while asking, it must be suppressed."""
    content = (
        "Order: 1 Beef Burger = Rs.300, address: House 9. Confirm kar dun?\n"
        'ORDER_CONFIRMED:\n{"items": [{"name": "Beef Burger", "quantity": 1, "customization": "none"}], '
        '"customer_name": "Ali", "delivery_address": "House 9"}'
    )
    with patch.object(waiter_agent, "client", _fake_groq(content)):
        result = waiter_agent.chat_with_waiter("Ali, House 9", [], [{"name": "Beef Burger", "price": 300, "category": "Burgers", "stock": 10}])
    assert result["order_confirmed"] is None  # suppressed — customer hasn't said yes


def test_order_placed_on_real_confirmation():
    content = (
        "Order confirm ho gaya, shukriya Ali!\n"
        'ORDER_CONFIRMED:\n{"items": [{"name": "Beef Burger", "quantity": 1, "customization": "none"}], '
        '"customer_name": "Ali", "delivery_address": "House 9"}'
    )
    with patch.object(waiter_agent, "client", _fake_groq(content)):
        result = waiter_agent.chat_with_waiter("haan confirm", [], [{"name": "Beef Burger", "price": 300, "category": "Burgers", "stock": 10}])
    assert result["order_confirmed"] is not None
    assert result["order_confirmed"]["delivery_address"] == "House 9"


def test_customer_context_returning_vs_new():
    returning = build_customer_context({"returning": True, "name": "Sara", "address": "Flat 7", "total_orders": 3})
    assert "Sara" in returning and "Flat 7" in returning and "Yes" in returning
    new = build_customer_context({"returning": False})
    assert "first-time" in new
