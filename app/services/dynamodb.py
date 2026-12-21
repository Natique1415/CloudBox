import os
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError
from dotenv import load_dotenv


# Load environment variables from project root
env_path = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(env_path)


DYNAMODB_TABLE_NAME = os.getenv("DYNAMODB_TABLE_NAME")

dynamodb: Any = boto3.resource(
    "dynamodb",
    endpoint_url=os.getenv("LOCALSTACK_ENDPOINT_URL"),
    aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
    aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY"),
    region_name=os.getenv("AWS_DEFAULT_REGION"),
)

table = dynamodb.Table(DYNAMODB_TABLE_NAME)


def create_file_metadata(metadata: dict[str, Any]) -> None:
    """Store file metadata in DynamoDB."""
    table.put_item(Item=metadata)


def get_file_metadata(file_id: str) -> dict[str, Any] | None:
    """Retrieve metadata for a specific file."""
    response = table.get_item(Key={"file_id": file_id}, ConsistentRead=True)
    return response.get("Item")


def list_file_metadata() -> list[dict[str, Any]]:
    """Retrieve all file metadata."""
    response = table.scan(ConsistentRead=True)
    items = response.get("Items", [])
    while response.get("LastEvaluatedKey"):
        response = table.scan(
            ConsistentRead=True, ExclusiveStartKey=response["LastEvaluatedKey"]
        )
        items.extend(response.get("Items", []))
    return items


def update_file_metadata(file_id: str, updates: dict[str, Any]) -> None:
    """Update existing file metadata."""
    update_expression = "SET " + ", ".join(f"#{key} = :{key}" for key in updates)

    expression_attribute_names = {f"#{key}": key for key in updates}

    expression_attribute_values = {f":{key}": value for key, value in updates.items()}

    table.update_item(
        Key={"file_id": file_id},
        ConditionExpression="attribute_exists(file_id) AND attribute_not_exists(deletion_pending)",
        UpdateExpression=update_expression,
        ExpressionAttributeNames=expression_attribute_names,
        ExpressionAttributeValues=expression_attribute_values,
    )


def mark_deletion_pending(file_id: str) -> dict[str, Any] | None:
    """Mark a file before touching S3, without recreating an already deleted row."""
    try:
        response = table.update_item(
            Key={"file_id": file_id},
            ConditionExpression="attribute_exists(file_id)",
            UpdateExpression="SET deletion_pending = :pending",
            ExpressionAttributeValues={":pending": True},
            ReturnValues="ALL_NEW",
        )
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return None
        raise
    return response["Attributes"]


def delete_file_metadata(file_id: str) -> None:
    table.delete_item(Key={"file_id": file_id})
