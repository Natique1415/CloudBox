from uuid import uuid4

import pytest

from app.services.dynamodb import (
    create_file_metadata,
    get_file_metadata,
    list_file_metadata,
    update_file_metadata,
    delete_file_metadata,
)


@pytest.fixture
def sample_metadata():
    """Create a unique test record and clean it up afterward."""

    file_id = str(uuid4())

    metadata = {
        "file_id": file_id,
        "filename": "sample.txt",
        "s3_key": file_id,
        "size": 1024,
        "content_type": "text/plain",
        "uploaded_at": "2026-12-09T18:00:00Z",
        "owner_id": "test-user-001",
    }

    create_file_metadata(metadata)

    yield metadata

    # Cleanup, even if a test fails
    delete_file_metadata(file_id)


def test_create_file_metadata():
    file_id = str(uuid4())

    metadata = {
        "file_id": file_id,
        "filename": "sample.txt",
        "s3_key": file_id,
        "size": 1024,
        "content_type": "text/plain",
        "uploaded_at": "2026-12-09T18:00:00Z",
        "owner_id": "test-user-001",
    }

    try:
        create_file_metadata(metadata)

        result = get_file_metadata(file_id)

        assert result is not None
        assert result["filename"] == "sample.txt"
        assert result["size"] == 1024

    finally:
        delete_file_metadata(file_id)


def test_get_file_metadata(sample_metadata):
    result = get_file_metadata(sample_metadata["file_id"])

    assert result is not None
    assert result["file_id"] == sample_metadata["file_id"]
    assert result["filename"] == "sample.txt"


def test_list_file_metadata(sample_metadata):
    files = list_file_metadata()

    file_ids = [file["file_id"] for file in files]

    assert sample_metadata["file_id"] in file_ids


def test_update_file_metadata(sample_metadata):
    file_id = sample_metadata["file_id"]

    update_file_metadata(file_id, {"size": 2048})

    result = get_file_metadata(file_id)

    assert result is not None
    assert result["size"] == 2048


def test_delete_file_metadata(sample_metadata):
    file_id = sample_metadata["file_id"]

    delete_file_metadata(file_id)

    result = get_file_metadata(file_id)

    assert result is None
