from fastapi import FastAPI, UploadFile, File, HTTPException
from app.services.s3 import upload_file, list_files, get_file_metadata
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
