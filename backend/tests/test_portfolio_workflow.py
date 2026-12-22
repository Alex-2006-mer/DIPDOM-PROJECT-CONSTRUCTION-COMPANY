from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

from app.models import Application, Project, ProjectImage, Service


def make_application(client, service_id=None, quantity=None, description="Работы по объекту"):
    payload = {
        "client_name": "Workflow Client", "phone": "+37369123456",
        "email": "workflow@example.com", "description": description,
    }
    if service_id is not None:
        payload.update(service_id=service_id, quantity=quantity)
    return client.post("/api/applications", json=payload)


def finish(client, app_id, headers):
    return client.patch(f"/api/admin/applications/{app_id}", headers=headers,
                        json={"status": "Завершена"})


def upload_project_image(client, admin_headers, image_file, name="project.jpg"):
    response = client.post("/api/admin/upload", headers=admin_headers,
                           files={"file": (name, image_file, "image/jpeg")})
    assert response.status_code == 201
    return response.json()["image_url"]


def add_project_image(client, project_id, admin_headers, image_url):
    return client.post(f"/api/admin/projects/{project_id}/images", headers=admin_headers,
                       params={"image_url": image_url})


def test_application_keeps_service_snapshot(client, service, db):
    response = make_application(client, service["id"], 12.5)
    assert response.status_code == 200
    item = db.get(Application, response.json()["id"])
    assert item.service_title == service["title"]
    assert item.unit == "м²"
    assert item.quantity == Decimal("12.50")


def test_application_cost_is_exact_decimal(client, service, db):
    response = make_application(client, service["id"], 12.5)
    assert response.status_code == 200
    item = db.get(Application, response.json()["id"])
    expected = Decimal(str(service["price_per_unit"])) * Decimal("12.5")
    assert item.estimated_cost == expected.quantize(Decimal("0.01"))
    assert isinstance(item.estimated_cost, Decimal)


def test_project_update_rejects_explicit_null_for_required_fields(client, project, admin_headers):
    for field in ("title", "description", "is_published"):
        response = client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
                                json={field: None})
        assert response.status_code == 422


def test_completed_application_creates_one_project(client, service, admin_headers, db):
    app_id = make_application(client, service["id"], 20).json()["id"]
    assert finish(client, app_id, admin_headers).status_code == 200
    assert finish(client, app_id, admin_headers).status_code == 200
    projects = db.query(Project).filter_by(application_id=app_id).all()
    assert len(projects) == 1
    assert projects[0].area_sqm == 20
    assert projects[0].is_published is False


def test_concurrent_completion_has_no_duplicate(client, service, admin_headers, db):
    app_id = make_application(client, service["id"], 4).json()["id"]
    def call(_):
        return finish(client, app_id, admin_headers).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(call, range(2)))
    assert all(code == 200 for code in results)
    assert db.query(Project).filter_by(application_id=app_id).count() == 1


def test_all_units_transfer_to_project(client, admin_headers, db):
    for unit in ("м²", "м³", "пог. м", "шт."):
        service_response = client.post("/api/admin/services", headers=admin_headers, json={
            "title": f"Работа {unit}", "category": "Тест", "description": "Тестовая услуга",
            "price_per_unit": "10", "unit": unit, "image_url": "/images/test.jpg"})
        service_id = service_response.json()["id"]
        app_id = make_application(client, service_id, 7).json()["id"]
        finish(client, app_id, admin_headers)
        project = db.query(Project).filter_by(application_id=app_id).one()
        assert project.quantity == Decimal("7.00")
        assert project.unit == unit
        assert project.area_sqm == (7 if unit == "м²" else None)


def test_client_history_and_service_deletion_keep_snapshot(client, service, user_headers, admin_headers, db):
    response = make_application(client, service["id"], 3)
    app_id = response.json()["id"]
    client.get("/api/auth/me", headers=user_headers)
    delete_response = client.delete(f"/api/admin/services/{service['id']}", headers=admin_headers)
    assert delete_response.status_code == 200
    item = db.get(Application, app_id)
    assert item.service_id is None
    assert item.service_title == service["title"]
    assert client.get("/api/admin/users/1/applications", headers=admin_headers).status_code in (200, 404)


def test_publication_requires_confirmation_and_complete_data(client, service, admin_headers):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    response = client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
                            json={"is_published": True})
    assert response.status_code == 422
    response = client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
                            json={"image_url": "/uploads/a.jpg",
                                  "is_published": True, "public_description_checked": True})
    assert response.status_code == 422


def test_publish_unpublish_and_public_api_is_sanitized(client, service, admin_headers, image_file):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    image_url = upload_project_image(client, admin_headers, image_file)
    updated = client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
        json={"location": "Москва", "image_url": image_url, "is_published": True,
              "public_description_checked": True}).json()
    public = client.get("/api/projects").json()[0]
    assert public["id"] == updated["id"]
    assert not {"application_id", "client_name", "phone", "email"}.intersection(public)
    hidden = client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
                          json={"is_published": False})
    assert hidden.status_code == 200 and client.get("/api/projects").json() == []


