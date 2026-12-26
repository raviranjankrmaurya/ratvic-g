# RATVIC Infrastructure Architecture

RATVIC separates its transactional Spring Boot control plane and deterministic Rust verification engine from optional containerized AI/document sidecars so the core platform stays reliable on Free-compatible tiers while permitting seamless migration to Private Services or a self-hosted VM later.

## 1. Component Map

| Service | Tech Stack | Role | Default State | Internal Endpoints |
| --- | --- | --- | --- | --- |
| `ratvic-g` (Backend Control Plane) | Java 21 + Spring Boot 3.4.1 | REST API, auth, RBAC, PostgreSQL RLS enforcement, queues, audit ledger, BYOK encryption, health state probes | Always active (`ratvic-g.onrender.com`) | `/api/v1/health/ping`, `/api/v1/health`, `/actuator/health` |
| `ratvic-rust-engine` | Rust + Axum | Fixed-point decimal 2-way/3-way reconciliation & SHA-256 audit digests | Embedded loopback (`127.0.0.1:8081`) or standalone container | `/health`, `/api/v1/reconcile`, `/api/v1/batch-reconcile` |
| `docling-worker` | Python 3.11 + FastAPI + Docling 2.16 | OCR & hybrid PDF layout/table extraction for scanned documents | Env-controlled (`RATVIC_DOCLING_ENABLED`) | `/health/live`, `/health/ready`, `/health`, `/api/v1/extract` |
| `agent-orchestrator` | Python 3.11 + FastAPI + LangGraph 0.2.69 | 12-stage PO-to-Invoice state graph with PostgreSQL `PostgresSaver` checkpoints & mandatory `interrupt()` human approval | Env-controlled (`RATVIC_AGENT_ORCHESTRATOR_ENABLED`) | `/health/live`, `/health/ready`, `/health`, `/api/v1/workflows/reconciliation/*` |
| `litellm-gateway` | LiteLLM Proxy v1.63.11 | Centralized OpenAI/Gemini/Anthropic model proxy with per-request ephemeral BYOK forwarding | Env-controlled (`RATVIC_LITELLM_ENABLED`) | `/health/liveliness`, `/v1/models`, `/v1/chat/completions` |
| Neon PostgreSQL | PostgreSQL 16 + Flyway (`V1`–`V38`) | System of record + fail-closed `FORCE ROW LEVEL SECURITY` + LangGraph checkpoint storage | Active cloud | Private TLS JDBC / `postgresql://` |
| Upstash Redis | Redis | Auth/contact distributed rate limiting (`RateLimitFilter`) | Active cloud | TLS `rediss://` |

## 2. Deployment Modes

```
[Existing Production: Core Only]
  ratvic.in (Vercel) -> ratvic-g (Render + Embedded Rust) -> Neon Postgres + Upstash Redis

[Free-Compatible External Services Mode (`infra/render-free.yaml`)]
  ratvic-g (Render) --(HTTPS + X-Internal-Service-Secret / LITELLM_MASTER_KEY)-->
    - ratvic-agent-orchestrator-free.onrender.com
    - ratvic-litellm-gateway-free.onrender.com
    - ratvic-docling-worker-free.onrender.com (subject to 512 MiB Free RAM limit)

[Future Private Infrastructure Mode (`infra/render-private.yaml` or `infra/docker-compose.yml`)]
  ratvic-g (Render / Container) --(Private Network HTTP / WireGuard / Tailscale)-->
    - docling-worker:8091 (private network only, no public port)
    - agent-orchestrator:8092 (private network only, no public port)
    - litellm-gateway:4000 (private network only, no public port)
```

## 3. Port, Security & Observability Model

- **Dynamic Port Binding:** All three service Dockerfiles honor `${PORT:-<default>}` so identical containers run under Render Free Web Services (`PORT` injected dynamically), Render Private Services, and Docker Compose (`8091`/`8092`/`4000`).
- **Fail-Closed Startup Validation:** `AiStackStartupValidator` validates enabled external service URLs, secrets, and production HTTPS/no-localhost invariants during Spring Boot startup without impacting deployments where optional flags remain `false`.
- **Health State Machine (`AiStackProbeSupport` + `AdminSystemHealthService`):** Distinguishes `HEALTHY`, `DEGRADED`, `DISABLED`, `UNAVAILABLE`, and `MISCONFIGURED` with real latency, `configurationStatus`, `deploymentMode`, `lastSuccessAt`, `lastFailureAt`, and per-service circuit breakers.
- **Correlation & JSON Logging:** Every request assigns/propagates sanitized `X-Correlation-Id` across Spring Boot (`ecs` JSON in `prod`) and Python services (structured JSON logs + disabled public OpenAPI `/docs`).
