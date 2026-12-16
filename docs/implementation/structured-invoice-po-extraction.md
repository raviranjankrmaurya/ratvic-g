# Structured invoice and purchase-order extraction

## Flow
1. A CLEAN, selectable-text PDF is parsed by the PDF text worker.
2. The text worker stores private source text and enqueues a separate tenant-scoped structured extraction job.
3. The structured worker claims jobs with PostgreSQL SKIP LOCKED and a ten-minute lease.
4. The worker calls only the organization's saved, ACTIVE BYOK provider credential.
5. The model is instructed to treat document text as untrusted data and return candidate invoice/PO fields with exact source quotes.
6. The service filters out fields and line items whose evidence quote is not present in the extracted source text, or whose confidence is outside 0..1.
7. Candidates are stored separately from canonical document fields and require human review.

## Safety
- The worker is disabled by default: `RATVIC_STRUCTURED_EXTRACTION_WORKER_ENABLED=false`.
- No platform-owned provider key is used. Provider/model usage is recorded against the tenant credential.
- Prompt text is bounded to 8,500 source characters plus extraction instructions.
- Document text is untrusted and is never treated as agent instructions.
- AI candidates do not mutate invoice/PO canonical fields, approve documents, or trigger ERP writes.
- Exact evidence validation guards against unsupported claims; it does not guarantee semantic correctness. Humans must verify the original source.
- Missing/unverified provider credentials block the structured job; transient provider failures retry with bounded backoff.

## Current limitations
- This stage does not perform OCR, scanned-PDF extraction, automatic reconciliation, or ERP write-back.
- Only the first 8,500 characters are sent to the model. Long invoices with later-page line items need chunked extraction before production rollout.
- Candidate results are persisted for the next human-review UI/API stage; they are not yet exposed through a customer endpoint.
- Human verification must compare candidate values with the original file before copying values to canonical document fields.
