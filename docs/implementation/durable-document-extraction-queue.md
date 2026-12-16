# Durable document extraction queue

## Current scope

Document upload now creates a durable extraction job in the same PostgreSQL transaction as the document metadata. The queue is tenant-scoped and identifies a specific uploaded file version by the document ID and immutable storage key.

The upload path only marks a job `QUEUED` when the malware scanner returns `CLEAN`. If scanning is not configured or returns a non-clean status, the job is persisted as `BLOCKED`; it must not be picked up by an extraction worker.

## Job lifecycle

- `QUEUED`: eligible for a worker claim after `available_at`.
- `RUNNING`: a worker has claimed the job and holds a time-bounded lease.
- `RETRY`: a transient processing failure; eligible after backoff.
- `SUCCEEDED`: extraction completed and canonical fields were committed.
- `DEAD_LETTER`: maximum attempts exhausted; operator intervention required.
- `BLOCKED`: safety or configuration gate prevents processing.

## Worker contract (next implementation step)

1. Claim due `QUEUED`/`RETRY` jobs atomically using PostgreSQL row locks (`FOR UPDATE SKIP LOCKED`) and set a lease owner/expiry.
2. Re-load the document using both `organization_id` and `document_id`; verify the job storage key still equals the current document storage key.
3. Re-check `malware_scan_status = 'CLEAN'` immediately before reading the original bytes.
4. Read from the configured private object store or legacy BYTEA fallback; never accept a client-supplied storage key.
5. Extract into a versioned canonical schema. Persist field-level confidence and page/line provenance separately from the deterministic financial decision.
6. Retry only transient failures with bounded exponential backoff; cap attempts and move permanent failures to `DEAD_LETTER`.
7. Acknowledge success and update document state in one database transaction. A stale worker must not overwrite a newer file version.
8. Emit tenant-scoped audit events for claim, retry, failure, and completion without logging document contents, API keys, or extracted PII.

## Deliberate limitations

This change establishes durable work intent and safety gating; it does **not** implement OCR, PDF parsing, LLM extraction, queue claiming, or PO/invoice matching. Those capabilities must be added behind the worker contract and verified with representative invoice/PO fixtures before being described as production-ready.

## Operations

Migration: `V26__durable_document_extraction_jobs.sql`.

The queue is not yet consumed by a background worker. Monitor pending and blocked counts before enabling automated extraction. Do not manually change a job to `QUEUED` unless the source file has a confirmed clean malware scan.
