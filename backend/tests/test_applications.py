from decimal import Decimal

from app.models import Application


def test_guest_application(client, service, db):
    response = client.post(
        "/api/applications",
        json={
            "client_name": "Test Client",
            "phone": "+37369123456",
            "email": "guest@example.com",
            "description": "Необходимо уложить плитку",
            "service_id": service["id"],
            "quantity": 100
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert Decimal(str(data["estimated_cost"])) == Decimal("250000")
    assert data["user_id"] is None

    application = db.get(Application, data["id"])

    assert application is not None
    assert Decimal(str(application.estimated_cost)) == Decimal("250000")
    assert application.user_id is None


def test_discounted_application(
    client, service, discounted_user_headers, db
):
    response = client.get(
        "/api/auth/me",
        headers=discounted_user_headers
    )

    assert response.status_code == 200

    user_id = response.json()["id"]

    response = client.post(
        "/api/applications",
        headers=discounted_user_headers,
        json={
            "client_name": "Test Client",
            "phone": "+37369123456",
            "email": "client@example.com",
            "description": "Необходимо уложить плитку",
            "service_id": service["id"],
            "quantity": 100
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert Decimal(str(data["estimated_cost"])) == Decimal("225000")
    assert data["user_id"] == user_id

    application = db.get(Application, data["id"])

    assert application is not None
    assert Decimal(str(application.estimated_cost)) == Decimal("225000")
    assert application.user_id == user_id


def test_application_without_calculation(client, db):
    response = client.post(
        "/api/applications",
        json={
            "client_name": "Test Client",
            "phone": "+37369123456",
            "email": "guest@example.com",
            "description": "Необходима консультация"
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["estimated_cost"] is None

    application = db.get(Application, data["id"])

    assert application is not None
    assert application.estimated_cost is None


def test_application_invalid_service(client):
    response = client.post(
        "/api/applications",
        json={
            "client_name": "Test Client",
            "phone": "+37369123456",
            "description": "Необходимо уложить плитку",
            "service_id": 999999,
            "quantity": 100
        }
    )

    assert response.status_code == 404


def test_application_missing_quantity(client, service):
    response = client.post(
        "/api/applications",
        json={
            "client_name": "Test Client",
            "phone": "+37369123456",
            "description": "Необходимо уложить плитку",
            "service_id": service["id"]
        }
    )

    assert response.status_code == 422