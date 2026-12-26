# RATVIC Infrastructure Migration Guide (Free to Private Services / Self-Hosted VM)

## 1. Current Architecture

- `ratvic-g` hosts the Spring Boot control plane on Render with embedded `ratvic-rust-engine` (`127.0.0.1:8081`), connected to Neon PostgreSQL and Upstash Redis.
- Optional AI/document workers (`docling-worker`, `agent-orchestrator`, `litellm-gateway`) default to `RATVIC_*_ENABLED=false` on `ratvic-g`, or run independently via `infra/render-free.yaml` over TLS HTTPS with strict per-service authentication headers.

## 2. Target Private Architecture

Either:
- **Render Private Services (`infra/render-private.yaml`):** `ratvic-docling-worker`, `ratvic-agent-orchestrator`, and `ratvic-litellm-gateway` run on Render's private internal network (`type: pserv`) with no public DNS endpoints.
- **Self-Hosted Private Docker Host / Oracle Ampere ARM64 VM (`infra/docker-compose.yml`):** Services run on `ratvic_private` (`internal: true`) with zero public port exposure, fronted by a private encrypted tunnel (WireGuard / Tailscale / mTLS reverse proxy).

## 3. Required Environment Variables

Configure on existing `ratvic-g` service (never delete existing `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `RATVIC_CREDENTIAL_ENCRYPTION_KEY`, OAuth, or Resend variables):

- `RATVIC_DOCLING_ENABLED=true`
- `RATVIC_DOCLING_URL` (Private target: `http://ratvic-docling-worker:8091` or tunnel TLS URL)
- `RATVIC_DOCLING_INTERNAL_SECRET` (independent 32+ byte secret)
- `RATVIC_AGENT_ORCHESTRATOR_ENABLED=true`
- `RATVIC_AGENT_ORCHESTRATOR_URL` (`http://ratvic-agent-orchestrator:8092` or tunnel TLS URL)
- `RATVIC_AGENT_ORCHESTRATOR_SECRET` (independent 32+ byte secret)
- `RATVIC_LITELLM_ENABLED=true`
- `RATVIC_LITELLM_URL` (`http://ratvic-litellm-gateway:4000` or tunnel TLS URL)
- `RATVIC_LITELLM_MASTER_KEY` (same key configured as `LITELLM_MASTER_KEY` on `litellm-gateway` & `agent-orchestrator`)

## 4. Deployment Prerequisites

- Verify same cloud region between `ratvic-g` and Render Private Services (or low-latency tunnel to private VM).
- Confirm Neon PostgreSQL connection string (`LANGGRAPH_POSTGRES_URI`) allows inbound connections from the new `agent-orchestrator` host with `sslmode=require`.
- Confirm memory allocation: allocate at least `2 GiB` RAM for `docling-worker`, `1 GiB` for `agent-orchestrator`, and `1 GiB` for `litellm-gateway`.

## 5. Networking Requirements

- Never expose ports `8081`, `8091`, `8092`, or `4000` on `0.0.0.0` to the public internet on private VMs.
- Any URL traversing the public internet MUST use `https://` TLS (`AiStackStartupValidator` rejects public plain-HTTP URLs in production mode as `MISCONFIGURED`).
- Single-label internal hostnames (`http://ratvic-docling-worker:8091`, `http://docling-worker:8091`) are permitted over isolated private networks.

## 6. Secret Generation and Rotation

1. Generate independent high-entropy secrets per service (`openssl rand -hex 32`).
2. Never reuse `JWT_SECRET`, `RATVIC_CREDENTIAL_ENCRYPTION_KEY`, `DATABASE_PASSWORD`, or `LITELLM_MASTER_KEY` across unrelated services.
3. Rotation procedure: rotate `RATVIC_DOCLING_INTERNAL_SECRET`, `RATVIC_AGENT_ORCHESTRATOR_SECRET`, or `LITELLM_MASTER_KEY` on the worker first or during a brief maintenance window, then immediately update the corresponding env var on `ratvic-g` and restart.

## 7. Health Verification

Before routing traffic from `ratvic-g`:
- `GET <docling-url>/health/ready` returns `HTTP 200` with `"doclingReady": true, "authConfigured": true`.
- `GET <orchestrator-url>/health/ready` returns `HTTP 200` with `"langgraphCompiled": true, "databaseHealthy": true, "authConfigured": true`.
- `GET <litellm-url>/health/liveliness` returns `HTTP 200` and `GET <litellm-url>/v1/models` with `Authorization: Bearer <LITELLM_MASTER_KEY>` returns `HTTP 200`.

## 8. Integration Testing

1. Trigger **Run Live Probes** (`POST /api/v1/admin/system-config/health-refresh`) in RATVIC Console (`console.ratvic.in`).
2. Confirm `DOCLING_DOCUMENT_WORKER`, `LANGGRAPH_AGENT_ORCHESTRATOR`, and `LITELLM_AI_GATEWAY` all report `HEALTHY` with `configurationStatus: CONFIGURED`.
3. Upload a non-customer test PDF/PNG invoice in a test workspace, run structured extraction, start a LangGraph reconciliation workflow, confirm pause at `AWAITING_HUMAN_APPROVAL`, and verify human approval resume transitions cleanly to `COMPLETED`.

## 9. Traffic Cutover

1. Deploy private services (`infra/render-private.yaml` or `infra/docker-compose.yml`).
2. Keep existing Neon PostgreSQL, Upstash Redis, `ratvic-g`, and Vercel frontends running untouched.
3. Update `RATVIC_DOCLING_URL`, `RATVIC_AGENT_ORCHESTRATOR_URL`, `RATVIC_LITELLM_URL` (and secrets if rotated) on existing `ratvic-g` service.
4. Let `ratvic-g` perform its graceful rolling restart (`server.shutdown: graceful`).
5. Re-run Admin Console live health probes and smoke test extraction/reconciliation.

## 10. Rollback Procedure

- **Instant Feature-Flag Rollback (< 1 minute):** Set `RATVIC_DOCLING_ENABLED=false`, `RATVIC_AGENT_ORCHESTRATOR_ENABLED=false`, or `RATVIC_LITELLM_ENABLED=false` on `ratvic-g` and redeploy/restart. `ratvic-g` continues running with PDFBox text extraction, `CONTROL_PLANE_GUARD` reconciliation workflows, and direct BYOK provider routing.
- **Endpoint Rollback:** Revert `RATVIC_*_URL` and secrets back to the previous working service URLs without touching Neon PostgreSQL schema or customer data (no destructive migrations needed; `agent_workflow_resume_outbox` automatically retries paused resumes once `agent-orchestrator` is reachable).

## 11. Cost Considerations

- **Free / $0 Phase:** Existing `ratvic-g` backend + Neon + Upstash Redis + Vercel frontends keep core reconciliation operational with optional services `DISABLED`, or Free web services deployed selectively via `infra/render-free.yaml` (note cold-start spin-down after 15 min idle and 512 MiB RAM limit).
- **Private Phase:** Render Private Services (`plan: starter` / `standard`) incur monthly per-service fees. Self-hosting via `infra/docker-compose.yml` on an always-free/low-cost private VM consolidates all three sidecars behind one encrypted tunnel.

## 12. ARM64 Deployment Considerations

- `backend/Dockerfile` (`eclipse-temurin:21-jre-alpine`, `rust:1-alpine`, `cloudflared`) and `backend/rust-engine/Dockerfile` (`rust:1-alpine`, `alpine:3.21`) use multi-arch base images compatible with native `linux/arm64` compilation.
- `services/docling-worker` installs `docling==2.16.0` (which pulls PyTorch / ONNX / layout ML wheels) and `services/litellm-gateway` uses `ghcr.io/berriai/litellm:main-v1.63.11-stable`: **ARM64 runtime compatibility MUST be explicitly built and tested on an ARM64 runner (`docker buildx build --platform linux/arm64 ...`) before Oracle Ampere cutover**; do not assume ARM64 parity until verified on the target host.
