# RATVIC BYOK & Document Verification — Release Gate

This file records implementation status without treating a code path, skipped integration test, preview deployment, or configured-but-unverified secret as production evidence.

## Implemented in the current release-candidate branches

- [x] Workspace-scoped BYOK credential persistence for OpenAI, Gemini, and Anthropic.
- [x] AES-256-GCM credential encryption envelope; fail closed when the 32-byte Base64 master key is absent or invalid.
- [x] OWNER/ADMIN-only provider settings, masked credential metadata, server-side verification, and ACTIVE/INVALID status.
- [x] Server-side bounded provider completion and provider-reported token usage ledger with tenant RLS.
- [x] Private Neon S3-compatible storage adapter, metadata migrations, legacy BYTEA compatibility, and opt-in real-bucket integration tests.
- [x] File validation and fail-closed ClamAV scanner configuration.
- [x] Soft-delete/archive and retention metadata; orphan-object cleanup is disabled by default.
- [x] Explicit human document verification endpoint, role and field validation, and audit event.
- [x] Generic document update cannot set extraction status; status transition is owned by the verification endpoint.
- [x] Customer UI has an explicit Verify Document action and Awaiting Review status.
- [x] No synthetic line item is created to make a document appear ready.

## Not implemented yet — do not market as available

- [ ] OCR/PDF text extraction and image/vision fallback.
- [ ] Durable extraction job queue with leases, retry policy, and dead-letter handling.
- [ ] Canonical invoice/PO field extraction with confidence scores and page/line provenance.
- [ ] Automated PO ↔ invoice matching and exception creation from extracted documents.
- [ ] OpenAI-compatible custom endpoint adapter (provider is accepted by credential settings but execution must remain unavailable until the adapter is implemented).
- [ ] RATVIC credits / HYBRID billing and enforceable per-workspace budget controls.

## External release gates — require operator credentials or dashboard access

- [ ] Render production secrets added: RATVIC_CREDENTIAL_ENCRYPTION_KEY and all five NEON_OBJECT_STORAGE_* values.
- [ ] Live Neon private bucket PUT/GET/DELETE integration test passed with real credentials (not skipped).
- [ ] Authenticated upload/download round-trip passed against a non-production workspace.
- [ ] Render migration and backend deployment logs inspected; no failed Flyway migration.
- [ ] Production ClamAV daemon healthy and EICAR test fixture rejected in a safe non-production environment.
- [ ] Real provider verification completed for each provider enabled in production; token usage ledger inspected.
- [ ] Four independent Vercel projects created with Root Directories frontend, apps/customer-app, apps/admin-console, and apps/crm; shared source outside Root Directory enabled for app projects.
- [ ] Each custom domain resolves to its matching Vercel project and the deployed UI is checked on desktop and mobile.
- [ ] Orphan cleanup enabled only after storage, retention, and deletion tests pass.

## Important behavior

A document can be human-verified only after an operator reviews and saves its actual document number, supplier, and at least one valid line item. This is a human attestation, not proof that the data was extracted by OCR or independently verified against a purchase order. Until the extraction pipeline and reconciliation workflow are implemented, the UI must not imply automated document intelligence.

## CI behavior

The opt-in Neon integration tests deliberately skip when credentials are absent. A skipped test is not a live storage pass. The E2E Docker build retries Maven dependency resolution and packaging to tolerate transient Maven Central HTTP 429 responses; persistent failures still fail the job.
