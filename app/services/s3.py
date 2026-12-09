import os
from pathlib import Path

import boto3
from dotenv import load_dotenv

from typing import Any, BinaryIO

env_path = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(env_path)

S3_BUCKET_NAME = os.getenv("S3_BUCKET_NAME")

s3_client = boto3.client(
    "s3",
    endpoint_url=os.getenv("LOCALSTACK_ENDPOINT_URL"),
    aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
    aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
    region_name=os.getenv("AWS_DEFAULT_REGION"),
)


def upload_file(file: BinaryIO, object_name: str) -> None:
    s3_client.upload_fileobj(file, S3_BUCKET_NAME, object_name)


def list_files() -> list[dict[str, Any]]:
    paginator = s3_client.get_paginator("list_objects_v2")

    files = []

    for page in paginator.paginate(Bucket=S3_BUCKET_NAME):
        files.extend(page.get("Contents", []))

    return files


def download_file(object_name: str, destination: str) -> None:
    s3_client.download_file(S3_BUCKET_NAME, object_name, destination)


def delete_file(object_name: str):
    s3_client.delete_object(Bucket=S3_BUCKET_NAME, Key=object_name)


def get_file_metadata(object_name: str) -> dict[str, Any]:
    return s3_client.head_object(Bucket=S3_BUCKET_NAME, Key=object_name)


def generate_presigned_url(object_name: str, expiration: int = 3600) -> str:
    return s3_client.generate_presigned_url(
        "get_object",
        Params={"Bucket": S3_BUCKET_NAME, "Key": object_name},
        ExpiresIn=expiration,
    )
