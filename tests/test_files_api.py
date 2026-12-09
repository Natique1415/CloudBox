from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.s3 import delete_file


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def test_filename():
    """Generate a unique filename and clean it up after testing."""
    filename = f"pytest-api-{uuid4()}.txt"

    yield filename

    # Cleanup test object from S3
    delete_file(filename)


@pytest.fixture
def file_content() -> bytes:
    return b"CloudBox FastAPI integration test"


def upload_test_file(client: TestClient, filename: str, content: bytes) -> dict:
    """Helper function to upload a test file through the API."""
    response = client.post(
        "/files/upload", files={"file": (filename, content, "text/plain")}
    )

    assert response.status_code == 200

    return response.json()


def test_upload_file(
    client: TestClient, test_filename: str, file_content: bytes
) -> None:
    response = client.post(
        "/files/upload", files={"file": (test_filename, file_content, "text/plain")}
    )

    assert response.status_code == 200

    data = response.json()

    assert data["filename"] == test_filename
    assert data["message"] == "File uploaded successfully"


def test_list_files(
    client: TestClient, test_filename: str, file_content: bytes
) -> None:
    upload_test_file(client, test_filename, file_content)

    response = client.get("/files")

    assert response.status_code == 200

    data = response.json()

    assert data["count"] >= 1
    assert any(file["filename"] == test_filename for file in data["files"])


def test_get_file_metadata(
    client: TestClient, test_filename: str, file_content: bytes
) -> None:
    upload_test_file(client, test_filename, file_content)

    response = client.get(f"/files/{test_filename}")

    assert response.status_code == 200

    data = response.json()

    assert data["filename"] == test_filename
    assert data["size"] == len(file_content)
    assert "last_modified" in data
    assert "etag" in data


def test_download_file(
    client: TestClient, test_filename: str, file_content: bytes
) -> None:
    upload_test_file(client, test_filename, file_content)

    response = client.get(f"/files/{test_filename}/download")

    assert response.status_code == 200
    assert response.content == file_content

    assert (
        response.headers["content-disposition"]
        == f'attachment; filename="{test_filename}"'
    )


def test_delete_file(
    client: TestClient, test_filename: str, file_content: bytes
) -> None:
    upload_test_file(client, test_filename, file_content)

    response = client.delete(f"/files/{test_filename}")

    assert response.status_code == 200
    assert response.json()["filename"] == test_filename

    # Verify that the file no longer exists
    response = client.get(f"/files/{test_filename}")

    assert response.status_code == 404


def test_get_nonexistent_file(client: TestClient, test_filename: str) -> None:
    response = client.get(f"/files/{test_filename}")

    assert response.status_code == 404


def test_delete_nonexistent_file(client: TestClient, test_filename: str) -> None:
    response = client.delete(f"/files/{test_filename}")

    assert response.status_code == 404
