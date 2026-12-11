# CloudBox

CloudBox is a cloud storage application built to explore and implement core cloud computing concepts using AWS services. It provides a web-based interface for uploading, downloading, previewing, searching, and deleting files.

The project uses **LocalStack** to simulate AWS infrastructure locally, allowing S3 and DynamoDB operations without requiring actual AWS cloud resources.

## Tech Stack

### Backend

- **Python & FastAPI:** Backend application and REST API.
- **AWS S3:** Object storage for uploaded files.
- **AWS DynamoDB:** Stores file metadata such as filename, size, upload timestamp, and owner ID.
- **boto3:** Python SDK for interacting with AWS services.
- **python-dotenv:** Environment variable management.
- **pytest:** Automated testing.

### Frontend

- **React:** Frontend user interface.
- **Vite:** Frontend development server and build tooling.
- **Tailwind CSS v4:** Utility-first styling.
- **shadcn/ui:** Reusable UI components.
- **Lucide React:** Icons.

### Infrastructure

- **LocalStack:** Local AWS service simulation.
- **Docker Compose:** Container management.

## Architecture

```text
                   Client
                     |
                     v
              React Frontend
                     |
                  REST API
                     |
                     v
              FastAPI Backend
                     |
              +------+------+
              |             |
              v             v
           Amazon S3    DynamoDB
              |             |
              v             v
          File Storage   Metadata
```

During development, both S3 and DynamoDB run through LocalStack instead of actual AWS infrastructure.

The React frontend communicates with the FastAPI backend through HTTP requests. The backend handles file operations and coordinates storage between S3 and DynamoDB.

## Core Features

### Frontend Dashboard

- Clean, responsive cloud storage dashboard.
- Light and dark mode with saved theme preferences.
- Automatic system theme detection on the first visit.
- File listing using metadata retrieved from DynamoDB.
- Search files by filename.
- Recent files view, sorted by upload date.
- Multiple file uploads.
- Drag-and-drop file uploads with a visual drop overlay.
- Download files directly from the dashboard.
- PDF preview using the browser's built-in PDF viewer.
- File deletion with a confirmation dialog.
- Upload and error notifications.
- Automatic file-list refresh after successful uploads and deletions.

### S3 (Object Storage)

- Upload files using UUID-based object keys.
- Download stored files.
- Retrieve file objects.
- Delete files.

### DynamoDB (Metadata Storage)

- Store file metadata.
- Retrieve metadata using unique file IDs.
- List stored file records.
- Update and delete metadata.
- Support user-specific queries through a Global Secondary Index.

### FastAPI (REST API)

Implemented endpoints:

| Method | Endpoint                    | Description                          |
| ------ | --------------------------- | ------------------------------------ |
| POST   | `/files/upload`             | Upload a file and store its metadata |
| GET    | `/files`                    | List files using DynamoDB            |
| GET    | `/files/{file_id}`          | Retrieve file metadata               |
| GET    | `/files/{file_id}/download` | Download a file using its UUID       |
| DELETE | `/files/{file_id}`          | Delete a file and its metadata       |

Interactive API documentation is available at:

`http://127.0.0.1:8000/docs`

## File Upload Workflow

1. User selects one or multiple files through the frontend or drags files into the dashboard.
2. The React frontend sends each file to the FastAPI backend.
3. The backend generates a unique UUID for the file.
4. The file is uploaded to S3 using the UUID as its object key.
5. File metadata is stored in DynamoDB.
6. The backend returns the generated file ID and original filename.
7. The frontend refreshes the file list to display the newly uploaded files.

Multiple files are uploaded sequentially. If an individual upload fails, the remaining files are still processed.

Using UUIDs prevents files with identical filenames from overwriting one another.

## File Download Workflow

1. User requests a file download from the dashboard.
2. The frontend sends a request to the corresponding FastAPI download endpoint.
3. The backend retrieves the file from S3 using its stored object key.
4. The file is streamed back to the frontend.
5. The browser downloads the file using its original filename.

## File Deletion Workflow

1. User selects the delete action for a file.
2. A confirmation dialog asks the user to confirm deletion.
3. The frontend sends a DELETE request to FastAPI.
4. The backend retrieves the file metadata from DynamoDB.
5. The corresponding S3 object key is extracted.
6. The actual file is deleted from S3.
7. Its metadata record is deleted from DynamoDB.
8. The frontend refreshes the file list.

