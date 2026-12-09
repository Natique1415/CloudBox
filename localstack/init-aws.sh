#!/bin/bash
set -e

BUCKET="${S3_BUCKET_NAME:?S3_BUCKET_NAME is not set}"

echo "Checking S3 bucket: $BUCKET"

if ! awslocal s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
    echo "Creating S3 bucket: $BUCKET"
    awslocal s3 mb "s3://$BUCKET"
else
    echo "S3 bucket already exists."
fi

echo "S3 initialization completed."
