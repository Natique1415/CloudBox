from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse

from app.services.s3 import (
    upload_file,
    list_files,
    get_file_metadata,
    generate_presigned_url,
    delete_file,
    s3_client,
    S3_BUCKET_NAME,
)

from botocore.exceptions import ClientError

app = FastAPI(
    title="CloudBox API", description="A cloud storage application", version="1.0.0"
)


@app.get("/")
def root():
    return {"message": "Welcome to CloudBox API"}


@app.post("/files/upload")
async def upload_file_endpoint(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

    try:
        upload_file(file.file, file.filename)

        return {
            "message": "File uploaded successfully",
            "filename": file.filename,
            "content_type": file.content_type,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"File upload failed: {str(e)}")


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