## DynamoDB Schema

**Table:** `cloudbox-metadata`

The table stores metadata separately from the actual file objects in S3.

| Attribute      | Type   | Purpose                                  |
| -------------- | ------ | ---------------------------------------- |
| `file_id`      | String | Unique UUID identifying a file           |
| `filename`     | String | Original uploaded filename               |
| `s3_key`       | String | Object key used to locate the file in S3 |
| `size`         | Number | File size in bytes                       |
| `content_type` | String | File MIME type                           |
| `uploaded_at`  | String | UTC upload timestamp                     |
| `owner_id`     | String | ID of the user who uploaded the file     |

**Primary Key**

- Partition key: `file_id` (String)

**Global Secondary Index (GSI)**

- Index name: `owner_id-index`
- Partition key: `owner_id` (String)
- Sort key: `uploaded_at` (String)
- Projection: ALL

The GSI is designed to allow efficient queries for files belonging to a particular user, ordered by upload timestamp.

The table and index have been created and verified in LocalStack.

## Running the Project Locally

CloudBox requires Docker, Python, and Node.js.

### 1. Start LocalStack

Open a terminal in the project root:

```powershell
docker compose up -d
```

LocalStack runs at:

`http://localhost:4566`

The initialization script automatically creates the S3 bucket and DynamoDB table.

### 2. Start the FastAPI Backend

Open another terminal:

```powershell
cd .

.\.venv\Scripts\Activate.ps1

uvicorn app.main:app --reload
```

Backend:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 3. Start the React Frontend

Open a third terminal:

```powershell
cd .\frontend

npm run dev
```

Frontend:

`http://localhost:5173`

Keep all three services running while using the application.

## Testing

CloudBox uses pytest for automated testing.

Current test coverage includes:

- S3 upload operations.
- S3 object listing.
- S3 downloads.
- S3 deletion.
- FastAPI file uploads.
- File listing.
- Metadata retrieval.
- File downloads.
- File deletion.
- Handling requests for nonexistent files.


## Development Progress

### Infrastructure and Backend

- [x] Docker Compose and LocalStack setup
- [x] Automatic infrastructure initialization
- [x] AWS CLI installation and configuration
- [x] S3 bucket creation and operations
- [x] boto3 integration with LocalStack
- [x] FastAPI application setup
- [x] S3 service layer integration
- [x] DynamoDB table creation and GSI configuration
- [x] DynamoDB service layer integration
- [x] DynamoDB CRUD operations and tests
- [x] S3 and DynamoDB integration
- [x] UUID-based file identifiers and S3 object keys
- [x] All five file API endpoints
- [x] Upload rollback handling when metadata creation fails
- [x] Full test suite (13 passing tests)

### Frontend

- [x] React and Vite setup
- [x] Tailwind CSS and shadcn/ui integration
- [x] Dashboard layout and responsive styling
- [x] Sidebar navigation
- [x] Backend API integration
- [x] Dynamic file listing
- [x] File search
- [x] Recent files view
- [x] Single and multiple file uploads
- [x] Drag-and-drop uploads
- [x] File downloads
- [x] PDF preview
- [x] File deletion with confirmation dialog
- [x] Success and error notifications
- [x] Light and dark mode with persistent preferences


Authentication is intentionally deferred at the current stage of development.

## Current Development Environment

- LocalStack endpoint: `http://localhost:4566`
- S3 bucket: `cloudbox-storage`
- DynamoDB table: `cloudbox-metadata`
- AWS region: `us-east-1`
- AWS SDK: boto3
- Backend: Python and FastAPI
- Frontend: React and Vite
- Node.js: v25.9.0
- npm: v11.4.1
- Docker Compose: LocalStack container management
- Python virtual environment: `.venv`


LocalStack state persistence is configured, but it is not available with the current Freemium tier. Startup initialization hooks automatically recreate the S3 bucket and DynamoDB table when the LocalStack container starts.

## Project Objective

The objective is to build a functional cloud storage application while gaining practical experience with cloud infrastructure, object storage, databases, REST APIs, Docker, AWS services, and frontend-backend integration.
