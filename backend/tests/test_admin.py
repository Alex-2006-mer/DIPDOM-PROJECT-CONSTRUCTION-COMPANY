import pytest


def test_admin_access_allowed(client, admin_headers):
    response = client.get(
        "/api/admin/check",
        headers=admin_headers
    )

    assert response.status_code == 200


def test_user_admin_access_denied(client, user_headers):
    response = client.get(
        "/api/admin/check",
        headers=user_headers
    )

    assert response.status_code == 403


def test_guest_admin_access_denied(client):
    response = client.get("/api/admin/check")

    assert response.status_code in (401, 403)


def test_invalid_token(client):
    response = client.get(
        "/api/admin/check",
        headers={
            "Authorization": "Bearer invalid-token"
        }
    )

    assert response.status_code == 401


@pytest.mark.parametrize("endpoint", [
    "/api/admin/applications",
    "/api/admin/users",
    "/api/admin/projects"
])
def test_user_cannot_access_admin_data(
    client, user_headers, endpoint
):
    response = client.get(
        endpoint,
        headers=user_headers
    )

    assert response.status_code == 403


@pytest.mark.parametrize("endpoint", [
    "/api/admin/applications",
    "/api/admin/users",
    "/api/admin/projects"
])
def test_admin_can_access_data(
    client, admin_headers, endpoint
):
    response = client.get(
        endpoint,
        headers=admin_headers
    )

    assert response.status_code == 200