from fastapi import FastAPI

app = FastAPI(
    title="CloudBox API", description="A cloud storage application", version="1.0.0"
)


@app.get("/")
def root():
    return {"message": "Welcome to CloudBox API"}
