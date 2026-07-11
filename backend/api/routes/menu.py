from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.core.deps import get_current_restaurant_id
from backend.db.models import MenuItem, Inventory

router = APIRouter()


@router.get("/menu")
def get_menu(
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    items = db.query(MenuItem).filter(
        MenuItem.restaurant_id == restaurant_id,
        MenuItem.is_available == True,
    ).all()

    menu = []
    for item in items:
        inventory = db.query(Inventory).filter(
            Inventory.restaurant_id == restaurant_id,
            Inventory.menu_item_id == item.id
        ).first()

        stock = inventory.quantity_available if inventory else 0

        menu.append({
            "id": item.id,
            "name": item.name,
            "name_urdu": item.name_urdu,
            "price": float(item.price),
            "category": item.category,
            "is_available": item.is_available,
            "stock": stock,
            "low_stock": stock <= inventory.low_stock_threshold if inventory else True
        })

    return {"menu": menu, "total_items": len(menu)}