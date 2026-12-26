from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def test_filename() -> str:
    return f"pytest-api-{uuid4()}.txt"


@pytest.fixture
def file_content() -> bytes:
    return b"CloudBox FastAPI integration test"


def upload_test_file(
    client: TestClient,
    filename: str,
    content: bytes,
) -> dict:
    """Upload a test file and return its response data."""

    response = client.post(
        "/files/upload",
        files={"file": (filename, content, "text/plain")},
    )

    assert response.status_code == 200

    return response.json()


@pytest.fixture
def uploaded_file(
    client: TestClient,
    test_filename: str,
    file_content: bytes,
):
    """Upload a file and clean it up after testing."""

    data = upload_test_file(client, test_filename, file_content)

    yield data

    # Cleanup using the UUID, not the original filename
    client.delete(f"/files/{data['file_id']}")


def test_upload_file(uploaded_file: dict, file_content: bytes) -> None:
    assert uploaded_file["filename"].startswith("pytest-api-")
    assert uploaded_file["message"] == "File uploaded successfully"
    assert uploaded_file["file_id"] is not None


@pytest.fixture
def folder_id(client: TestClient):
    folder = client.post("/folders", json={"name": f"pytest-{uuid4()}"})
    assert folder.status_code == 201
    file_id = folder.json()["file_id"]
    yield file_id
    assert client.delete(f"/files/{file_id}").status_code == 200


def test_duplicate_names_survive_move_and_rename(
    client: TestClient, uploaded_file: dict, file_content: bytes, folder_id: str
) -> None:
    original = f"/files/{uploaded_file['file_id']}"
    duplicate = upload_test_file(client, uploaded_file["filename"], b"second copy")
    path = f"/files/{duplicate['file_id']}"
    try:
        assert path != original
        changes = {"parent_id": folder_id, "filename": "renamed.txt"}
        assert client.patch(path, json=changes).status_code == 200
        saved = client.get(path).json()
        assert saved["parent_id"] == folder_id
        assert saved["filename"] == "renamed.txt"
        assert saved["s3_key"] == duplicate["file_id"]
        assert client.get(f"{path}/download").content == b"second copy"
        assert client.get(f"{original}/download").content == file_content
    finally:
        client.delete(path)


def test_list_files(
    client: TestClient,
    uploaded_file: dict,
) -> None:
    response = client.get("/files")

    assert response.status_code == 200

    data = response.json()

    assert data["count"] >= 1
    assert any(file["file_id"] == uploaded_file["file_id"] for file in data["files"])


def test_get_file_metadata(
    client: TestClient,
    uploaded_file: dict,
) -> None:
    file_id = uploaded_file["file_id"]

    response = client.get(f"/files/{file_id}")

    assert response.status_code == 200

    data = response.json()

    assert data["file_id"] == file_id
    assert data["filename"] == uploaded_file["filename"]


def test_download_file(
    client: TestClient,
    uploaded_file: dict,
    file_content: bytes,
) -> None:
    file_id = uploaded_file["file_id"]

    response = client.get(f"/files/{file_id}/download")

    assert response.status_code == 200
    assert response.content == file_content

    assert response.headers["content-disposition"] == (
        f'attachment; filename="{uploaded_file["filename"]}"'
    )


def test_delete_file(
    client: TestClient,
    uploaded_file: dict,
) -> None:
    file_id = uploaded_file["file_id"]

    response = client.delete(f"/files/{file_id}")

    assert response.status_code == 200
    assert response.json()["file_id"] == file_id

    # Verify metadata no longer exists
    response = client.get(f"/files/{file_id}")

    assert response.status_code == 404


def test_get_nonexistent_file(client: TestClient) -> None:
    file_id = str(uuid4())

    response = client.get(f"/files/{file_id}")

    assert response.status_code == 404


def test_delete_nonexistent_file(client: TestClient) -> None:
    file_id = str(uuid4())

    response = client.delete(f"/files/{file_id}")

    assert response.status_code == 404