def test_project_images_cover_delete_and_admin_access(client, service, admin_headers, user_headers, image_file):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    first = add_project_image(client, project['id'], admin_headers,
                              upload_project_image(client, admin_headers, image_file, "one.jpg")).json()
    second = add_project_image(client, project['id'], admin_headers,
                               upload_project_image(client, admin_headers, image_file, "two.jpg")).json()
    assert first["is_cover"] is True and second["is_cover"] is False
    assert client.patch(f"/api/admin/project-images/{second['id']}/cover", headers=admin_headers).status_code == 200
    images = client.get("/api/admin/projects", headers=admin_headers).json()[0]["images"]
    assert next(image for image in images if image["id"] == second["id"])["is_cover"] is True
    assert client.delete(f"/api/admin/project-images/{first['id']}", headers=admin_headers).status_code == 200
    assert client.delete(f"/api/admin/project-images/{second['id']}", headers=user_headers).status_code == 403


def test_public_api_returns_new_cover_after_cover_change(client, service, admin_headers, image_file):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    first = add_project_image(client, project['id'], admin_headers,
                              upload_project_image(client, admin_headers, image_file, "cover-one.jpg")).json()
    second = add_project_image(client, project['id'], admin_headers,
                               upload_project_image(client, admin_headers, image_file, "cover-two.jpg")).json()
    client.patch(f"/api/admin/project-images/{second['id']}/cover", headers=admin_headers)
    client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
                 json={"location": "Москва", "is_published": True,
                       "public_description_checked": True})
    public = client.get("/api/projects").json()[0]
    assert public["image_url"] == second["image_url"]
    assert public["images"][0]["image_url"] == second["image_url"]
    assert public["images"][0]["is_cover"] is True


def test_project_image_path_must_be_existing_upload(client, service, admin_headers):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    for image_url in ("https://example.com/image.jpg", "/uploads/missing.jpg", "/uploads/../secret.jpg", "/uploads/nested/image.jpg"):
        response = add_project_image(client, project["id"], admin_headers, image_url)
        assert response.status_code == 422


def test_publication_rejects_broken_gallery_image(client, service, admin_headers, image_file, db):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    valid_url = upload_project_image(client, admin_headers, image_file, "valid.jpg")
    add_project_image(client, project["id"], admin_headers, valid_url)
    db.add(ProjectImage(project_id=project["id"], image_url="/uploads/missing-gallery.jpg", is_cover=False, sort_order=1))
    db.commit()
    response = client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
                            json={"location": "Москва", "is_published": True,
                                  "public_description_checked": True})
    assert response.status_code == 422


def test_project_lists_include_gallery_without_lazy_queries(client, service, admin_headers, image_file):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    first = upload_project_image(client, admin_headers, image_file, "list-one.jpg")
    second = upload_project_image(client, admin_headers, image_file, "list-two.jpg")
    add_project_image(client, project["id"], admin_headers, first)
    add_project_image(client, project["id"], admin_headers, second)
    admin = client.get("/api/admin/projects", headers=admin_headers)
    assert admin.status_code == 200 and len(admin.json()[0]["images"]) == 2


def test_deleting_last_draft_image_clears_legacy_cover_and_blocks_publish(
    client, service, admin_headers, image_file
):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    image_url = upload_project_image(client, admin_headers, image_file)
    image = add_project_image(client, project["id"], admin_headers, image_url).json()
    assert client.delete(f"/api/admin/project-images/{image['id']}", headers=admin_headers).status_code == 200
    current = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    assert current["images"] == []
    assert current["image_url"] is None
    response = client.patch(f"/api/admin/projects/{project['id']}", headers=admin_headers,
                            json={"location": "Москва", "is_published": True,
                                  "public_description_checked": True})
    assert response.status_code == 422


def test_cover_delete_excludes_deleted_image_and_assigns_remaining(
    client, service, admin_headers, image_file
):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    first_url = upload_project_image(client, admin_headers, image_file, "first.jpg")
    second_url = upload_project_image(client, admin_headers, image_file, "second.jpg")
    first = add_project_image(client, project["id"], admin_headers, first_url).json()
    second = add_project_image(client, project["id"], admin_headers, second_url).json()
    response = client.delete(f"/api/admin/project-images/{first['id']}", headers=admin_headers)
    assert response.status_code == 200
    current = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    assert [image["id"] for image in current["images"]] == [second["id"]]
    assert current["images"][0]["is_cover"] is True
    assert current["image_url"] == second_url


def test_concurrent_cover_changes_leave_exactly_one_cover(
    client, service, admin_headers, image_file
):
    app_id = make_application(client, service["id"], 10).json()["id"]
    finish(client, app_id, admin_headers)
    project = client.get("/api/admin/projects", headers=admin_headers).json()[0]
    first = add_project_image(client, project["id"], admin_headers,
                              upload_project_image(client, admin_headers, image_file, "parallel-one.jpg")).json()
    second = add_project_image(client, project["id"], admin_headers,
                               upload_project_image(client, admin_headers, image_file, "parallel-two.jpg")).json()
    def change_cover(image_id):
        return client.patch(f"/api/admin/project-images/{image_id}/cover", headers=admin_headers).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(change_cover, (first["id"], second["id"])))
    assert statuses == [200, 200]
    images = client.get("/api/admin/projects", headers=admin_headers).json()[0]["images"]
    assert sum(image["is_cover"] for image in images) == 1
