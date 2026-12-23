# RATVIC — Infrastructure Health & Agent Factory Root-Cause Report

**Scope:** `DOCLING_DOCUMENT_WORKER`, `LANGGRAPH_AGENT_ORCHESTRATOR`, `LITELLM_AI_GATEWAY`  
**Target Environment:** `ratvic-g` Spring Boot Backend + RATVIC Admin Console (`console.ratvic.in`)  
**Branch:** `fix/agent-factory-infra-health-remediation`

---

## 1. Executive Root-Cause Summary

Production Admin Console health telemetry reported `SPRING_BACKEND_API`, `POSTGRES_DATABASE`, `POSTGRES_RLS`, `RUST_RECONCILIATION_ENGINE`, `REDIS_CACHE`, and `EMAIL_PROVIDER_RESEND` as operational while reporting `DOCLING_DOCUMENT_WORKER`, `LANGGRAPH_AGENT_ORCHESTRATOR`, and `LITELLM_AI_GATEWAY` as `DISABLED` (surfaced in `SystemConfigPage` under `DEGRADED` with `"Docling/Agent/LiteLLM status: DISABLED"` and on `AgentsPage` stack telemetry as `DISABLED`).

The root causes span **four interacting defects**, verified directly from repository source and deployment configuration:

1. **Missing Production Service Deployment Definitions:**
   - `backend/Dockerfile` compiles and embeds `ratvic-rust-engine` alongside `app.jar`, and `backend/start.sh` launches Rust on loopback `127.0.0.1:8081`. PostgreSQL (Neon), Redis (Upstash), and Resend are external managed cloud services wired by environment variables.
   - By contrast, `services/docling-worker`, `services/agent-orchestrator`, and `services/litellm-gateway` are separate Python/container microservices gated behind `profiles: ["agent-factory"]` in `docker-compose.yml`. No `render.yaml` Blueprint existed in the repository to provision these three sidecars on Render.
2. **Feature Flags Disabled & Localhost Defaults in `application.yml`:**
   - `backend/src/main/resources/application.yml` defaulted all three components to:
     - `RATVIC_DOCLING_ENABLED=false`, `RATVIC_DOCLING_URL=http://localhost:8091`, empty `RATVIC_DOCLING_INTERNAL_SECRET`
     - `RATVIC_AGENT_ORCHESTRATOR_ENABLED=false`, `RATVIC_AGENT_ORCHESTRATOR_URL=http://localhost:8092`, empty `RATVIC_AGENT_ORCHESTRATOR_SECRET`
     - `RATVIC_LITELLM_ENABLED=false`, `RATVIC_LITELLM_URL=http://localhost:4000`, empty `RATVIC_LITELLM_MASTER_KEY`
   - Because nothing listens on `8091`, `8092`, or `4000` inside the Render Spring Boot container, **localhost URLs are invalid in production**.
   - Additionally, LiteLLM's Compose/gateway env name (`LITELLM_MASTER_KEY`) differed from Spring Boot's primary env name (`RATVIC_LITELLM_MASTER_KEY`).
3. **Coarse Health Probe Mapping & Lack of Config/Readiness Verification (`AdminSystemHealthService` + Java Clients):**
   - `DoclingClient.health()`, `AgentOrchestratorClient.health()`, and `LiteLlmGatewayClient.health()` short-circuited with `"DISABLED"` when flags were `false`, measured `0L` latency unconditionally in `AdminSystemHealthService`, did not flag missing secrets or production `localhost` URLs as `MISCONFIGURED`, and did not verify deep readiness (`doclingReady`, `langgraphCompiled`, checkpointer DB connectivity, or LiteLLM master-key auth via `/v1/models`).
   - `AdminSystemHealthService.runHealthProbes()` collapsed `"DISABLED"` into `"DEGRADED"` (`"Docling worker status: DISABLED"`), while `AdminPrimitives.tsx` lacked distinct `DISABLED`, `UNAVAILABLE`, and `MISCONFIGURED` states and `SystemConfigPage.tsx` omitted `lastSuccessAt`, `configurationStatus`, and `deploymentMode`.
