# CloudBox

CloudBox is a cloud storage application built to understand and implement core cloud computing concepts using AWS services. It provides basic file storage operations such as uploading, downloading, listing and deleting files.

The project uses **LocalStack** to simulate AWS infrastructure locally during development.

## Tech Stack

- **Python & FastAPI:** Backend and REST API.
- **AWS S3:** Object storage for uploaded files.
- **AWS DynamoDB:** Store file metadata (filename, size, upload timestamp, etc.).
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

During development, both S3 and DynamoDB will run through LocalStack instead of actual AWS infrastructure.

### Core Operations

**S3 (Object Storage)**
- Upload files
- Download files
- List stored files
- Delete files

**DynamoDB (Metadata Storage)**
- Store file information
- Retrieve file metadata
- Update and delete metadata

**FastAPI (REST API)**

Planned endpoints:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/files/upload` | Upload a file |
| GET | `/files` | List files |
| GET | `/files/{filename}` | Download a file |
| DELETE | `/files/{filename}` | Delete a file |

## Development Progress

- [x] Docker Compose and LocalStack setup
- [x] LocalStack persistence configuration
- [x] AWS CLI installation and configuration
- [x] S3 bucket creation (`cloudbox-storage`)
- [x] S3 upload, listing, download and deletion using AWS CLI
- [x] boto3 integration with LocalStack
- [x] Environment configuration using `.env`
- [x] S3 upload, listing, download and deletion using Python
- [ ] FastAPI integration
- [ ] DynamoDB integration
- [ ] Connect S3 and DynamoDB operations
- [ ] Testing and error handling
- [ ] Frontend dashboard

## Current Development Environment

- LocalStack: `http://localhost:4566`
- S3 bucket: `cloudbox-storage`
- AWS region: `us-east-1`
- AWS SDK: boto3
- LocalStack persistence: Enabled
- Python virtual environment: `.venv`

Configuration is stored in `.env`. Never commit this file to GitHub.

## Project Objective

The objective is to build a functional cloud storage application while gaining practical experience with cloud infrastructure, object storage, databases, REST APIs, Docker and AWS services.