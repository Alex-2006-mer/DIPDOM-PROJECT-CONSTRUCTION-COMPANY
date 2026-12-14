import os

import pytest

from io import BytesIO
from PIL import Image
from sqlalchemy import text
from sqlalchemy.engine import make_url
from fastapi.testclient import TestClient


test_url = os.environ.get("TEST_DATABASE_URL")

if not test_url:
    raise RuntimeError("TEST_DATABASE_URL is not configured")

if make_url(test_url).database != "stroyprofi_integration_test":
    raise RuntimeError("Unsafe database for testing")

os.environ["DATABASE_URL"] = test_url

from app.main import app
from app.database import SessionLocal
from app.rate_limit import limiter
from app.models import User
from app.security import hash_password



@pytest.fixture
def db():
    session = SessionLocal()

    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db):
    database_name = db.scalar(
        text("SELECT current_database()")
    )

    if database_name != "stroyprofi_integration_test":
        raise RuntimeError("Unsafe database for testing")

    limiter.reset()

    db.execute(text(
        "TRUNCATE TABLE applications, users, services, projects "
        "RESTART IDENTITY CASCADE"
    ))

    db.commit()

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def user_headers(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Test Client",
            "email": "client@example.com",
            "password": "TestPassword123"
        }
    )

    assert response.status_code == 201

    response = client.post(
        "/api/auth/login",
        json={
            "email": "client@example.com",
            "password": "TestPassword123"
        }
    )

    assert response.status_code == 200

    token = response.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(client, db):
    admin = User(
        name="Test Admin",
        email="admin@example.com",
        password_hash=hash_password("AdminPassword123"),
        role="admin",
        is_active=True
    )

    db.add(admin)
    db.commit()

    response = client.post(
        "/api/auth/login",
        json={
            "email": "admin@example.com",
            "password": "AdminPassword123"
        }
    )

    assert response.status_code == 200

    token = response.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def service(client, admin_headers):
    response = client.post(
        "/api/admin/services",
        headers=admin_headers,
        json={
            "title": "Укладка плитки",
            "category": "Внутренняя отделка",
            "description": "Укладка керамической плитки",
            "price_per_unit": "2500.00",
            "unit": "м²",
            "image_url": "/images/default-service.jpg"
        }
    )

    assert response.status_code == 200

    return response.json()


@pytest.fixture
def discounted_user_headers(
    client, user_headers, admin_headers
):
    response = client.get(
        "/api/auth/me",
        headers=user_headers
    )

    assert response.status_code == 200

    user_id = response.json()["id"]

    response = client.patch(
        f"/api/admin/users/{user_id}/discount",
        headers=admin_headers,
        json={
            "discount_percent": 10
        }
    )

    assert response.status_code == 200
    assert response.json()["discount_percent"] == 10

    return user_headers


@pytest.fixture
def project(client, admin_headers):
    response = client.post(
        "/api/admin/projects",
        headers=admin_headers,
        json={
            "title": "Ремонт загородного дома",
            "location": "Московская область",
            "area_sqm": 150,
            "description": "Комплексная внутренняя отделка дома",
            "image_url": "/images/test-project.jpg"
        }
    )

    assert response.status_code == 200

    return response.json()


@pytest.fixture
def image_file():
    buffer = BytesIO()

    image = Image.new(
        "RGB",
        (100, 100),
        color="blue"
    )

    image.save(buffer, format="JPEG")
    buffer.seek(0)

    return buffer.getvalue()


@pytest.fixture
def upload_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(
        "app.uploads.UPLOAD_DIR",
        tmp_path
    )

    return tmp_path