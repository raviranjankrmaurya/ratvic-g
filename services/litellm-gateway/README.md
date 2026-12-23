# RATVIC LiteLLM Gateway

Internal OpenAI-compatible AI gateway routing completions, retries, and usage accounting across OpenAI, Gemini, and Anthropic without exposing arbitrary outbound endpoints.

## Security Model
- Runs on the private service network only (`http://litellm-gateway:4000` in Compose).
- Authenticated with `LITELLM_MASTER_KEY`.
- Tenant BYOK secrets stay AES-256-GCM encrypted in PostgreSQL (`ai_provider_credentials`) and are decrypted strictly in `ratvic-backend` memory immediately prior to an outbound call, then forwarded per-request (`api_key` in the authenticated internal payload) with `redact_user_api_key_info: true` and `turn_off_message_logging: true`.
