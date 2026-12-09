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
- Upload files
- Download files
- List stored objects
- Delete files

**DynamoDB (Metadata Storage)**
- Store file metadata
- Retrieve metadata for individual files
- Query files belonging to a specific user
- Update and delete metadata

**FastAPI (REST API)**

Planned endpoints:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/files/upload` | Upload a file |
| GET | `/files` | List files |
| GET | `/files/{filename}` | Retrieve file metadata |
| GET | `/files/{filename}/download` | Download a file |
| DELETE | `/files/{filename}` | Delete a file |

## DynamoDB Schema

**Table:** `cloudbox-metadata`

The table stores metadata separately from the actual file objects in S3.

| Attribute | Type | Purpose |
|---|---|---|
| `file_id` | String | Unique identifier for a file (planned UUID) |
| `filename` | String | Original uploaded filename |
| `s3_key` | String | Object key used to locate the file in S3 |
| `size` | Number | File size in bytes |
| `content_type` | String | File MIME type |
| `uploaded_at` | String | Upload timestamp |
| `owner_id` | String | ID of the user who uploaded the file |

**Primary Key**
- Partition key: `file_id` (String)

**Global Secondary Index (GSI)**

- Index name: `owner_id-index`
- Partition key: `owner_id` (String)
- Sort key: `uploaded_at` (String)
- Projection: ALL

The GSI will allow CloudBox to efficiently query files belonging to a particular user and sort them by upload timestamp.

The table and index are already created in LocalStack. Metadata integration with the FastAPI endpoints is the next step.

## Development Progress

- [x] Docker Compose and LocalStack setup
- [x] LocalStack persistence configuration (not supported by current Freemium tier)
- [x] Automatic infrastructure initialization using LocalStack startup hooks
- [x] AWS CLI installation and configuration
- [x] S3 bucket creation (`cloudbox-storage`)
- [x] S3 upload, listing, download and deletion using AWS CLI
- [x] boto3 integration with LocalStack
- [x] Environment configuration using `.env`
- [x] S3 upload, listing, download and deletion using Python
- [x] FastAPI application setup
- [x] S3 service layer integration
- [x] File upload, listing, metadata retrieval, download and deletion API endpoints
- [x] S3 and FastAPI integration tests
- [x] DynamoDB table creation (`cloudbox-metadata`)
- [x] DynamoDB primary key and GSI configuration
- [ ] DynamoDB service layer integration
- [ ] Connect S3 and DynamoDB operations
- [ ] Implement UUID-based file identifiers and S3 object keys
- [ ] Authentication and user-specific file access
- [ ] Complete testing and error handling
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