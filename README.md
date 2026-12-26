# CloudBox

[![CI](https://github.com/Natique1415/CloudBox/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Natique1415/CloudBox/actions/workflows/ci.yml)

A single-user file manager built with **React** and **FastAPI**. Upload a photo, drag it into a nested folder, and rename it without copying the file in S3. LocalStack runs Amazon S3 and DynamoDB on your machine.

[Quick start](#quick-start) · [Screenshots](docs/gallery.md) · [Architecture](docs/architecture.md) · [API](docs/api.md) · [Tests](docs/development.md#run-tests) · [MIT license](LICENSE)

![CloudBox uploads two files, moves a photo into a new folder, previews and renames it, then switches to grid view and dark mode.](docs/demo.gif)

[Download the 27-second walkthrough (MP4)](docs/demo.mp4)

## What you can do

- **Upload a batch.** Drop files onto the dashboard and follow each file's progress. If one upload fails, the remaining files still run.
- **Organize files.** Create nested folders, rename items, and drag them onto a folder or breadcrumb. The **Move** dialog also lets you choose a destination.
- **Find and preview.** Search the current folder, browse recent uploads, or filter by type. Preview images and text in place and open PDFs in a new tab.
- **Choose your view.** Sort by name, date or size. CloudBox remembers your list or grid layout and your light or dark theme.

## Quick start

Use **Python 3.13**, **Node.js 24** with npm, and a running Docker engine with Docker Compose v2. Run the commands from the repository root. This disposable preview uses the pinned LocalStack test image and needs **no AWS account or LocalStack token**.

> [!IMPORTANT]
> CloudBox has no authentication. Anyone who can reach the API can read, change and delete files. Keep it on localhost and use sample data.

### 1. Install dependencies

Clone the repository if you don't already have a local copy.

```sh
git clone https://github.com/Natique1415/CloudBox.git
cd CloudBox
```

**Windows PowerShell**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm ci --prefix frontend
```

**macOS or Linux**

```bash
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci --prefix frontend
```

### 2. Start storage and the API

In the first terminal, start LocalStack and wait for the bucket and table to be ready.

```sh
docker compose -p cloudbox-preview -f compose.test.yaml up -d --wait --wait-timeout 120
```

Start FastAPI in the same terminal. Use a shell without exported AWS or CloudBox settings so the [preview settings](tests/localstack.env) take effect.

**Windows PowerShell**

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file tests/localstack.env
```

**macOS or Linux**

```bash
.venv/bin/python -m uvicorn app.main:app --env-file tests/localstack.env
```

### 3. Open the dashboard

In a second terminal, run the following command from the repository root.

```sh
npm run dev --prefix frontend
```

Open [CloudBox](http://localhost:5173) or the [interactive API docs](http://127.0.0.1:8000/docs). Try uploading the same file twice, moving one copy into a folder and renaming it. [Inspect both copies in S3 and DynamoDB](docs/architecture.md#inspect-the-storage-yourself).

### 4. Stop the preview

Press **Ctrl+C** in both terminals. The following command discards the preview data and frees port 14566 for the backend tests.

```sh
docker compose -p cloudbox-preview -f compose.test.yaml down -v
```

For a separate development workspace on port 4566, see [development setup, environment variables and troubleshooting](docs/development.md).

## How it works

![React calls FastAPI over HTTP. FastAPI uses boto3 to store file bytes in S3 and metadata in DynamoDB through LocalStack.](docs/architecture.svg)

**One UUID per upload.** The S3 object key stays fixed. DynamoDB holds the display name and parent folder ID, so moving or renaming a file only updates metadata. Two uploads with identical names remain independent.

**Recovery across two services.** If the metadata write fails after an upload, FastAPI tries to remove the S3 object. During deletion, it marks the record first. If cleanup stops halfway, the dashboard offers **Retry deletion**. [Read about failure handling](docs/architecture.md#failure-handling).

## Explore the code

| Area | Where to start |
| --- | --- |
| Dashboard | [React, Vite and Tailwind CSS](frontend/src/App.jsx) · [File operations](frontend/src/hooks/useFiles.js) · [Drag and drop](frontend/src/hooks/useItemDrag.js) |
| API | [FastAPI routes](app/main.py) · [Folder rules](app/management.py) · [API examples](docs/api.md) |
| Storage | [S3 and DynamoDB services](app/services/) · [LocalStack initialization](localstack/init-aws.sh) |
| Tests | [Vitest and React Testing Library](frontend/src/App.test.jsx) · [pytest](tests/) · [GitHub Actions](.github/workflows/ci.yml) |

The [CI workflow](.github/workflows/ci.yml) runs frontend lint, tests and a production build alongside the backend integration suite on pushes and pull requests. [Run the checks locally](docs/development.md#run-tests).

## Limits and roadmap

CloudBox is designed for a small, local workspace. The API scans the full metadata table and uses a process-local lock for folder changes. Possible next steps include authenticated workspaces, paginated listings and a trash folder for restoring deleted files.

## License

[MIT](LICENSE) © 2026 Natique Ibrar Alam
