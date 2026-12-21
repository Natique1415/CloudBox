"""Exercise deletion failures without changing any LocalStack data."""

from unittest.mock import Mock

import pytest
from botocore.exceptions import ClientError
from fastapi.testclient import TestClient

from app import main
from app.services import dynamodb


@pytest.fixture
def storage(monkeypatch):
    table = Mock()
    delete_object = Mock()
    monkeypatch.setattr(dynamodb, "table", table)
    monkeypatch.setattr(main, "delete_file", delete_object)
    pending = {
        "file_id": "demo",
        "filename": "report.pdf",
        "s3_key": "object-key",
        "deletion_pending": True,
    }
    table.update_item.return_value = {"Attributes": pending}
    table.get_item.return_value = {"Item": pending}
    table.scan.return_value = {"Items": [pending]}
    return TestClient(main.app), table, delete_object


def test_missing_record_is_not_recreated(storage):
    client, table, delete_object = storage
    table.update_item.side_effect = ClientError(
        {"Error": {"Code": "ConditionalCheckFailedException"}}, "UpdateItem"
    )

    assert client.delete("/files/demo").status_code == 404
    assert table.update_item.call_args.kwargs["ConditionExpression"] == "attribute_exists(file_id)"
    delete_object.assert_not_called()


def test_failed_pending_write_leaves_s3_untouched(storage):
    client, table, delete_object = storage
    table.update_item.side_effect = TimeoutError()

    assert client.delete("/files/demo").status_code == 503
    delete_object.assert_not_called()
    table.delete_item.assert_not_called()


def test_s3_failure_keeps_metadata_for_retry(storage):
    client, table, delete_object = storage
    delete_object.side_effect = [TimeoutError(), None]

    assert client.delete("/files/demo").status_code == 503
    table.delete_item.assert_not_called()
    assert client.delete("/files/demo").status_code == 200
    table.delete_item.assert_called_once_with(Key={"file_id": "demo"})


def test_transient_cleanup_failure_retries_only_dynamodb(storage):
    client, table, delete_object = storage
    table.delete_item.side_effect = [TimeoutError(), {}]

    assert client.delete("/files/demo").status_code == 200
    assert table.delete_item.call_count == 2
    delete_object.assert_called_once_with("object-key")


def test_pending_cleanup_blocks_download_until_user_retries(storage):
    client, table, delete_object = storage
    table.delete_item.side_effect = [TimeoutError(), TimeoutError(), {}]

    response = client.delete("/files/demo")
    assert response.status_code == 503
    assert "Metadata cleanup" in response.json()["detail"]
    table.update_item.assert_called_once_with(
        Key={"file_id": "demo"},
        ConditionExpression="attribute_exists(file_id)",
        UpdateExpression="SET deletion_pending = :pending",
        ExpressionAttributeValues={":pending": True},
        ReturnValues="ALL_NEW",
    )
    delete_object.assert_called_once_with("object-key")
    assert client.get("/files").json()["files"][0]["deletion_pending"] is True
    assert client.get("/files/demo/download").status_code == 409

    assert client.delete("/files/demo").status_code == 200
    assert table.delete_item.call_count == 3
