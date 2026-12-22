# Neon Object Storage — backend integration

RATVIC document uploads now use a private Neon S3-compatible bucket when all storage settings are configured. Existing rows remain readable from PostgreSQL BYTEA during migration.

## Render backend environment

Set these values on the backend service only:

- `NEON_OBJECT_STORAGE_ENDPOINT` — exact branch S3 endpoint from Neon Console.
- `NEON_OBJECT_STORAGE_REGION` — signing region, for example `us-east-2`.
- `NEON_OBJECT_STORAGE_BUCKET` — existing private bucket name.
- `NEON_OBJECT_STORAGE_ACCESS_KEY` — Neon credential with `storage:read` and `storage:write`.
- `NEON_OBJECT_STORAGE_SECRET_KEY` — matching S3 secret access key.

Do not put these values in frontend/Vite variables, source control, or chat. Use a separate storage credential scoped to the intended Neon branch. The endpoint is branch-specific.

## Behavior

- Upload API remains `POST /api/v1/app/documents/upload`; the backend validates tenant membership, file type, and the 10 MB limit.
- When storage is configured, the backend writes the file to a tenant-prefixed opaque key and stores only metadata in PostgreSQL. It does not expose storage credentials or object keys as public URLs.
- Download remains `GET /api/v1/app/documents/{id}/file`; tenant ownership is checked before the backend reads the private object.
- Existing `LEGACY_DB` documents continue to download from BYTEA. New uploads use `NEON_OBJECT_STORAGE` when configured.
- If storage is not configured, the legacy BYTEA path remains active for local development and backward compatibility. Production rollout must configure Neon before enabling customer uploads.

## Migration and rollout

Flyway V21 adds a storage-provider discriminator. It does not delete or rewrite existing BYTEA payloads. No automatic legacy-file migration or deletion is performed by this PR. Keep the bucket private and test upload/download against a non-production Neon branch before production rollout.

This is a backend S3 persistence integration, not yet a browser-direct presigned upload flow, malware scanning pipeline, or OCR/AI extraction worker.
