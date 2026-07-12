import logging

from sqlalchemy import func
from sqlalchemy.orm import Session
from backend.db.models import MenuItem, Inventory

logger = logging.getLogger(__name__)

# Sanity bounds on a single line item; anything outside is an LLM misread, not
# a real order ("100 zinger burgers" should never silently reach the kitchen).
MIN_QTY = 1
MAX_QTY = 50


def _find_menu_item(db: Session, restaurant_id: int, item_name: str):
    """
    Resolve a (possibly loose) item name to exactly one menu item.

    Match order: exact (case-insensitive) -> unique substring -> unique prefix.
    If several items match ambiguously ("burger" -> Zinger Burger AND Beef
    Burger) we refuse to guess and return the candidates so the waiter can ask
    the customer which one they meant — never silently charge the wrong item.
    """
    name = (item_name or "").strip()
    if not name:
        return None, None
    base = db.query(MenuItem).filter(
        MenuItem.restaurant_id == restaurant_id,
        MenuItem.is_available == True,  # noqa: E712
    )

    exact = base.filter(func.lower(MenuItem.name) == name.lower()).first()
    if exact:
        return exact, None

    matches = base.filter(MenuItem.name.ilike(f"%{name}%")).all()
    if len(matches) == 1:
        return matches[0], None
    if len(matches) > 1:
        prefixed = [m for m in matches if m.name.lower().startswith(name.lower())]
        if len(prefixed) == 1:
            return prefixed[0], None
        return None, [m.name for m in matches]  # ambiguous
    return None, None


def validate_order(order_items: list, db: Session, restaurant_id: int) -> dict:
    """
    Kitchen Agent - validates order against this restaurant's real inventory.
    """
    validated = []
    issues = []

    for item in order_items:
        item_name = item.get("name", "")
        quantity = item.get("quantity", 0)
        customization = item.get("customization", "")

        # Quantity sanity: reject obvious LLM misreads before touching stock.
        try:
            quantity = int(quantity)
        except (TypeError, ValueError):
            quantity = 0
        if quantity < MIN_QTY or quantity > MAX_QTY:
            issues.append({
                "item": item_name,
                "issue": "invalid_quantity",
                "requested_quantity": quantity,
                "message": f"INVALID_QUANTITY: {item_name} x{quantity}. Ask the customer to confirm the quantity (1-{MAX_QTY}).",
            })
            continue

        menu_item, ambiguous = _find_menu_item(db, restaurant_id, item_name)

        if ambiguous:
            options = " / ".join(ambiguous[:4])
            issues.append({
                "item": item_name,
                "issue": "ambiguous",
                "candidates": ambiguous[:4],
                "message": f"AMBIGUOUS: '{item_name}' matches several items ({options}). Ask the customer which one they mean.",
            })
            continue

        if not menu_item:
            issues.append({
                "item": item_name,
                "issue": "not_found",
                "message": f"{item_name} is not on the menu."
            })
            continue

        inventory = db.query(Inventory).filter(
            Inventory.restaurant_id == restaurant_id,
            Inventory.menu_item_id == menu_item.id
        ).first()

        if not inventory or inventory.quantity_available < quantity:
            available = inventory.quantity_available if inventory else 0

            alternative = db.query(MenuItem).filter(
                MenuItem.restaurant_id == restaurant_id,
                MenuItem.category == menu_item.category,
                MenuItem.id != menu_item.id,
                MenuItem.is_available == True  # noqa: E712
            ).join(Inventory).filter(
                Inventory.quantity_available > 0
            ).first()

            issues.append({
                "item": item_name,
                "issue": "out_of_stock",
                "available_quantity": available,
                "requested_quantity": quantity,
                "alternative_name": alternative.name if alternative else None,
                "message": f"OUT_OF_STOCK: {item_name} (Available: {available}). Suggest {alternative.name if alternative else 'nothing'}."
            })
            continue

        validated.append({
            "menu_item_id": menu_item.id,
            "name": menu_item.name,
            "quantity": quantity,
            "customization": customization,
            "price": float(menu_item.price),
            "subtotal": float(menu_item.price) * quantity
        })

    total_amount = sum(item["subtotal"] for item in validated)

    return {
        "approved": len(issues) == 0,
        "validated_items": validated,
        "issues": issues,
        "total_amount": total_amount
    }
