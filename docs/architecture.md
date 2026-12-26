# How CloudBox stores files

[CloudBox](../README.md) · [API reference](api.md) · [Development](development.md)

![React calls FastAPI over HTTP. FastAPI uses boto3 to access the S3 and DynamoDB services running in LocalStack.](architecture.svg)

## What changes when you move a file?

Upload `notes.txt` twice. Each upload gets a new UUID, so the two files can even have the same name in the same folder. The dashboard shows the name while the API uses the ID to identify the exact copy you selected.

| Action | S3 | DynamoDB |
| --- | --- | --- |
| Upload | Store the bytes under the new UUID | Create a record with the name, size, type and S3 key |
| Create a folder | No object needed | Create a record with `is_folder` set to `true` |
| Rename or move | Keep the existing object | Change `filename`, `parent_id` or both |
| List a folder | No object reads | Scan the table and return the records to React |
| Preview or download | Stream the object through FastAPI | Look up the current name and S3 key by ID |
| Delete a file | Remove the object | Mark the record first, then remove it after S3 succeeds |

Moving a folder updates one record. Its children still point to the same folder ID, so the API doesn't have to rewrite any descendants.

## Inspect the storage yourself

In the [quick start](../README.md#quick-start), upload two copies of a small file. Run these commands from the project root in a third terminal.

```sh
docker compose -p cloudbox-preview -f compose.test.yaml exec localstack awslocal s3 ls s3://cloudbox-test-storage
docker compose -p cloudbox-preview -f compose.test.yaml exec localstack awslocal dynamodb scan --table-name cloudbox-test-metadata
```

Match each S3 key to the `s3_key` on one of the two records. Create a folder, move one copy into it, rename that copy, and repeat both commands. You should see two unchanged S3 keys, a new folder record, and one file with a different name and parent.

For the [development stack](development.md#development-storage), use `docker compose exec localstack` with `cloudbox-storage` and `cloudbox-metadata` instead.

## Metadata

The [startup script](../localstack/init-aws.sh) creates the bucket, the table and a global secondary index. The table holds files and folders together.

| Field | Type | Meaning |
| --- | --- | --- |
| `file_id` | String | UUID and table partition key |
| `filename` | String | Current display name and download name |
| `parent_id` | String or null | Parent folder ID. Missing or null means root. |
| `owner_id` | String | Fixed demo owner, `local-user` |
| `uploaded_at` | String | UTC creation time in ISO 8601 format |
| `is_folder` | Boolean | True for folders |
| `s3_key` | String | Object key for a file |
| `size` | Number | File size in bytes |
| `content_type` | String | MIME type used when serving the file |
| `deletion_pending` | Boolean | True while file deletion is unfinished |

The `owner_id-index` groups records by `owner_id` and sorts them by `uploaded_at`. The current [DynamoDB service](../app/services/dynamodb.py) reads every page of a consistent table scan. [React](../frontend/src/lib/fileView.js) handles folder filtering, search and sorting. This keeps the demo simple, but each refresh transfers the full listing.

## Failure handling

S3 and DynamoDB are separate services. The [API](../app/main.py) handles failures between writes explicitly.

- **Upload.** FastAPI checks the destination, uploads the object and checks the destination again before writing metadata. If the folder disappeared during the transfer or the metadata write fails, the API attempts to delete the new object. Cleanup can itself fail, leaving an unlisted object.
- **Deletion.** A conditional update marks an existing record as pending. If that update fails, the API leaves S3 untouched. After deleting the object, FastAPI removes the record and retries that final step once on failure. A pending record blocks edits and downloads. Refresh the dashboard and choose **Retry deletion** to finish cleanup, even if S3 already removed the bytes.
- **Folder changes.** A [process-local lock](../app/management.py) serializes folder checks and writes. It cannot coordinate multiple API workers. Run the demo with a single worker.

See the [deletion recovery tests](../tests/test_delete_recovery.py), [folder tests](../tests/test_file_management.py) and [API integration tests](../tests/test_files_api.py) for the scenarios covered.
