"""Folder records and file organization share the existing DynamoDB table."""

from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4

from botocore.exceptions import ClientError
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.dynamodb import (
    create_file_metadata,
    get_file_metadata,
    list_file_metadata,
    update_file_metadata,
)

router = APIRouter()
# Serialize parent checks and writes in the single-process demo API.
folder_lock = Lock()


class NewFolder(BaseModel):
    name: str
    parent_id: str | None = None


class ItemChanges(BaseModel):
    filename: str | None = None
    parent_id: str | None = None


def clean_name(name: str | None) -> str:
    name = (name or "").strip()
    if not name or name in {".", ".."} or len(name) > 255:
        raise HTTPException(400, "Enter a valid name of up to 255 characters.")
    if any(char in '/\\"' or not char.isprintable() for char in name):
        raise HTTPException(400, "Names cannot contain slashes, quotes or control characters.")
    return name


def check_parent(parent_id: str | None, moving_folder: str | None = None):
    seen = set()
    while parent_id is not None:
        if parent_id == moving_folder or parent_id in seen:
            raise HTTPException(409, "A folder cannot be moved inside itself.")
        folder = get_file_metadata(parent_id) if parent_id else None
        if not folder or not folder.get("is_folder"):
            raise HTTPException(404, "Destination folder not found.")
        if not moving_folder:
            return
        seen.add(parent_id)
        parent_id = folder.get("parent_id")


def check_folder_name(name: str, parent_id: str | None, current_id: str | None = None):
    for item in list_file_metadata():
        if (
            item.get("is_folder") and item["file_id"] != current_id
            and item.get("parent_id") == parent_id
            and item["filename"].casefold() == name.casefold()
        ):
            raise HTTPException(409, "A folder with this name already exists here.")


@router.post("/folders", status_code=201)
def create_folder(body: NewFolder):
    name = clean_name(body.name)
    with folder_lock:
        check_parent(body.parent_id)
        check_folder_name(name, body.parent_id)
        folder = {
            "file_id": str(uuid4()),
            "filename": name,
            "is_folder": True,
            "parent_id": body.parent_id,
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
            "owner_id": "local-user",
        }
        create_file_metadata(folder)
        return folder


@router.patch("/files/{file_id}")
def edit_item(file_id: str, body: ItemChanges):
    # An explicit null moves the item to the root. Omitted fields stay unchanged.
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(400, "Provide a new name or destination.")
    if "filename" in changes:
        changes["filename"] = clean_name(body.filename)

    with folder_lock:
        item = get_file_metadata(file_id)
        if not item:
            raise HTTPException(404, "Item not found.")
        if item.get("deletion_pending"):
            raise HTTPException(409, "File deletion is pending.")
        updated = {**item, **changes}
        if "parent_id" in changes:
            check_parent(body.parent_id, file_id if item.get("is_folder") else None)
        if item.get("is_folder"):
            check_folder_name(updated["filename"], updated.get("parent_id"), file_id)
        try:
            update_file_metadata(file_id, changes)
        except ClientError as error:
            if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
                raise HTTPException(409, "Item no longer available.") from error
            raise
        return updated
