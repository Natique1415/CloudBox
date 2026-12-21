#!/bin/bash
set -euo pipefail

# Check both names before creating either resource.
BUCKET="${S3_BUCKET_NAME:?S3_BUCKET_NAME is not set}"
TABLE="${DYNAMODB_TABLE_NAME:?DYNAMODB_TABLE_NAME is not set}"

echo "Checking S3 bucket: $BUCKET"

if ! awslocal s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
    echo "Creating S3 bucket: $BUCKET"
    awslocal s3 mb "s3://$BUCKET"
else
    echo "S3 bucket already exists."
fi

echo "S3 initialization completed."

# Only key attributes belong in the schema. Folder links are regular item attributes.
echo "Checking DynamoDB table: $TABLE"

if ! awslocal dynamodb describe-table --table-name "$TABLE" >/dev/null 2>&1; then
    echo "Creating DynamoDB table: $TABLE"

    awslocal dynamodb create-table \
        --table-name "$TABLE" \
        --attribute-definitions \
            AttributeName=file_id,AttributeType=S \
            AttributeName=owner_id,AttributeType=S \
            AttributeName=uploaded_at,AttributeType=S \
        --key-schema \
            AttributeName=file_id,KeyType=HASH \
        --global-secondary-indexes \
            '[{"IndexName":"owner_id-index","KeySchema":[{"AttributeName":"owner_id","KeyType":"HASH"},{"AttributeName":"uploaded_at","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}]' \
        --billing-mode PAY_PER_REQUEST
else
    echo "DynamoDB table already exists."
fi

awslocal dynamodb wait table-exists --table-name "$TABLE"
echo "DynamoDB initialization completed."
