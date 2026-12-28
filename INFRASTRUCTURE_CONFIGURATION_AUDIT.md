# RATVIC — Infrastructure & Configuration Audit

This document summarizes the verified infrastructure topology, environment profile behavior, health probe accuracy, and configuration prerequisites audited on branch `fix/final-production-readiness` (CI Run [#52138475914](https://github.com/raviranjankrmaurya/ratvic-g/actions/runs/52138475914) at commit `418bdd8ae934e56a3ea4c0c49f1566d709079761`).

---

## 1. Deployment Topologies & Zero-Cost Alignment

| Topology File | Intent | Tier / Notes | Verification Status |
|---|---|---|---|
| `infra/render-free.yaml` | Active zero-cost external AI sidecar option | Defines Render Free (`plan: free`) web services (`ratvic-agent-orchestrator-free`, `ratvic-litellm-gateway-free`, `ratvic-docling-worker-free`) using public `.onrender.com` HTTPS + `X-Internal-Service-Secret` / `LITELLM_MASTER_KEY` and `RATVIC_ENABLE_API_DOCS=false`. Preserves existing `ratvic-g` (`Java 21 + embedded Rust binary`), Neon Postgres, and Upstash Redis untouched. Note: `512 MiB` Free RAM risks OCR OOM on multi-page PDFs, so keep `RATVIC_DOCLING_ENABLED=false` (built-in PDFBox fallback) unless external worker capacity is verified. | Validated YAML/Blueprints in `static-security-audit` & `docs/infrastructure-zero-cost-deployment-guide.md` |
| `infra/render-private.yaml` | Future paid Private Service migration | Uses `type: pserv` (`plan: starter` / `standard`) for private Render networking (`http://ratvic-docling-worker:8091`, etc.). Requires paid Render tier; deferred until scaling beyond Free constraints. | Audited |
| `backend/render.yaml` & `render.yaml` | Root / backend Render blueprints | Include paid `type: pserv` / `plan: starter` service definitions; **do not auto-apply over Free-tier `ratvic-g`** while operating under `$0` constraints. | Audited |
| `docker-compose.yml` & `docker-compose.prod.yml` | Full local & self-hosted containerized stack | Covers `postgres`, `redis`, `clamav`, `rust-engine`, `backend`, `docling-worker`, `agent-orchestrator`, `litellm-gateway`. Fixed `docker-compose.yml` to forward `RATVIC_CREDENTIAL_ENCRYPTION_KEY: ${RATVIC_CREDENTIAL_ENCRYPTION_KEY:-}` cleanly to `backend`. Note: `infra/docker-compose.yml` places `agent-orchestrator` / `litellm-gateway` / `docling-worker` on `ratvic_private` (`internal: true`); self-hosted deployments calling public LLM APIs or external Neon require adding an outbound bridge network. | Validated in `e2e` job via `docker compose ... config --quiet`; all 4 Docker images built cleanly in `docker-builds` |

---

## 2. Profile & Runtime Configuration Findings (Fixed)

1. **`DatabaseUrlEnvironmentPostProcessor` & Redis Health Accuracy (`REDIS_CACHE`):**
   - When `REDIS_URL` is unset, `DatabaseUrlEnvironmentPostProcessor` sets a default `spring.data.redis.url=redis://localhost:6379`.
   - `AdminSystemHealthService.probeRedisCache()` skips dialing `localhost:6379` when `prod` profile is active (`isProductionEnvironment()`) and `REDIS_URL` is missing/loopback, accurately reporting `status = DISABLED`, `configurationStatus = NOT_CONFIGURED`, `deploymentMode = IN_MEMORY_FALLBACK` (single-node Bucket4j in `RateLimitFilter`).
   - Verified in `InfrastructureHealthAndGatewayTest.circuitBreakerAllowsOnlyOneHalfOpenProbeAndProdDiagnosticsAvoidLocalhostRedis`.

2. **Optional AI Client Bean Null-Safety (`AdminSystemHealthService.runSingleHealthProbe`):**
   - Fixed `runSingleHealthProbe(...)` to return `ProbeSnapshot` with `DISABLED` (`NOT_DEPLOYED_DISABLED`) instead of throwing `404` when optional AI client beans (`doclingClient`, `orchestratorClient`, `liteLlmClient`) are null/unwired.
   - Tested in `InfrastructureHealthAndGatewayTest`.

3. **Resend Webhook Secret Diagnostic Accuracy (`EMAIL_PROVIDER_RESEND`):**
   - `probeResend()` checks both `RESEND_API_KEY` and `RESEND_WEBHOOK_SECRET`, reporting `status = DEGRADED` (`configurationStatus = MISSING_WEBHOOK_SECRET`) until both are configured.

4. **Startup Validation Coverage (`AiStackStartupValidator`):**
   - Added `LANGFUSE_PUBLIC_KEY` validation alongside `LANGFUSE_HOST`, `LANGFUSE_SECRET_KEY`, Docling, Agent Orchestrator, LiteLLM, and `JWT_SECRET` in `prod` (`InfrastructureHealthAndGatewayTest`).
   - Confirmed via `ratvic-e2e` Docker Compose startup (`backend` + `rust-engine` + `postgres` + `redis` + `clamav`), returning `{"rustEngineUp":true}` and executing live fixed-point Rust 3-way reconciliation (`"executionMode":"RUST_ENGINE"`).

5. **Flyway Migration Cutover & CORS/Cookies (`application.yml`, `application-prod.yml`, `V40..V42`):**
   - Production enforces `secure: true`, `http-only: true`, `SameSite: Lax` (`COOKIE_DOMAIN=.ratvic.in`), strict origin allow-list (`ratvic.in`, `www.ratvic.in`, `app.ratvic.in`, `console.ratvic.in`, `crm.ratvic.in`), and `AUTH_VERIFY_EMAIL_MX=true`.
   - Flyway migrations `V1..V42` are contiguous and validated against PostgreSQL 16 (`static-security-audit` & `backend`).
   - **Operational Cutover Note (`V40`):** `V40__ai_usage_idempotency_and_reservation.sql` drops `uq_ai_usage_events_org_request_id` without `CONCURRENTLY`; deploy using a single-revision cutover window (do not run pre-V40 instances alongside `V40`).

---

## 3. Production Environment Variables & Secrets Checklist

| Variable | Required In Prod | Purpose / Constraint |
|---|---|---|
| `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | Required | Neon PostgreSQL TLS connection string + credentials (`DatabaseUrlEnvironmentPostProcessor` normalizes JDBC format) |
| `JWT_SECRET` | Required | High-entropy HMAC secret (`>= 32` chars, non-default) for 15-minute access JWTs |
| `RATVIC_CREDENTIAL_ENCRYPTION_KEY` | Required | 32-byte AES-256-GCM key for encrypting tenant & platform BYOK provider keys (replaces legacy naming in UI/compose) |
| `API_PUBLIC_URL` | Required | Public base URL of the Spring Boot backend (`https://ratvic-g.onrender.com`) |
| `RESEND_API_KEY` & `RESEND_WEBHOOK_SECRET` | Required for live mail + webhooks | Both required for `EMAIL_PROVIDER_RESEND = HEALTHY`; webhook verification fails closed (`401`) without `RESEND_WEBHOOK_SECRET` |
| `REDIS_URL` | Recommended | Upstash TLS `rediss://...`; without it, rate limits remain active via per-instance Bucket4j |
| `RATVIC_DOCLING_ENABLED` / `RATVIC_AGENT_ORCHESTRATOR_ENABLED` / `RATVIC_LITELLM_ENABLED` | Optional (`false` on Free `ratvic-g`) | Set `true` only when paired with external HTTPS `RATVIC_*_URL` + shared secrets; do not co-locate ML OCR inside `512 MiB` `ratvic-g` |
| `RATVIC_LANGFUSE_ENABLED`, `LANGFUSE_HOST`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` | Optional | All four validated at startup when `RATVIC_LANGFUSE_ENABLED=true` in `prod` |
| `NEON_OBJECT_STORAGE_ENDPOINT`, `NEON_OBJECT_STORAGE_REGION`, `NEON_OBJECT_STORAGE_BUCKET`, `NEON_OBJECT_STORAGE_ACCESS_KEY`, `NEON_OBJECT_STORAGE_SECRET_KEY` | Required for S3 object uploads | Without credentials, live S3 upload integration tests remain skipped cleanly in CI (`2 skipped`) |
| `VITE_GA4_MEASUREMENT_ID` | Optional | Public analytics (consent-gated & deduplicated) |

---

## 4. Infrastructure Verification Summary (`CI Run #52138475914`)

- **`rust-engine`:** `15 passed; 0 failed; 0 ignored` (`cargo test`), release binary built cleanly (`1m5s`).
- **`python-agent-services`:** `agent-orchestrator` `10 passed, 1 warning in 1.10s` against live PostgreSQL 16 container; `docling-worker` `10 passed, 1 warning in 0.31s` (`34s`).
- **`docker-builds`:** All 4 runtime Docker images built from `Dockerfile` without errors (`4m53s`).
- **`e2e` Stack (`5m22s`):** Verified live multi-container startup (`postgres`, `redis`, `rust-engine`, `backend`), Rust Engine calculation endpoint (`"executionMode":"RUST_ENGINE"`), ClamAV EICAR signature detection, Lighthouse Desktop (`100/100/100/100`, LCP `0.5 s`, CLS `0.036`), Lighthouse Mobile (`94/100/100/100`, LCP `2.9 s`, CLS `0.058`, TBT `70 ms`), and `36` Playwright checks (`32.4s`, `1440x900` and `390x844`).
