"""Exercise folder and metadata endpoints without a live LocalStack instance."""

from io import BytesIO
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from app import main
from app.services import dynamodb


@pytest.fixture
def client(monkeypatch):
    rows = {}
    table = Mock()
    table.get_item.side_effect = lambda Key, **_: {"Item": rows.get(Key["file_id"])}
    table.scan.side_effect = lambda **_: {"Items": list(rows.values())}
    table.put_item.side_effect = lambda Item: rows.update({Item["file_id"]: Item})
    table.delete_item.side_effect = lambda Key: rows.pop(Key["file_id"])

    def update(Key, ExpressionAttributeValues, **_):
        row = rows[Key["file_id"]]
        row.update({key[1:]: value for key, value in ExpressionAttributeValues.items()})

    table.update_item.side_effect = update
    monkeypatch.setattr(dynamodb, "table", table)
    monkeypatch.setattr(main, "upload_file", Mock())
    monkeypatch.setattr(main, "delete_file", Mock())
    monkeypatch.setattr(main, "s3_client", Mock())
    return TestClient(main.app)


def folder(client, name, parent_id=None):
    response = client.post("/folders", json={"name": name, "parent_id": parent_id})
    assert response.status_code == 201
    assert response.json()["is_folder"] is True
    return response.json()["file_id"]


def test_nested_upload_rename_move_and_download(client):
    root = folder(client, "Class")
    child = folder(client, "Notes", root)
    response = client.post(
        "/files/upload", data={"parent_id": child}, files={"file": ("a.txt", b"hello")}
    )
    file_id = response.json()["file_id"]
    path = f"/files/{file_id}"
    assert client.get(path).json()["parent_id"] == child
    assert client.delete(f"/files/{child}").status_code == 409
    renamed = client.patch(path, json={"filename": "New name.txt"}).json()
    assert renamed["s3_key"] == file_id
    assert renamed["parent_id"] == child
    assert client.patch(path, json={"parent_id": None}).json()["parent_id"] is None
    assert client.get(path).json()["filename"] == "New name.txt"
    main.s3_client.get_object.return_value = {"Body": BytesIO(b"hello")}
    download = client.get(path + "/download")
    assert download.content == b"hello"
    assert download.headers["content-disposition"] == 'attachment; filename="New name.txt"'
    main.s3_client.get_object.assert_called_once_with(Bucket=main.S3_BUCKET_NAME, Key=file_id)
    assert client.delete(f"/files/{child}").status_code == 200
    assert client.delete(f"/files/{root}").status_code == 200
    main.upload_file.assert_called_once()
    main.delete_file.assert_not_called()


def test_folder_guards(client):
    root = folder(client, "Class")
    child = folder(client, "Notes", root)
    path = f"/files/{root}"
    assert client.post("/folders", json={"name": " class "}).status_code == 409
    assert client.patch(path, json={"parent_id": root}).status_code == 409
    assert client.patch(path, json={"parent_id": child}).status_code == 409
    assert client.patch(path, json={"filename": "Course"}).status_code == 200
    assert client.get(f"/files/{child}").json()["parent_id"] == root
    assert client.get(path + "/download").status_code == 400
    assert client.delete(path).status_code == 409
    assert client.get("/files").json()["count"] == 2
    main.delete_file.assert_not_called()


def test_upload_rolls_back_if_destination_disappears_during_transfer(client):
    destination = folder(client, "Temporary")
    main.upload_file.side_effect = lambda *_: dynamodb.delete_file_metadata(destination)
    response = client.post(
        "/files/upload", data={"parent_id": destination}, files={"file": ("a.txt", b"hello")}
    )
    assert response.status_code == 404
    main.delete_file.assert_called_once_with(main.upload_file.call_args.args[1])
    assert client.get("/files").json()["count"] == 0


def test_pending_file_cannot_be_renamed_or_moved(client):
    dynamodb.create_file_metadata({"file_id": "pending", "deletion_pending": True})
    for changes in ({"filename": "new.txt"}, {"parent_id": None}):
        assert client.patch("/files/pending", json=changes).status_code == 409
    dynamodb.table.update_item.assert_not_called()


def test_invalid_parents_and_names(client):
    files = {"file": ("a.txt", b"hello")}
    response = client.post("/files/upload", files=files)
    file_id = response.json()["file_id"]
    for bad_parent in ("missing", file_id):
        data = {"parent_id": bad_parent}
        assert client.post("/files/upload", data=data, files=files).status_code == 404
        assert client.patch(f"/files/{file_id}", json=data).status_code == 404
    for name in ("", "  ", ".", "..", "a/b", "a\\b", "a\nb", "a" * 256):
        assert client.patch(f"/files/{file_id}", json={"filename": name}).status_code == 400
    main.upload_file.assert_called_once()


def test_listing_includes_later_pages_when_checking_for_children(client):
    root = folder(client, "Course")
    key = {"file_id": root}
    dynamodb.table.scan.side_effect = [
        {"Items": [], "LastEvaluatedKey": key},
        {"Items": [{"file_id": "second-page", "parent_id": root}]},
    ]
    assert client.delete(f"/files/{root}").status_code == 409
    dynamodb.table.delete_item.assert_not_called()
