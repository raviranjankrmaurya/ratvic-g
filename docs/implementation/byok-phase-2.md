# BYOK Phase 2 — Provider verification and execution gateway

## Implemented
- Server-side provider calls for OpenAI Chat Completions, Gemini generateContent, and Anthropic Messages.
- POST /api/v1/app/ai-settings/verify performs a small verification request using the workspace's saved BYOK key. The stored status changes to ACTIVE only after a non-empty provider response.
- POST /api/v1/app/ai-settings/complete executes a bounded text request only when the saved key is ACTIVE.
- Both routes resolve the signed-in user's selected workspace and require OWNER/ADMIN membership.
- Provider keys are decrypted only in the backend and sent in provider-specific authorization headers. They are never returned in API responses.
- Prompt length is capped at 12,000 characters; output is capped at 1,024 tokens; provider connect/read timeouts are bounded.
- Provider error bodies are not forwarded to clients. Authentication failures, rate limits, provider outages and timeouts map to sanitized error codes.
- No automatic switch to RATVIC platform credits or another provider occurs.

## Explicit limitations
- This is a BYOK text gateway, not yet the invoice/PO extraction pipeline.
- OPENAI_COMPATIBLE credentials can be stored but execution is intentionally disabled until endpoint allowlisting and SSRF protections are implemented.
- This phase does not implement usage metering, platform credits, hybrid routing, streaming, document uploads, OCR, structured extraction, or a customer-facing AI settings UI.
- The completion endpoint is currently OWNER/ADMIN only. Role-specific workflow permissions should be designed before enabling it for operators.
- Provider availability and model access depend on the customer's provider account and selected model.

## Endpoints
- POST /api/v1/app/ai-settings/verify — no body; verifies saved credential.
- POST /api/v1/app/ai-settings/complete — JSON body with prompt and optional maxOutputTokens (1–1024).

Configure RATVIC_CREDENTIAL_ENCRYPTION_KEY on the backend service before storing or using BYOK keys.
