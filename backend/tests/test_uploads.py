from PIL import Image


def test_upload_image(
    client, admin_headers, image_file, upload_dir
):
    response = client.post(
        "/api/admin/upload",
        headers=admin_headers,
        files={
            "file": (
                "test.jpg",
                image_file,
                "image/jpeg"
            )
        }
    )

    assert response.status_code == 201

    image_url = response.json()["image_url"]

    assert image_url.startswith("/uploads/")
    assert image_url.endswith(".jpg")

    filename = image_url.split("/")[-1]
    file_path = upload_dir / filename

    assert file_path.exists()

    with Image.open(file_path) as image:
        assert image.format == "JPEG"
        assert image.size == (100, 100)


def test_upload_invalid_file(
    client, admin_headers, upload_dir
):
    response = client.post(
        "/api/admin/upload",
        headers=admin_headers,
        files={
            "file": (
                "test.txt",
                b"This is not an image",
                "text/plain"
            )
        }
    )

    assert response.status_code == 415
    assert not list(upload_dir.iterdir())


def test_upload_fake_image(
    client, admin_headers, upload_dir
):
    response = client.post(
        "/api/admin/upload",
        headers=admin_headers,
        files={
            "file": (
                "fake.jpg",
                b"This is not a real image",
                "image/jpeg"
            )
        }
    )

    assert response.status_code == 415
    assert not list(upload_dir.iterdir())


def test_upload_large_file(
    client, admin_headers, upload_dir
):
    large_file = b"x" * (5 * 1024 * 1024 + 1)

    response = client.post(
        "/api/admin/upload",
        headers=admin_headers,
        files={
            "file": (
                "large.jpg",
                large_file,
                "image/jpeg"
            )
        }
    )

    assert response.status_code == 413
    assert not list(upload_dir.iterdir())


def test_user_cannot_upload_image(
    client, user_headers, image_file, upload_dir
):
    response = client.post(
        "/api/admin/upload",
        headers=user_headers,
        files={
            "file": (
                "test.jpg",
                image_file,
                "image/jpeg"
            )
        }
    )

    assert response.status_code == 403
    assert not list(upload_dir.iterdir())


def test_guest_cannot_upload_image(
    client, image_file, upload_dir
):
    response = client.post(
        "/api/admin/upload",
        files={
            "file": (
                "test.jpg",
                image_file,
                "image/jpeg"
            )
        }
    )

    assert response.status_code in (401, 403)
    assert not list(upload_dir.iterdir())