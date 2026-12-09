from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse

from app.services.s3 import (
    upload_file,
    list_files,
    get_file_metadata,
    delete_file,
    s3_client,
    S3_BUCKET_NAME,
)
from app.services.dynamodb import create_file_metadata

from botocore.exceptions import ClientError

from datetime import datetime, timezone

from uuid import uuid4


app = FastAPI(
    title="CloudBox API", description="A cloud storage application", version="1.0.0"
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
def get_files():
    try:
        files = list_files()

        return {
            "count": len(files),
            "files": [
                {
                    "filename": file["Key"],
                    "size": file["Size"],
                    "last_modified": file["LastModified"],
                }
                for file in files
            ],
        }

    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Failed to retrieve files: {str(e)}"
        )


@app.get("/files/{filename}")
def get_file(filename: str):
    try:
        metadata = get_file_metadata(filename)

        return {
            "filename": filename,
            "size": metadata["ContentLength"],
            "content_type": metadata.get("ContentType"),
            "last_modified": metadata["LastModified"],
            "etag": metadata["ETag"],
        }

    except ClientError as e:
        error_code = e.response["Error"]["Code"]

        if error_code in ("404", "NoSuchKey", "NotFound"):
            raise HTTPException(status_code=404, detail="File not found")

        raise HTTPException(status_code=500, detail="Failed to retrieve file metadata")

    except Exception:
        raise HTTPException(status_code=500, detail="An unexpected error occurred")


@app.get("/files/{filename}/download")
def download_file_endpoint(filename: str):
    try:
        response = s3_client.get_object(Bucket=S3_BUCKET_NAME, Key=filename)

        return StreamingResponse(
            response["Body"],
            media_type=response.get("ContentType", "application/octet-stream"),
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    except ClientError as e:
        error_code = e.response["Error"]["Code"]

        if error_code in ("404", "NoSuchKey", "NotFound"):
            raise HTTPException(status_code=404, detail="File not found")

        raise HTTPException(status_code=500, detail="Failed to download file")


@app.delete("/files/{filename}")
def delete_file_endpoint(filename: str):
    try:
        # Verify that the file exists
        get_file_metadata(filename)

        # Delete the file from S3
        delete_file(filename)

        return {"message": "File deleted successfully", "filename": filename}

    except ClientError as e:
        error_code = e.response["Error"]["Code"]

        if error_code in ("404", "NoSuchKey", "NotFound"):
            raise HTTPException(status_code=404, detail="File not found")

        raise HTTPException(status_code=500, detail="Failed to delete file")

    except Exception:
        raise HTTPException(status_code=500, detail="An unexpected error occurred")
