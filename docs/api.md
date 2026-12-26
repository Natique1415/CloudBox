# CloudBox API

[CloudBox](../README.md) · [Storage architecture](architecture.md) · [Development](development.md)

Start the [local demo](../README.md#quick-start), then open [Swagger UI](http://127.0.0.1:8000/docs) to send requests or view the [OpenAPI schema](http://127.0.0.1:8000/openapi.json). The base URL is `http://127.0.0.1:8000`. All clients share one workspace with no authentication.

## Routes

| Method | Path | Success | Request and result |
| --- | --- | --- | --- |
| GET | `/` | 200 | Returns a welcome message. Storage readiness is checked separately. |
| POST | `/folders` | 201 | Send JSON with `name` and optional `parent_id`. Returns the new folder. |
| POST | `/files/upload` | 200 | Send multipart form data with one `file` and optional `parent_id`. Returns the ID, name, content type, parent and a message. |
| GET | `/files` | 200 | Returns `count` and a flat `files` array including folders at every depth. |
| GET | `/files/{file_id}` | 200 | Returns one file or folder record. |
| PATCH | `/files/{file_id}` | 200 | Send JSON with `filename`, `parent_id` or both. Returns the updated record. |
| GET | `/files/{file_id}/download` | 200 | Streams the bytes with the current filename in `Content-Disposition`. |
| DELETE | `/files/{file_id}` | 200 | Deletes a file or an empty folder. Returns a message and the deleted ID. |

## Move and rename a file

1. In Swagger UI, send `POST /folders` with `{"name":"Trips"}`. Copy the response's `file_id`. This is the destination folder ID.
2. Use `POST /files/upload` to upload a small text file to the root. Leave `parent_id` unset. Copy the uploaded file's ID.
3. In `PATCH /files/{file_id}`, enter the **file ID** in the path. Replace the example `parent_id` below with the **folder ID** from step 1.

```json
{
  "filename": "packing.txt",
  "parent_id": "550e8400-e29b-41d4-a716-446655440000"
}
```

4. Download the file using its original ID. The download name should be `packing.txt`.
5. Send `{"parent_id":null}` to the same PATCH endpoint to move it back to the root. Omitting `parent_id` keeps the current location. Omitting `filename` keeps the current name.

The dashboard sends one upload request per file. Progress reaches 100% when the browser finishes transmitting the request. The dashboard then shows **Saving to CloudBox…** until the API responds.

## Errors

FastAPI returns a JSON `detail` field. For validation errors, this can be an array of field-level issues.

| Status | Example | What to do |
| --- | --- | --- |
| 400 | Invalid name, empty edit or folder download | Check the name, target and requested operation. |
| 404 | Missing item, destination folder or file contents | Refresh the listing and verify the ID. |
| 409 | Duplicate sibling folder, circular move, nonempty folder or pending deletion | Change the name or destination, move the children out or retry deletion. |
| 422 | Missing required field or invalid request format | Check the request schema in Swagger UI. |
| 500 | Upload or metadata lookup failed | Check the API logs and LocalStack resources. |
| 503 | Deletion could not start or finish | Refresh the listing and retry if the item remains. |

Folder creation and renaming trim whitespace and reject empty names, `.`, `..`, names over 255 characters, slashes, double quotes and nonprintable characters. Sibling folder names are compared without regard to case. Uploaded files may share names.

The handlers live in [main.py](../app/main.py) and [management.py](../app/management.py).
