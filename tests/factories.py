"""Shared test helpers for the multi-tenant schema."""
from backend.db.models import Restaurant

# The default tenant every test's data belongs to (matches the app default).
RID = 1


def ensure_restaurant(session, rid: int = RID, slug: str | None = None) -> int:
    """Create a restaurant row if it doesn't exist yet; return its id."""
    if not session.query(Restaurant).filter_by(id=rid).first():
        session.add(Restaurant(
            id=rid, name=f"Test Restaurant {rid}", slug=slug or f"test{rid}",
            is_active=True, subscription_status="active",
        ))
        session.commit()
    return rid
