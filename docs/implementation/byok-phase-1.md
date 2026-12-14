# BYOK Phase 1 — tenant-scoped encrypted credential storage

## Delivered in this phase
- Workspace-scoped BYOK credential record with a unique organization constraint.
- OWNER/ADMIN-only read, save and disconnect endpoints:
  - GET `/api/v1/app/ai-settings`
  - PUT `/api/v1/app/ai-settings/byok`
  - DELETE `/api/v1/app/ai-settings`
- AES-256-GCM encryption with a fresh 96-bit nonce per write and versioned envelope format (`v1`).
- Safe response contains provider/model/status/fingerprint only. The API key and ciphertext are never returned.
- PostgreSQL RLS policy requires the organization context to match on reads and writes.
- Missing or invalid master encryption key fails closed; non-AI app functions remain usable.
- Supported provider identifiers: OPENAI, GEMINI, ANTHROPIC, OPENAI_COMPATIBLE.

## Render configuration
Add `RATVIC_CREDENTIAL_ENCRYPTION_KEY` as a Render secret. Generate a random 32-byte key and Base64-encode it locally. Do not commit or share it in chat. The backend property is `ratvic.ai.credential-encryption-key`.

## API examples

Save:
```http
PUT /api/v1/app/ai-settings/byok
Content-Type: application/json

{"provider":"GEMINI","model":"gemini-2.5-flash","apiKey":"<secret>"}
```

Read returns metadata only:
```json
{"mode":"BYOK","configured":true,"provider":"GEMINI","model":"gemini-2.5-flash","status":"STORED_UNVERIFIED","keyFingerprint":"..."}
```

Disconnect:
```http
DELETE /api/v1/app/ai-settings
```

## Explicit limitations
- This phase stores and protects credentials; it does not call provider APIs or claim the key is valid.
- Provider verification, execution adapters, usage metering, budget enforcement, and customer settings UI are subsequent phases.
- The API key is accepted only by the backend over HTTPS. Never store it in browser localStorage, analytics, logs, or client-side environment variables.
- Key rotation/re-encryption tooling and external KMS integration remain production hardening work.
