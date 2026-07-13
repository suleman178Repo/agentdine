"""Shared test helpers for the multi-tenant schema."""
from sqlalchemy import text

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
        # Explicit-id insert doesn't advance the sequence; bump it so a later
        # auto-increment insert (e.g. via /auth/signup) doesn't collide.
        session.execute(text("SELECT setval('restaurants_id_seq', (SELECT MAX(id) FROM restaurants))"))
        session.commit()
    return rid


def signup(client, email: str = "owner@test.com", name: str = "Test Diner", password: str = "secret123"):
    """Sign up a new tenant via the API; return (auth_headers, restaurant_id)."""
    # Distinct forwarded IP per email so the signup rate-limiter (per-IP) does
    # not throttle bulk test provisioning; mirrors real users on different IPs.
    fake_ip = f"10.{abs(hash(email)) % 255}.{abs(hash(email) >> 8) % 255}.{abs(hash(email) >> 16) % 255}"
    res = client.post("/auth/signup", json={
        "email": email, "password": password, "restaurant_name": name,
    }, headers={"X-Forwarded-For": fake_ip})
    assert res.status_code == 201, res.text
    body = res.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, body["restaurant_id"]
