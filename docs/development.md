# Developing CloudBox

[CloudBox](../README.md) · [Architecture](architecture.md) · [API reference](api.md)

Install the [project dependencies](../README.md#1-install-dependencies) first. Run commands from the repository root. Docker runs LocalStack. Python and Node run on the host.

| Use case | LocalStack port | Settings | Data |
| --- | --- | --- | --- |
| [Quick preview](../README.md#quick-start) | 14566 | [tests/localstack.env](../tests/localstack.env) | Disposable sample files |
| [Development](#development-storage) | 4566 | Private `.env` | Host directory `localstack-data/` |
| [Backend tests](#run-tests) | 14566 | [tests/localstack.env](../tests/localstack.env) | Disposable test records |

The preview and tests use different Compose project names but share a port and resource names. [Stop the preview](../README.md#4-stop-the-preview) before starting the tests. The development stack can run alongside the tests.

## Development storage

Use this setup for a separate bucket and table while working on the app. It uses [docker-compose.yml](../docker-compose.yml) and a [LocalStack account](https://app.localstack.cloud/). Skip this section if you only want to run tests.

### Configure the environment

Create `.env` from the [example](../.env.example) if you don't already have one.

**Windows PowerShell**

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

**macOS or Linux**

```bash
test -f .env || cp .env.example .env
```

Set `LOCALSTACK_AUTH_TOKEN` in `.env`. Keep the dummy AWS credentials and local endpoint. The backend loads this file when it imports the storage services. Existing shell variables take precedence.

| Variable | Development value | Used for |
| --- | --- | --- |
| `LOCALSTACK_AUTH_TOKEN` | Your private token | Starting the development image |
| `AWS_ACCESS_KEY_ID` | `test` | Local boto3 requests |
| `AWS_SECRET_ACCESS_KEY` | `test` | Local boto3 requests |
| `AWS_DEFAULT_REGION` | `us-east-1` | Region for both services |
| `LOCALSTACK_ENDPOINT_URL` | `http://127.0.0.1:4566` | Directing both clients to LocalStack |
| `S3_BUCKET_NAME` | `cloudbox-storage` | File bytes |
| `DYNAMODB_TABLE_NAME` | `cloudbox-metadata` | File and folder records |

The frontend defaults to `http://127.0.0.1:8000`. To change it, set `VITE_API_URL` in `frontend/.env.local` and restart Vite. The URL is visible to the browser. Keep credentials out of frontend settings.

### Start the services

```sh
docker compose up -d
docker compose logs -f localstack
```

Wait for `DynamoDB initialization completed.` and press **Ctrl+C** to stop following the logs. The [startup script](../localstack/init-aws.sh) checks for each resource before creating it.

Start the API with reload enabled. Use the command for your shell.

**Windows PowerShell**

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

**macOS or Linux**

```bash
.venv/bin/python -m uvicorn app.main:app --reload
```

Start the dashboard in a second terminal with `npm run dev --prefix frontend`. Open [CloudBox](http://localhost:5173). To stop, press **Ctrl+C** in both terminals and run `docker compose down`. Compose requests persistence and mounts `localstack-data/`, but treat all uploads as disposable.

## Run tests

The [CI workflow](../.github/workflows/ci.yml) uses Python 3.13 and Node.js 24. Neither suite needs your private `.env` or LocalStack token.

### Frontend

Vitest runs the [dashboard tests](../frontend/src/App.test.jsx) with simulated API responses.

```sh
npm run lint --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
```

### Backend

With Docker running and port 14566 free, start the [test stack](../compose.test.yaml). The health check waits for the initialization script to succeed.

```sh
docker compose -f compose.test.yaml up -d --wait --wait-timeout 120
```

[Pytest configuration](../tests/conftest.py) loads the test endpoint and dummy credentials before application imports. The suite includes S3, DynamoDB and API integration tests alongside simulated failures. You don't need a separate Uvicorn process.

**Windows PowerShell**

```powershell
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m pytest -q
```

**macOS or Linux**

```bash
.venv/bin/python -m pip check
.venv/bin/python -m pytest -q
```

If the suite fails, inspect `docker compose -f compose.test.yaml logs localstack`. Remove the test container and its data after each run.

```sh
docker compose -f compose.test.yaml down -v
```

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Docker cannot connect | Start Docker Desktop or the Docker engine and verify that `docker info` succeeds. |
| Preview startup times out | Run `docker compose -p cloudbox-preview -f compose.test.yaml logs localstack`. Look for initialization errors or a port conflict. |
| Development startup fails | Check `LOCALSTACK_AUTH_TOKEN` in the root `.env` and run `docker compose logs localstack`. |
| Dashboard cannot load files | Open [the listing endpoint](http://127.0.0.1:8000/files). If it fails, check the API terminal and LocalStack port. If it works, verify that Vite is on `localhost:5173` or `127.0.0.1:5173`, the two allowed browser origins. |
| The dashboard shows the wrong storage | Stop the API, check for exported variables overriding the chosen settings and restart with the command for the intended stack. |
| A PDF does not open | Allow pop-ups for the local dashboard. PDF previews open in a new tab. |
