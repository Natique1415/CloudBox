# CloudBox

CloudBox is a cloud storage application built to understand and implement core cloud computing concepts using AWS services. It provides basic file storage operations such as uploading, downloading, listing and deleting files.

The project uses **LocalStack** to simulate AWS infrastructure locally during development.

## Tech Stack

- **Python & FastAPI:** Backend and REST API.
- **AWS S3:** Object storage for uploaded files.
- **AWS DynamoDB:** Stores file metadata such as filename, size, upload timestamp and owner ID.
- **boto3:** Python SDK for interacting with AWS services.
- **LocalStack:** Local AWS cloud service simulation.
- **Docker Compose:** Container management.
- **python-dotenv:** Environment variable management.
- **pytest:** Automated testing.

## Architecture

```text
             Client
                |
                v
          FastAPI Backend
                |
          +-----+------+
          |            |
          v            v
      Amazon S3    DynamoDB
          |            |
          v            v
      File Storage   Metadata
```

During development, both S3 and DynamoDB run through LocalStack instead of actual AWS infrastructure.

### Core Operations

**S3 (Object Storage)**
- Upload files using UUID-based object keys.
- Download stored files.
- Retrieve file objects.
- Delete files.

**DynamoDB (Metadata Storage)**
- Store file metadata.
- Retrieve metadata using unique file IDs.
- List stored file records.
- Update and delete metadata.
- Support user-specific queries through a Global Secondary Index (planned API integration).

**FastAPI (REST API)**

Implemented endpoints:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/files/upload` | Upload a file and store its metadata |
| GET | `/files` | List files using DynamoDB |
| GET | `/files/{file_id}` | Retrieve file metadata |
| GET | `/files/{file_id}/download` | Download a file using its UUID |
| DELETE | `/files/{file_id}` | Delete a file and its metadata |

### File Upload Workflow

1. Client sends a file to the FastAPI backend.
2. Backend generates a unique UUID for the file.
3. File is uploaded to S3 using the UUID as its object key.
4. File metadata is stored in DynamoDB.
5. Backend returns the generated file ID and original filename.

Using UUIDs prevents files with identical filenames from overwriting one another.

### File Deletion Workflow

1. Backend retrieves file metadata from DynamoDB.
2. The corresponding S3 object key is extracted.
3. The actual file is deleted from S3.
4. Its metadata record is deleted from DynamoDB.

## DynamoDB Schema

**Table:** `cloudbox-metadata`

The table stores metadata separately from the actual file objects in S3.

| Attribute | Type | Purpose |
|---|---|---|
| `file_id` | String | Unique UUID identifying a file |
| `filename` | String | Original uploaded filename |
| `s3_key` | String | Object key used to locate the file in S3 |
| `size` | Number | File size in bytes |
| `content_type` | String | File MIME type |
| `uploaded_at` | String | UTC upload timestamp |
| `owner_id` | String | ID of the user who uploaded the file |

**Primary Key**
- Partition key: `file_id` (String)

**Global Secondary Index (GSI)**

- Index name: `owner_id-index`
- Partition key: `owner_id` (String)
- Sort key: `uploaded_at` (String)
- Projection: ALL

The GSI is designed to allow efficient queries for files belonging to a particular user, ordered by upload timestamp.

The table and index have been created and verified in LocalStack.

## Project Structure

```text
CloudBox/
├── app/
│   ├── __init__.py
│   ├── main.py
│   └── services/
│       ├── __init__.py
│       ├── s3.py
│       └── dynamodb.py
├── tests/
│   ├── test_s3.py
│   ├── test_files_api.py
│   └── dynamodb_test.py
├── localstack/
│   └── init-aws.sh
├── .env
├── .gitignore
├── docker-compose.yml
└── ...
```

## Testing

CloudBox uses pytest for automated testing.

Current test coverage includes:

- S3 operations.
- DynamoDB CRUD operations.
- FastAPI file upload.
- File listing.
- Metadata retrieval.
- File downloads.
- File deletion.
- Handling requests for nonexistent files.

DynamoDB CRUD tests: 5 passed.

FastAPI integration tests: 7 passed.

The complete project test suite is yet to be verified.

Run tests using:

```bash
pytest -v
```

## Development Progress

- [x] Docker Compose and LocalStack setup
- [x] Automatic infrastructure initialization
- [x] AWS CLI installation and configuration
- [x] S3 bucket creation and operations
- [x] boto3 integration with LocalStack
- [x] Environment configuration using `.env`
- [x] FastAPI application setup
- [x] S3 service layer integration
- [x] DynamoDB table creation and GSI configuration
- [x] DynamoDB service layer integration
- [x] DynamoDB CRUD operations and tests
- [x] S3 and DynamoDB integration
- [x] UUID-based file identifiers and S3 object keys
- [x] All five file API endpoints
- [x] Full test suite
- [ ] DynamoDB pagination
- [ ] Improved reliability and storage consistency
- [ ] Frontend dashboard

## Current Development Environment

- LocalStack endpoint: `http://localhost:4566`
- S3 bucket: `cloudbox-storage`
- DynamoDB table: `cloudbox-metadata`
- AWS region: `us-east-1`
- AWS SDK: boto3
- Docker Compose: LocalStack container management
- Python virtual environment: `.venv`

Configuration is stored in `.env`. Never commit this file to GitHub.

LocalStack state persistence is configured, but it is not available with the current Freemium tier. Startup initialization hooks automatically recreate the S3 bucket and DynamoDB table when the LocalStack container starts.

## Project Objective

The objective is to build a functional cloud storage application while gaining practical experience with cloud infrastructure, object storage, databases, REST APIs, Docker and AWS services.