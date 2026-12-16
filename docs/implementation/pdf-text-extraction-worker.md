# PDF text extraction worker

## Included
- Scheduled polling is disabled by default. Enable explicitly with `RATVIC_DOCUMENT_EXTRACTION_WORKER_ENABLED=true`.
- Workers claim one due job at a time using PostgreSQL `FOR UPDATE SKIP LOCKED`, bounded attempts and a ten-minute lease.
- Expired RUNNING leases can be reclaimed by another worker; acknowledgement is conditional on the current lease owner.
- Source document lookup is scoped by both organization and document ID. Before reading bytes, the worker checks the current immutable storage key, deletion state and `malware_scan_status=CLEAN`.
- Supports selectable-text PDF files from Neon S3-compatible storage and legacy PostgreSQL BYTEA storage.
- PDF text is capped at 100,000 characters and stored in a separate tenant-scoped private results table. The generic document DTO does not expose this table.
- Transient storage/processing failures use bounded exponential retry and then DEAD_LETTER. Unsupported image/scanned PDFs are BLOCKED with an OCR-required reason.
- Audit events record job IDs and safe metadata only; document contents and raw exception messages are not logged.

## Explicit limitations
This is a first-stage text extraction worker, not invoice/PO field extraction. It does not infer supplier, invoice number, dates, tax, totals, line items, confidence, or provenance; it does not call an LLM and does not run OCR. Extracted text is a private intermediate artifact awaiting a separately reviewed structured-extraction stage. Do not mark a document as reconciled or verified based on this output.

## Rollout
Keep the worker disabled until the PDFBox dependency, migrations and integration tests pass in CI and the operator confirms malware scanning is configured. Enable with a controlled batch size (1-2) first. Monitor QUEUED, RUNNING, RETRY, BLOCKED and DEAD_LETTER counts. No production configuration is changed by this PR.
