from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from urllib.parse import quote

from app.management import check_parent, folder_lock, router

from app.services.s3 import (
    upload_file,
    delete_file,
    s3_client,
    S3_BUCKET_NAME,
)
from app.services.dynamodb import (
    create_file_metadata,
    list_file_metadata,
    get_file_metadata,
    mark_deletion_pending,
    delete_file_metadata,
)

from botocore.exceptions import ClientError

from datetime import datetime, timezone

from uuid import uuid4


app = FastAPI(
    title="CloudBox API", description="A cloud storage application", version="1.0.0"
)
app.include_router(router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "Welcome to CloudBox API"}


@app.post("/files/upload")
def upload_endpoint(file: UploadFile = File(...), parent_id: str | None = Form(None)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

    check_parent(parent_id)
    # Generate a unique ID for the file
    file_id = str(uuid4())

    # Use UUID as the S3 object key
    s3_key = file_id
    file_size = file.file.seek(0, 2)
    file.file.seek(0)

    # Prepare metadata
    metadata = {
        "file_id": file_id,
        "filename": file.filename,
        "s3_key": s3_key,
        "size": file_size,
        "content_type": file.content_type or "application/octet-stream",
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
        "owner_id": "local-user",
        "parent_id": parent_id,
    }

    try:
        # Upload actual file to S3
        upload_file(file.file, s3_key)

        try:
            # The destination may have been deleted during a long transfer.
            with folder_lock:
                check_parent(parent_id)
                create_file_metadata(metadata)

        except Exception:
            # Roll back S3 upload if metadata creation fails
            delete_file(s3_key)
            raise

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail="File upload failed") from error

    return {
        "message": "File uploaded successfully",
        "file_id": file_id,
        "filename": file.filename,
        "content_type": metadata["content_type"],
        "parent_id": parent_id,
    }


@app.get("/files")
def list_files_endpoint():
    try:
        files = list_file_metadata()

        return {
            "count": len(files),
            "files": files,
        }

    except Exception as error:
        raise HTTPException(
            status_code=500, detail="Failed to retrieve files"
        ) from error


@app.get("/files/{file_id}")
def get_file_endpoint(file_id: str):
    try:
        metadata = get_file_metadata(file_id)

        if metadata is None:
            raise HTTPException(status_code=404, detail="File not found")

        return metadata

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500, detail="Failed to retrieve file metadata"
        ) from error


@app.get("/files/{file_id}/download")
def download_file_endpoint(file_id: str):
    # Retrieve metadata from DynamoDB
    metadata = get_file_metadata(file_id)

    if metadata is None:
        raise HTTPException(status_code=404, detail="File not found")
    if metadata.get("is_folder"):
        raise HTTPException(status_code=400, detail="Folders cannot be downloaded")
    if metadata.get("deletion_pending"):
        raise HTTPException(status_code=409, detail="File deletion is pending")

    # Resolve the UUID-based S3 object key
    s3_key = metadata["s3_key"]

    try:
        response = s3_client.get_object(Bucket=S3_BUCKET_NAME, Key=s3_key)

        name = metadata["filename"]
        disposition = (
            f'attachment; filename="{name}"'
            if name.isascii() and name.isprintable() and '"' not in name and "\\" not in name
            else f"attachment; filename*=UTF-8''{quote(name, safe='')}"
        )
        return StreamingResponse(
            response["Body"],
            media_type=metadata.get("content_type", "application/octet-stream"),
            headers={"Content-Disposition": disposition},
        )

    except ClientError as error:
        raise HTTPException(
            status_code=404, detail="File content not found in storage"
        ) from error


@app.delete("/files/{file_id}")
def delete_file_endpoint(file_id: str):
    try:
        with folder_lock:
            item = get_file_metadata(file_id)
            if item and item.get("is_folder"):
                if any(child.get("parent_id") == file_id for child in list_file_metadata()):
                    raise HTTPException(409, "Move or delete the folder contents first.")
                delete_file_metadata(file_id)
                return {"message": "Folder deleted successfully", "file_id": file_id}
            metadata = mark_deletion_pending(file_id)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=503, detail="Could not start file deletion"
        ) from error

    if metadata is None:
        raise HTTPException(status_code=404, detail="File not found")

    try:
        # Retrying this delete is safe even if S3 already removed the object.
        delete_file(metadata["s3_key"])
    except Exception as error:
        raise HTTPException(
            status_code=503, detail="S3 deletion is pending. Retry from the file list."
        ) from error

    # Retry only the cleanup step once. A longer outage leaves a recoverable row.
    for attempt in range(2):
        try:
            delete_file_metadata(file_id)
            break
        except Exception as error:
            if attempt == 1:
                raise HTTPException(
                    status_code=503,
                    detail="Metadata cleanup is pending. Retry from the file list.",
                ) from error

    return {
        "message": "File deleted successfully",
        "file_id": file_id,
        "filename": metadata["filename"],
    }
