# CloudBox

CloudBox is a single-user cloud storage demo. A React dashboard talks to a FastAPI backend that uses boto3 to store files in **Amazon S3** and metadata in **DynamoDB**. LocalStack runs both services locally.

> [!IMPORTANT]
> CloudBox has no authentication. Anyone who can reach the API can upload, download, and delete files. Keep the demo on localhost and use sample files.

## Dashboard demo

![Two files upload to CloudBox. A photo is dragged into a new folder, previewed, and renamed before the dashboard switches to grid view and dark mode.](docs/demo.gif)

[Download the 27-second MP4](docs/demo.mp4) · [Browse all six screenshots](docs/gallery.md)

## How CloudBox stores a file

![React calls FastAPI over HTTP. FastAPI uses boto3 to access S3 and DynamoDB in LocalStack.](docs/architecture.svg)

Upload `report.pdf` twice and both copies survive. FastAPI generates a new UUID for each upload, uses it as the S3 object key, and saves the original filename in DynamoDB. The dashboard can then list files without downloading their contents.

In the demo, moving and renaming the photo changes only its `parent_id` and `filename` in DynamoDB. Its S3 key stays the same. To preview it, FastAPI looks up that key and streams the original bytes from S3.

### Amazon S3 · `cloudbox-storage`

Each object contains the file bytes. For example, one copy of `report.pdf` might live at `s3://cloudbox-storage/550e8400-e29b-41d4-a716-446655440000`. The [S3 service](app/services/s3.py) supports uploads, paginated object listing, metadata checks, downloads, and deletion.

### DynamoDB · `cloudbox-metadata`

The [DynamoDB service](app/services/dynamodb.py) creates, reads, lists, updates, and deletes metadata records. Each upload produces one record.

| Attribute | Type | Purpose | Example |
| --- | --- | --- | --- |
| `file_id` | String | Table partition key | `550e8400-e29b-41d4-a716-446655440000` |
| `s3_key` | String | Locates the S3 object | `550e8400-e29b-41d4-a716-446655440000` |
| `filename` | String | Original name used for downloads | `report.pdf` |
| `size` | Number | File size in bytes | `245760` |
| `content_type` | String | MIME type | `application/pdf` |
| `uploaded_at` | String | UTC upload time | `2026-12-09T18:00:00+00:00` |
| `owner_id` | String | Demo user | `local-user` |
| `is_folder` | Boolean | Set on folders, which have no S3 object | `true` |
| `parent_id` | String or null | Parent folder's ID. Missing or null means root. | `null` |
| `deletion_pending` | Boolean | Present only during an unfinished deletion | `true` |

The [startup script](localstack/init-aws.sh) creates a **Global Secondary Index** named `owner_id-index`. Its partition key is `owner_id` and its sort key is `uploaded_at`, so it can return one user's files in upload order. The current single-user dashboard lists files with a table scan and sorts recent files in React.

## FastAPI backend

| Method | Endpoint | What happens |
| --- | --- | --- |
| POST | `/folders` | Creates a DynamoDB folder record with a name and optional parent ID. |
| POST | `/files/upload` | Stores the file in S3 and writes metadata with an optional `parent_id`. |
| GET | `/files` | Returns files and folders for the dashboard. |
| GET | `/files/{file_id}` | Looks up one record by its DynamoDB partition key. |
| PATCH | `/files/{file_id}` | Renames or moves an item by updating `filename` or `parent_id`. |
| GET | `/files/{file_id}/download` | Reads the S3 key from DynamoDB and streams the file with its original name. |
| DELETE | `/files/{file_id}` | Deletes a file and its metadata, or removes an empty folder. |

### What if the metadata write fails?

The [upload handler](app/main.py) attempts to roll back the S3 upload so a failed database write doesn't leave an unlisted file in the bucket.

```python
upload_file(file.file, s3_key)
try:
    with folder_lock:
        check_parent(parent_id)
        create_file_metadata(metadata)
except Exception:
    delete_file(s3_key)
    raise
```

