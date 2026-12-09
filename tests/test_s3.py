from io import BytesIO
from pathlib import Path
from uuid import uuid4

import pytest

from app.services.s3 import (
    upload_file,
    list_files,
    download_file,
    delete_file,
    get_file_metadata,
    generate_presigned_url,
)


@pytest.fixture
def test_object():
    """Create a unique test object name and clean it up afterwards."""
    object_name = f"pytest-tests/{uuid4()}.txt"

    yield object_name

    # Cleanup, even if a test fails
    delete_file(object_name)


@pytest.fixture
def file_content() -> bytes:
    return b"CloudBox pytest S3 integration test"


def test_upload_file(test_object: str, file_content: bytes) -> None:
    upload_file(BytesIO(file_content), test_object)

    files = list_files()

    assert any(file["Key"] == test_object for file in files)


def test_list_files(test_object: str, file_content: bytes) -> None:
    upload_file(BytesIO(file_content), test_object)

    files = list_files()

    assert isinstance(files, list)
    assert any(file["Key"] == test_object for file in files)


def test_download_file(
    test_object: str,
    file_content: bytes,
    tmp_path: Path,
) -> None:
    upload_file(BytesIO(file_content), test_object)

    destination = tmp_path / "downloaded.txt"

    download_file(test_object, str(destination))

    assert destination.exists()
    assert destination.read_bytes() == file_content


def test_get_file_metadata(
    test_object: str,
    file_content: bytes,
) -> None:
    upload_file(BytesIO(file_content), test_object)

    metadata = get_file_metadata(test_object)

    assert metadata["ContentLength"] == len(file_content)
    assert "LastModified" in metadata
    assert "ContentType" in metadata


def test_generate_presigned_url(
    test_object: str,
    file_content: bytes,
) -> None:
    upload_file(BytesIO(file_content), test_object)

    url = generate_presigned_url(test_object)

    assert isinstance(url, str)
    assert url.startswith("http")
    assert test_object in url


def test_delete_file(test_object: str, file_content: bytes) -> None:
    upload_file(BytesIO(file_content), test_object)

    delete_file(test_object)

    files = list_files()

    assert not any(file["Key"] == test_object for file in files)
