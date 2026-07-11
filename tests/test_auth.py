import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.db.database import SessionLocal, Base, engine
from backend.core.security import hash_password, verify_password

client = TestClient(app)


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    yield session
    session.close()


def test_password_hashing_roundtrip():
    h = hash_password("secret123")
    assert h != "secret123"
    assert verify_password("secret123", h) is True
    assert verify_password("wrong", h) is False


def test_signup_creates_tenant_and_returns_token(db):
    res = client.post("/auth/signup", json={
        "email": "a@x.com", "password": "secret123", "restaurant_name": "Alpha Diner",
    })
    assert res.status_code == 201
    data = res.json()
    assert data["restaurant_name"] == "Alpha Diner"
    assert data["access_token"]
    assert data["restaurant_id"] >= 1


def test_signup_duplicate_email_conflicts(db):
    body = {"email": "dup@x.com", "password": "secret123", "restaurant_name": "Dup"}
    assert client.post("/auth/signup", json=body).status_code == 201
    assert client.post("/auth/signup", json=body).status_code == 409


def test_login_and_me(db):
    client.post("/auth/signup", json={
        "email": "b@x.com", "password": "secret123", "restaurant_name": "Beta Cafe",
    })
    login = client.post("/auth/login", json={"email": "b@x.com", "password": "secret123"})
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["restaurant"]["name"] == "Beta Cafe"
    assert me.json()["user"]["email"] == "b@x.com"


def test_login_wrong_password(db):
    client.post("/auth/signup", json={
        "email": "c@x.com", "password": "secret123", "restaurant_name": "Gamma",
    })
    res = client.post("/auth/login", json={"email": "c@x.com", "password": "nope"})
    assert res.status_code == 401


def test_me_requires_auth(db):
    assert client.get("/auth/me").status_code == 403
    assert client.get("/auth/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_two_signups_get_distinct_restaurants(db):
    r1 = client.post("/auth/signup", json={"email": "one@x.com", "password": "secret123", "restaurant_name": "Same Name"}).json()
    r2 = client.post("/auth/signup", json={"email": "two@x.com", "password": "secret123", "restaurant_name": "Same Name"}).json()
    assert r1["restaurant_id"] != r2["restaurant_id"]  # distinct tenants even with same name
