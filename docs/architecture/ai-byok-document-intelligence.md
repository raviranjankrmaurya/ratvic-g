# RATVIC AI, BYOK, and document-processing architecture

Status: implementation contract / phased rollout. This document describes the target design; items marked planned are not represented as shipped functionality.

## Product modes

Each organization can choose one of three modes:
- `BYOK`: use the organization's own provider credential.
- `RATVIC_CREDITS`: use a platform-managed provider credential and tenant usage allowance.
- `HYBRID`: use the configured organization provider first and an explicitly permitted platform fallback.

The effective mode is resolved server-side for every AI request. A request must never silently fall back to a platform key when a tenant selected BYOK, or silently charge RATVIC credits. Fallback requires explicit workspace consent and policy configuration.

## Provider contract

Introduce a provider-neutral `AiProviderAdapter` contract with capability discovery, structured JSON output, timeout, token usage, model metadata, and normalized errors. Initial adapters: OpenAI, Google Gemini, Anthropic, and OpenAI-compatible endpoints. Azure OpenAI can follow after endpoint/deployment contract tests. Do not assume every provider supports identical JSON schema, image, PDF, or tool-calling capabilities.

Provider/model selection is workspace-configurable but allowlisted by platform policy. Store only provider ID, model ID, endpoint metadata, status, key fingerprint/last-four display, and encrypted credential envelope. Never return credentials to the browser after save.

## Credential security

- Encrypt credentials with AES-256-GCM using a 256-bit key supplied through Render secret environment configuration (`RATVIC_CREDENTIAL_ENCRYPTION_KEY`); never store the master key in PostgreSQL or source control.
- Use a versioned envelope containing key version, nonce, ciphertext, and authentication tag. Support key rotation and re-encryption.
- Restrict credential read/write to workspace OWNER/ADMIN. Never log request headers, authorization values, prompt payloads containing secrets, or decrypted keys.
- Verify credentials server-side with a provider-specific low-cost validation call; store verification status/time and a sanitized error code only.
- If the encryption key is absent, BYOK credential writes must fail closed. Existing non-AI product flows must remain available.
- For production, prefer a managed KMS/secret manager envelope-encryption integration when available; the environment key is the initial deployable baseline.

## AI execution and governance

1. Authenticate user and resolve organization from trusted membership context, never from a body-supplied tenant ID.
2. Check organization status, role, agent status, allowed tool, provider policy, monthly/run budget, and rate limits.
3. Resolve provider mode and credential without exposing it to the client.
4. Send only the minimum necessary document content; treat all uploaded content as untrusted input.
5. Validate model output against a strict versioned schema. Reject unknown fields, invalid types, out-of-range values, and low-confidence results.
6. Persist provider/model, prompt-template version, token usage, latency, outcome, and cost estimate without storing API keys or unnecessary raw document text.
7. Run arithmetic and PO/invoice/GRN matching in deterministic Java/Rust code. AI cannot approve payments, alter policy, or bypass human approval.
8. On provider outage, missing key, quota exhaustion, or malformed output, keep the original document and move the job to a recoverable state. Do not silently switch billing modes.

## Document storage and processing

Target flow:
1. Browser requests an upload intent from the authenticated backend.
2. Backend derives organization ID from membership, validates size/type, generates an opaque object key, and returns a short-lived presigned upload URL.
3. Browser uploads directly to a private S3-compatible Neon Object Storage bucket.
4. Backend verifies object existence, size and checksum, then marks metadata uploaded and creates a durable PostgreSQL-backed processing job.
5. Worker extracts embedded PDF text first; OCR/vision/LLM extraction is used only when required and enabled by workspace policy.
6. Normalize fields into a versioned canonical schema; retain page/line provenance and confidence.
7. Deterministic reconciliation produces match/exception results; human approval remains the final control for exceptions and configured high-value actions.

PostgreSQL stores metadata, tenant ownership, object key, checksum, extraction results, job state, audit and usage records. It must not store large file bytes in `BYTEA` for the target architecture. Buckets remain private; downloads use short-lived authorized presigned URLs. Render local disk is never durable storage.

## Durable job behavior

Use PostgreSQL job rows with explicit states, attempts, lease expiry, next-attempt time, idempotency key, and sanitized error code. Claim jobs with transactional row locking (for example `FOR UPDATE SKIP LOCKED`). Redis may signal workers/cache state but must not be the sole durable queue. Add bounded retries and a terminal dead-letter state with admin replay.

## Multi-tenant data model (planned)

Reuse existing tables and migration conventions; do not create duplicate concepts. Expected capabilities:
- organization-scoped provider connections and encrypted credentials
- document object metadata and lifecycle
- durable document-processing jobs and extraction versions
- AI usage ledger and budget counters
- audit events for credential changes, provider selection, AI execution, and approval
- reconciliation exceptions and approval history

Every query and storage operation must be tenant-scoped. Add cross-tenant integration tests for reads, writes, downloads, jobs, provider settings, and usage.

## Rollout phases

- Phase 0: secure approval authorization, immutable approval decisions, remove fictitious seeded activity/connections. (This PR.)
- Phase 1: BYOK/platform/hybrid schema, credential encryption service, provider settings APIs and workspace UI.
- Phase 2: provider adapters, usage/budget enforcement, extraction schema and evaluation tests.
- Phase 3: Neon Object Storage presigned upload/download and backward-compatible migration away from BYTEA.
- Phase 4: durable processing worker, OCR/PDF extraction, AI-assisted normalization, deterministic reconciliation handoff.
- Phase 5: operational assistant, governed tools, reporting, security review and production rollout.

Do not mark a phase complete until migrations, automated tests, tenant-isolation tests, deployment configuration, runbooks, and UI are all verified.
