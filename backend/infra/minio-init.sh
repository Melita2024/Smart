#!/bin/sh
set -e

echo "⏳ Waiting for MinIO to be ready..."
sleep 5

echo "🔧 Configuring MinIO client..."
mc alias set myminio http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"

echo "📦 Creating bucket: $S3_BUCKET"
if mc ls myminio/$S3_BUCKET >/dev/null 2>&1; then
    echo "✅ Bucket '$S3_BUCKET' already exists"
else
    mc mb myminio/$S3_BUCKET
    mc anonymous set download myminio/$S3_BUCKET
    echo "✅ Bucket '$S3_BUCKET' created and set to public download"
fi

echo "🎉 MinIO initialization complete"
