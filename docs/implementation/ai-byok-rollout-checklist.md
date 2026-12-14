# RATVIC implementation rollout checklist

This checklist is intentionally evidence-driven. Check an item only after code, tests, and deployment evidence exist.

## Phase 0 — governance and truthful state
- [x] Require workspace OWNER/ADMIN for reconciliation decisions.
- [x] Reject repeated decisions after a run leaves PENDING_APPROVAL.
- [x] Seed default agents paused, automations disabled, and ERP adapters not connected.
- [ ] Add explicit authorization and state-transition integration tests.
- [ ] Verify customer-app status labels and admin controls.

## Phase 1 — BYOK and platform AI
- [ ] Workspace AI mode: BYOK / RATVIC_CREDITS / HYBRID.
- [ ] Provider adapters: OpenAI, Gemini, Anthropic, OpenAI-compatible.
- [ ] Versioned AES-256-GCM credential envelope and key rotation.
- [ ] OWNER/ADMIN-only credential management; masked status response.
- [ ] Server-side credential validation and fail-closed behavior.
- [ ] Per-tenant provider/model policy, budget, rate limit and usage ledger.
- [ ] No silent fallback or cross-tenant credential access.

## Phase 2 — document intelligence
- [ ] Private Neon Object Storage integration using presigned URLs.
- [ ] Keep legacy BYTEA download available during migration; migrate existing objects safely.
- [ ] Durable PostgreSQL processing jobs, leases, retries and dead-letter handling.
- [ ] PDF text extraction, OCR/vision fallback, strict canonical JSON schema.
- [ ] Field confidence and page/line provenance.
- [ ] Prompt-injection and sensitive-data controls for uploaded documents.
- [ ] Deterministic Rust/Java reconciliation parity tests.

## Phase 3 — production readiness
- [ ] End-to-end tests for tenant isolation across every new endpoint.
- [ ] Provider outage, invalid key, budget exhaustion and worker restart tests.
- [ ] File size/type/signature, checksum, malware scanning and retention tests.
- [ ] Usage, cost, latency and failure dashboards.
- [ ] Render/Neon/Redis environment and deployment runbooks.
- [ ] Security review and staged production rollout.

## Environment variables (names only; values belong in Render secret settings)
- `RATVIC_CREDENTIAL_ENCRYPTION_KEY` — 32-byte key encoded as base64; never commit.
- `NEON_OBJECT_STORAGE_ENDPOINT` — S3-compatible endpoint from Neon Console.
- `NEON_OBJECT_STORAGE_REGION` — exact region from Neon Console.
- `NEON_OBJECT_STORAGE_BUCKET` — private bucket name.
- `NEON_OBJECT_STORAGE_ACCESS_KEY` / `NEON_OBJECT_STORAGE_SECRET_KEY` — storage credentials.
- `RATVIC_PLATFORM_AI_ENABLED` — platform-managed AI feature switch.
- Provider platform credentials — add only for enabled providers, as Render secrets.

Never paste production credentials into GitHub issues, chat, source files, or frontend environment variables.
