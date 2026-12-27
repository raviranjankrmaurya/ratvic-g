# RATVIC — Infrastructure & Configuration Audit

This document summarizes the verified infrastructure topology, environment profile behavior, health probe accuracy, and configuration prerequisites audited on branch `fix/final-production-readiness` (CI Run [#52121773599](https://github.com/raviranjankrmaurya/ratvic-g/actions/runs/52121773599)).

---

## 1. Deployment Topologies & Zero-Cost Alignment

| Topology File | Intent | Tier / Notes | CI Status |
|---|---|---|---|
| `infra/render-free.yaml` | Active zero-cost external AI sidecar option | Defines Render Free (`plan: free`) web services (`ratvic-agent-orchestrator-free`, `ratvic-litellm-gateway-free`, `ratvic-docling-worker-free`) using public `.onrender.com` TLS + `X-Internal-Service-Secret` / `LITELLM_MASTER_KEY` and `RATVIC_ENABLE_API_DOCS=false`. Preserves existing `ratvic-g` (`Java 21 + embedded Rust binary`), Neon Postgres, and Upstash Redis untouched. | Validated YAML/Blueprints in `static-security-audit` & `docs/infrastructure-zero-cost-deployment-guide.md` |
| `infra/render-private.yaml` | Future paid Private Service migration | Uses `type: pserv` (`plan: starter` / `standard`) for private Render networking (`http://ratvic-docling-worker:8091`, etc.). Intended strictly for post-Free upgrade via env vars only — zero code rewrite needed. | Audited |
| `render.yaml` | Root Render blueprint | Contains paid `type: pserv` / full multi-service definitions; **do not auto-apply over Free-tier `ratvic-g`** while operating on `$0` constraint. | Audited |
| `docker-compose.yml` & `docker-compose.prod.yml` | Full local & self-hosted containerized stack | Covers `postgres`, `redis`, `clamav`, `rust-engine`, `backend`, `docling-worker`, `agent-orchestrator`, `litellm-gateway`. | Validated in `e2e` job via `docker compose ... config --quiet` across all profiles; all 4 Docker images built cleanly in `docker-builds` |

---

## 2. Profile & Runtime Configuration Findings (Fixed)

1. **`DatabaseUrlEnvironmentPostProcessor` & Redis Health Accuracy (`REDIS_CACHE`):**
   - When `REDIS_URL` is unset, `DatabaseUrlEnvironmentPostProcessor` populates a default `spring.data.redis.url=redis://localhost:6379`.
   - Previously, `AdminSystemHealthService.probeRedisCache()` could still dial `localhost:6379` in `prod` if `RedisConnectionFactory` was auto-configured, producing misleading local connection errors.
   - **Fix Verified:** `probeRedisCache()` now detects missing/loopback `REDIS_URL` when `prod` profile is active (`isProductionEnvironment()`), short-circuits without dialing `localhost:6379`, and reports `status = DISABLED`, `configurationStatus = NOT_CONFIGURED`, `deploymentMode = IN_MEMORY_FALLBACK`, reflecting actual single-node Bucket4j behavior in `RateLimitFilter`.
   - Tested in `InfrastructureHealthAndGatewayTest.circuitBreakerAllowsOnlyOneHalfOpenProbeAndProdDiagnosticsAvoidLocalhostRedis`.

2. **Resend Webhook Secret Diagnostic Accuracy (`EMAIL_PROVIDER_RESEND`):**
   - Previously, `probeResend()` could report `HEALTHY` if `RESEND_API_KEY` was present even when `RESEND_WEBHOOK_SECRET` was missing (causing all incoming webhooks to reject with `401` under fail-closed verification).
   - **Fix Verified:** `probeResend()` now checks `webhookReady = StringUtils.hasText(properties.getResend().getWebhookSecret())` and reports `status = DEGRADED` (`configurationStatus = MISSING_WEBHOOK_SECRET`) until both keys are set.

3. **Startup Validation Coverage (`AiStackStartupValidator`):**
   - Added Langfuse telemetry enabled/config verification alongside Docling, Agent Orchestrator, and LiteLLM during production startup.
   - Confirmed via `ratvic-e2e` Docker Compose startup (`backend` + `rust-engine` + `postgres` + `redis` + `clamav`), returning `{"rustEngineUp":true}` and executing live fixed-point Rust 3-way reconciliation (`"executionMode":"RUST_ENGINE"`).

4. **CORS, Cookie & Database Profiles (`application.yml`, `application-prod.yml`, `application-staging.yml`):**
   - Production enforces `secure: true`, `http-only: true`, `SameSite: Lax` (`COOKIE_DOMAIN=.ratvic.in`), strict origin allow-list (`ratvic.in`, `www.ratvic.in`, `app.ratvic.in`, `console.ratvic.in`, `crm.ratvic.in`), and `AUTH_VERIFY_EMAIL_MX=true`.
   - Flyway migrations `V1` through `V42` are strictly contiguous and validated cleanly against PostgreSQL 16 in CI (`static-security-audit` & `backend`).

---

## 3. Production Environment Variables & Secrets Checklist

| Variable | Required In Prod | Purpose / Constraint |
|---|---|---|
| `DATABASE_URL` | Required | Neon PostgreSQL TLS connection string (`jdbc:postgresql://...` normalized by `DatabaseUrlEnvironmentPostProcessor`) |
| `JWT_SECRET` | Required | High-entropy HMAC secret for 15-minute access JWTs |
| `AI_CREDENTIAL_ENCRYPTION_KEY` | Required | 32-byte AES-256-GCM key for encrypting tenant & platform BYOK provider keys |
| `RESEND_API_KEY` & `RESEND_WEBHOOK_SECRET` | Required for live mail + webhooks | Both required for `EMAIL_PROVIDER_RESEND = HEALTHY`; webhook verification fails closed without `RESEND_WEBHOOK_SECRET` |
| `REDIS_URL` | Recommended | Upstash TLS `rediss://...`; without it, rate limits remain active via per-instance Bucket4j |
| `RATVIC_DOCLING_ENABLED` / `RATVIC_AGENT_ORCHESTRATOR_ENABLED` / `RATVIC_LITELLM_ENABLED` | Optional (`false` on Free `ratvic-g`) | Set `true` only when paired with external `RATVIC_*_URL` + shared secrets; do not co-locate ML OCR inside `512 MiB` `ratvic-g` |
| `RATVIC_NEON_STORAGE_*` | Required for S3 object uploads | Without credentials, live S3 upload integration tests remain skipped cleanly |
| `VITE_GA4_MEASUREMENT_ID` | Optional | Public analytics (consent-gated & deduplicated) |

---

## 4. Infrastructure Verification Summary (`CI Run #52121773599`)

- **`rust-engine`:** `15 passed; 0 failed` (`cargo test`), release binary built cleanly.
- **`python-agent-services`:** `agent-orchestrator` `10 passed` against live PostgreSQL 16 container; `docling-worker` `10 passed` (bounded uploads & fail-closed secret checks).
- **`docker-builds`:** All 4 runtime Docker images built from `Dockerfile` without errors.
- **`e2e` Stack:** Verified live multi-container startup (`postgres`, `redis`, `rust-engine`, `backend`), Rust Engine calculation endpoint (`RUST_ENGINE`), ClamAV EICAR signature quarantine (`exit 1`), Lighthouse Desktop (`100/100/100/100`), Lighthouse Mobile (`96/100/100/100`), and `36` Playwright checks (`1440x900` and `390x844`).
