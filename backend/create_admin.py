"""
Create (or reset) a platform admin account — founders only.

Platform admins are NEVER created through public signup; only via this script
on the server:

    python -m backend.create_admin founder@agentdine.pk StrongPassword123
"""
import sys

from backend.db.database import SessionLocal
from backend.db.models import User
from backend.core.security import hash_password


def create_admin(email: str, password: str) -> None:
    db = SessionLocal()
    try:
        email = email.lower().strip()
        user = db.query(User).filter(User.email == email).first()
        if user:
            user.password_hash = hash_password(password)
            user.role = "platform_admin"
            user.restaurant_id = None
            action = "updated"
        else:
            user = User(email=email, password_hash=hash_password(password),
                        role="platform_admin", restaurant_id=None)
            db.add(user)
            action = "created"
        db.commit()
        print(f"✅ Platform admin {action}: {email}")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: python -m backend.create_admin <email> <password>")
        sys.exit(1)
    if len(sys.argv[2]) < 8:
        print("Password must be at least 8 characters.")
        sys.exit(1)
    create_admin(sys.argv[1], sys.argv[2])
