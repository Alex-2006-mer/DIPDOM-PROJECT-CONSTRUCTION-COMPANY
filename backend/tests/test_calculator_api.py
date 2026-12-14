from decimal import Decimal


def test_guest_calculator(client, service):
    response = client.post(
        "/api/calculator",
        json={
            "service_id": service["id"],
            "quantity": 100
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert Decimal(data["subtotal"]) == Decimal("250000")
    assert data["discount_percent"] == 0
    assert Decimal(data["total"]) == Decimal("250000")


def test_authenticated_calculator(
    client, service, discounted_user_headers
):
    response = client.post(
        "/api/calculator",
        headers=discounted_user_headers,
        json={
            "service_id": service["id"],
            "quantity": 100
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert Decimal(data["subtotal"]) == Decimal("250000")
    assert data["discount_percent"] == 10
    assert Decimal(data["discount_amount"]) == Decimal("25000")
    assert Decimal(data["total"]) == Decimal("225000")


def test_calculator_after_tariff_update(
    client, service, admin_headers
):
    response = client.patch(
        f"/api/admin/services/{service['id']}",
        headers=admin_headers,
        json={
            "price_per_unit": "3000.00"
        }
    )

    assert response.status_code == 200

    response = client.post(
        "/api/calculator",
        json={
            "service_id": service["id"],
            "quantity": 100
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert Decimal(data["price_per_unit"]) == Decimal("3000")
    assert Decimal(data["total"]) == Decimal("300000")


def test_calculator_service_not_found(client):
    response = client.post(
        "/api/calculator",
        json={
            "service_id": 999999,
            "quantity": 100
        }
    )

    assert response.status_code == 404


def test_calculator_invalid_quantity(client, service):
    response = client.post(
        "/api/calculator",
        json={
            "service_id": service["id"],
            "quantity": -10
        }
    )

    assert response.status_code == 422