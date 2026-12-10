from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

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
    delete_file_metadata,
)

from botocore.exceptions import ClientError

from datetime import datetime, timezone

from uuid import uuid4


app = FastAPI(
    title="CloudBox API", description="A cloud storage application", version="1.0.0"
)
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
def upload_endpoint(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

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
    }

    try:
        # Upload actual file to S3
        upload_file(file.file, s3_key)

        try:
            # Save metadata in DynamoDB
            create_file_metadata(metadata)

        except Exception:
            # Roll back S3 upload if metadata creation fails
            delete_file(s3_key)
            raise

    except Exception as error:
        raise HTTPException(status_code=500, detail="File upload failed") from error

    return {
        "message": "File uploaded successfully",
        "file_id": file_id,
        "filename": file.filename,
        "content_type": metadata["content_type"],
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

    # Resolve the UUID-based S3 object key
    s3_key = metadata["s3_key"]

    try:
        response = s3_client.get_object(Bucket=S3_BUCKET_NAME, Key=s3_key)

        return StreamingResponse(
            response["Body"],
            media_type=metadata.get("content_type", "application/octet-stream"),
            headers={
                "Content-Disposition": (
                    f'attachment; filename="{metadata["filename"]}"'
                )
            },
        )

    except ClientError as error:
        raise HTTPException(
            status_code=404, detail="File content not found in storage"
        ) from error


@app.delete("/files/{file_id}")
def delete_file_endpoint(file_id: str):
    # Retrieve metadata from DynamoDB
    metadata = get_file_metadata(file_id)

    if metadata is None:
        raise HTTPException(status_code=404, detail="File not found")

    # Resolve the S3 object key
    s3_key = metadata["s3_key"]

    try:
        # Delete actual file from S3
        delete_file(s3_key)

        # Delete corresponding metadata from DynamoDB
        delete_file_metadata(file_id)

    except Exception as error:
        raise HTTPException(status_code=500, detail="Failed to delete file") from error

    return {
        "message": "File deleted successfully",
        "file_id": file_id,
        "filename": metadata["filename"],
    }
