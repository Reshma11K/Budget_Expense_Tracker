import os
import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("JWT_SECRET", "test-jwt-secret-for-ci-only")
os.environ.setdefault("DB_SSLMODE", "disable")

from backend.main import app  # noqa: E402
from backend.db import execute  # noqa: E402


@pytest.fixture(autouse=True)
def clean_tables():
    """Reset all tables between tests so each test runs in isolation."""
    execute("TRUNCATE TABLE users, income, expenses, budgets, recurring_rules RESTART IDENTITY CASCADE;")
    yield


@pytest.fixture()
def client():
    return TestClient(app)


@pytest.fixture()
def auth_headers(client):
    res = client.post("/register", json={"username": "testuser", "password": "TestPassword123!"})
    assert res.status_code == 200
    login_res = client.post("/login", json={"username": "testuser", "password": "TestPassword123!"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
