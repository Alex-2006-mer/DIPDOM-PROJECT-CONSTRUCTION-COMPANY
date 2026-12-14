def test_register_rate_limit(client):
    for i in range(5):
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": f"user{i}@example.com",
                "password": "TestPassword123"
            }
        )

        assert response.status_code == 201

    response = client.post(
        "/api/auth/register",
        json={
            "name": "Test User",
            "email": "extra@example.com",
            "password": "TestPassword123"
        }
    )

    assert response.status_code == 429


def test_login_rate_limit(client):
    payload = {
        "email": "unknown@example.com",
        "password": "WrongPassword123"
    }

    for _ in range(10):
        response = client.post(
            "/api/auth/login",
            json=payload
        )

        assert response.status_code == 401

    response = client.post(
        "/api/auth/login",
        json=payload
    )

    assert response.status_code == 429


def test_application_rate_limit(client):
    payload = {
        "client_name": "Test Client",
        "phone": "+37369123456",
        "description": "Необходима консультация"
    }

    for _ in range(5):
        response = client.post(
            "/api/applications",
            json=payload
        )

        assert response.status_code == 200

    response = client.post(
        "/api/applications",
        json=payload
    )

    assert response.status_code == 429