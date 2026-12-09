from fastapi import FastAPI, UploadFile, File, HTTPException
from app.services.s3 import upload_file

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
