import pytest

from sqlalchemy import select, func
from app.models import Application


@pytest.mark.parametrize("phone", [
    "abc123456789",
    "123",
    "+37369123456abc",
    "1234567890123456"
])
def test_invalid_phone(client, db, phone):
    response = client.post(
        "/api/applications",
        json={
            "client_name": "Test Client",
            "phone": phone,
            "description": "Необходима консультация"
        }
    )

    assert response.status_code == 422

    count = db.scalar(
        select(func.count()).select_from(Application)
    )

    assert count == 0


def test_invalid_application_status(
    client, admin_headers
):
    response = client.post(
        "/api/applications",
        json={
            "client_name": "Test Client",
            "phone": "+37369123456",
            "description": "Необходима консультация"
        }
    )

    assert response.status_code == 200

    application_id = response.json()["id"]

    response = client.patch(
        f"/api/admin/applications/{application_id}",
        headers=admin_headers,
        json={
            "status": "Invalid status"
        }
    )

    assert response.status_code == 422


@pytest.mark.parametrize("discount", [-10, 101])
def test_invalid_discount(
    client, admin_headers, user_headers, discount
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
            "discount_percent": discount
        }
    )

    assert response.status_code == 422


def test_invalid_service_price(
    client, service, admin_headers
):
    response = client.patch(
        f"/api/admin/services/{service['id']}",
        headers=admin_headers,
        json={
            "price_per_unit": -100
        }
    )

    assert response.status_code == 422


def test_invalid_project_area(
    client, project, admin_headers
):
    response = client.patch(
        f"/api/admin/projects/{project['id']}",
        headers=admin_headers,
        json={
            "area_sqm": -150
        }
    )

    assert response.status_code == 422