### What if deletion stops halfway?

FastAPI marks the DynamoDB record before deleting anything from S3. If the final metadata cleanup fails, it retries once. An unfinished deletion shows **Retry deletion** in place of download and preview. Retrying is safe even when the S3 object is already gone.

## Run locally on Windows

Use PowerShell from the project root. You'll need Docker Desktop running, Python 3.13, Node.js 22.12+ with npm, and a [LocalStack account](https://app.localstack.cloud/) for the auth token.

### 1. First-time setup

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm ci --prefix frontend
```

Set `LOCALSTACK_AUTH_TOKEN` in `.env` to your LocalStack token. Keep the sample AWS credentials for local use. No AWS account is needed.

### 2. Start LocalStack and FastAPI

In the first terminal, start LocalStack and check its startup log.

```powershell
docker compose up -d
docker compose logs -f localstack
```

When you see `DynamoDB initialization completed.`, the S3 bucket and DynamoDB table are ready. Press **Ctrl+C** to stop following the logs, then start the API in the same terminal.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

### 3. Start the dashboard

Open a second terminal at the project root.

```powershell
npm run dev --prefix frontend
```

### Demo the two AWS services

Upload the same PDF twice in [CloudBox](http://localhost:5173). In a third terminal, run these commands to compare the S3 keys with the DynamoDB records.

```powershell
docker compose exec localstack awslocal s3 ls s3://cloudbox-storage
docker compose exec localstack awslocal dynamodb scan --table-name cloudbox-metadata
```

Look for two records with the same filename and different keys. Create a folder and drag one copy onto it in list or grid view. Open the folder, rename the file and rerun both commands. DynamoDB shows the new name and parent, while the S3 keys stay the same.

Drag the file onto a parent folder in the breadcrumb path or **All files** to move it back. The **Move** button also lets you choose any destination. Inspect the [file list](http://127.0.0.1:8000/files) or try the [API docs](http://127.0.0.1:8000/docs).

To stop the demo, press **Ctrl+C** in the API and dashboard terminals, then run `docker compose down`. Uploaded files may disappear when LocalStack restarts.

## Run tests

The [CI workflow](.github/workflows/ci.yml) checks pushes and pull requests with Node.js 24 and Python 3.13. To run the same checks locally, install dependencies as shown in step 1 and run the commands below from the project root. Tests need no personal `.env`, LocalStack token, or running CloudBox application.

### Frontend

Vitest uses simulated API responses. Run lint, tests, and a production build.

```powershell
npm run lint --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
```

### Backend

Start Docker and use the separate [test stack](compose.test.yaml). It runs LocalStack 4.12.0 on `127.0.0.1:14566` and creates a disposable bucket and table using the same initialization script as the demo. Pytest loads [test settings](tests/localstack.env) before importing CloudBox. The dashboard's storage on port 4566 stays separate.

```powershell
.\.venv\Scripts\python.exe -m pip check
docker compose -f compose.test.yaml up -d --wait --wait-timeout 120
.\.venv\Scripts\python.exe -m pytest -q
docker compose -f compose.test.yaml down -v
```

If startup fails, check `docker compose -f compose.test.yaml logs localstack` before running the cleanup command.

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
- [x] Seven file and folder API endpoints
- [x] Upload rollback handling when metadata creation fails
- [x] Recoverable deletion across S3 and DynamoDB
- [x] Integration tests for S3, DynamoDB, and the file API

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
- [x] Upload progress with filename, percentage, and batch position
- [x] Drag-and-drop uploads
- [x] File downloads
- [x] Nested folders, breadcrumbs, renaming and drag-and-drop moves
- [x] PDF, image and text previews
- [x] Sort by name, date or size and filter by file type
- [x] Grid and list views with a saved preference
- [x] File deletion with confirmation dialog
- [x] Success and error notifications
- [x] Light and dark mode with persistent preferences
- [x] Separate hooks for file operations and theme preferences
- [x] Dashboard tests with Vitest and React Testing Library