4. **Component-Level Hardening Gaps Fixed Alongside Health Telemetry:**
   - **Docling:** `DoclingDocumentExtractor._detect_ocr_usage` unconditionally returned `True`; `StructuredDocumentExtractionService` could accept placeholder tokens (`"N/A"`, `"null"`, `"unknown"`), and `StructuredDocumentReviewService.approve` defaulted omitted `taxAmount` to `"0.00"`; `DoclingClient.extract` lacked bounded retries on transient `ResourceAccessException`/`5xx`.
   - **LangGraph:** `/health` did not execute a PostgreSQL checkpointer connectivity `SELECT 1` ping (`databaseHealthy`); `ReconciliationAgentGraph.run` did not explicitly reject `require_human_approval=False` or non-positive `max_spend_per_run_usd` or `"MISSING"` total amounts; `_optional_litellm_explanation` ignored request-level `policy.litellm_enabled` / `litellm_model`.
   - **LiteLLM:** `AiProviderGatewayService` persisted `maxRequestsPerMinute`, `dailyBudgetUsd`, `preferredModel`, and `fallbackModel` on `ai_gateway_policies`, yet did not enforce RPM/daily spend limits or fallback routing on transient upstream failures.

---

## 2. Implemented Health State Machine

All probes via `AiStackProbeSupport` + `AdminSystemHealthService` now report truthful, real-time states:

| State | Trigger Condition | Persisted `lastSuccessAt` / `lastFailureAt` |
| --- | --- | --- |
| `DISABLED` | Service feature flag (`RATVIC_*_ENABLED`) is `false` | Leaves prior timestamps intact (not counted as outage) |
| `MISCONFIGURED` | Enabled, but missing required secret/master key, invalid URL, `localhost` URL in production mode (`COOKIE_SECURE=true` / `prod` profile), remote `authConfigured=false`, or HTTP `401`/`403` | Updates `lastFailureAt` |
| `UNAVAILABLE` | Enabled & validly configured, but TCP connect timeout, connection refused, or HTTP `5xx` from `/health` | Updates `lastFailureAt` |
| `DEGRADED` | `/health` responds `200`, but runtime is partially ready (`doclingReady=false`, LangGraph `databaseHealthy=false` or `langgraphCompiled=false`, or LiteLLM `configuredModelRoutes=0` / `/v1/models` 5xx) | Updates `lastFailureAt` |
| `HEALTHY` | Enabled, validly configured, authenticated, and full runtime readiness verified with measured `latencyMs` | Updates `lastSuccessAt` |

---

## 3. Required Production Environment Variables (`render.yaml`)

Deploy all four services defined in `render.yaml` (`ratvic-backend`, `ratvic-docling-worker`, `ratvic-agent-orchestrator`, `ratvic-litellm-gateway`) in the same Render private network region and configure:

- **Shared Secrets (`sync: false` in Render Dashboard):**
  - `RATVIC_DOCLING_INTERNAL_SECRET` (identical across `ratvic-backend` and `ratvic-docling-worker`)
  - `RATVIC_AGENT_ORCHESTRATOR_SECRET` (identical across `ratvic-backend` and `ratvic-agent-orchestrator`)
  - `LITELLM_MASTER_KEY` / `RATVIC_LITELLM_MASTER_KEY` (identical across `ratvic-backend`, `ratvic-litellm-gateway`, and `ratvic-agent-orchestrator`)
  - `LANGGRAPH_POSTGRES_URI` (PostgreSQL URI for `ratvic-agent-orchestrator`)
- **Backend Service Flags & Private URLs (`ratvic-backend`):**
  - `RATVIC_DOCLING_ENABLED=true`, `RATVIC_DOCLING_URL=http://ratvic-docling-worker:8091`
  - `RATVIC_AGENT_ORCHESTRATOR_ENABLED=true`, `RATVIC_AGENT_ORCHESTRATOR_URL=http://ratvic-agent-orchestrator:8092`
  - `RATVIC_LITELLM_ENABLED=true`, `RATVIC_LITELLM_URL=http://ratvic-litellm-gateway:4000`
