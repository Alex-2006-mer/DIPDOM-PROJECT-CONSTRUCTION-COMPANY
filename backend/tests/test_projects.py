def test_create_project(client, project):
    assert project["title"] == "Ремонт загородного дома"
    assert project["area_sqm"] == 150
    assert project["is_published"] is False


def test_unpublished_project_hidden(client, project):
    response = client.get("/api/projects")

    assert response.status_code == 200

    project_ids = [
        item["id"] for item in response.json()
    ]

    assert project["id"] not in project_ids


def test_publish_project(client, project, admin_headers, image_file):
    uploaded = client.post("/api/admin/upload", headers=admin_headers,
                           files={"file": ("project.jpg", image_file, "image/jpeg")})
    assert uploaded.status_code == 201
    response = client.patch(
        f"/api/admin/projects/{project['id']}",
        headers=admin_headers,
        json={
            "is_published": True,
            "image_url": uploaded.json()["image_url"]
        }
    )

    assert response.status_code == 200
    assert response.json()["is_published"] is True

    response = client.get("/api/projects")

    assert response.status_code == 200

    project_ids = [
        item["id"] for item in response.json()
    ]

    assert project["id"] in project_ids


def test_update_project(client, project, admin_headers):
    response = client.patch(
        f"/api/admin/projects/{project['id']}",
        headers=admin_headers,
        json={
            "title": "Обновлённый строительный проект",
            "area_sqm": 200
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["title"] == "Обновлённый строительный проект"
    assert data["area_sqm"] == 200


def test_delete_project(client, project, admin_headers):
    response = client.delete(
        f"/api/admin/projects/{project['id']}",
        headers=admin_headers
    )

    assert response.status_code in (200, 204)

    response = client.get(
        "/api/admin/projects",
        headers=admin_headers
    )

    assert response.status_code == 200

    project_ids = [
        item["id"] for item in response.json()
    ]

    assert project["id"] not in project_ids


def test_user_cannot_publish_project(
    client, project, user_headers
):
    response = client.patch(
        f"/api/admin/projects/{project['id']}",
        headers=user_headers,
        json={
            "is_published": True
        }
    )

    assert response.status_code == 403
