from sqlalchemy.orm import Session
from backend.db.models import MenuItem, Inventory

def validate_order(order_items: list, db: Session, restaurant_id: int) -> dict:
    """
    Kitchen Agent - validates order against this restaurant's real inventory.
    """
    validated = []
    issues = []

    for item in order_items:
        item_name = item["name"]
        quantity = item["quantity"]
        customization = item.get("customization", "")

        menu_item = db.query(MenuItem).filter(
            MenuItem.restaurant_id == restaurant_id,
            MenuItem.name.ilike(f"%{item_name}%"),
            MenuItem.is_available == True
        ).first()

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
                MenuItem.is_available == True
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
