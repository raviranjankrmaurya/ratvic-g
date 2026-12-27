# RATVIC Zero-Cost & Free-Tier Deployment Guide

**Goal:** Operate RATVIC cleanly using Render Free Web Services + Neon PostgreSQL + Upstash Redis + Vercel + Cloudflare with **$0 additional cloud billing**, while cleanly separating constraints and future private-network migration (`infra/render-private.yaml` / `infra/docker-compose.yml`).

---

## 1. Existing Zero-Cost Core Infrastructure (`$0/month`)

| Component | Host | Tier | Status | Notes |
|---|---|---|---|---|
| **Control Plane + Rust Engine** | Render (`ratvic-g`) | Free Web Service (512 MiB RAM) | Active | `backend/start.sh` embeds `ratvic-rust-engine` (`127.0.0.1:8081`) alongside JVM (`-XX:MaxRAMPercentage=55.0`). |
| **PostgreSQL Database** | Neon | Free Tier | Active | Stores core schema, Flyway (`V1`–`V39`), FORCE RLS tenant policies, and optional LangGraph checkpoints. |
| **Rate-Limit Cache** | Upstash Redis | Free Tier | Active | TLS `rediss://` URL for distributed rate limiting with automatic Bucket4j fallback. |
| **Frontends (Public, App, CRM, Console)** | Vercel | Hobby | Active | Static CDN builds + `/api/*` rewrites to `https://ratvic-g.onrender.com/api/$1`. |
| **Transactional Email** | Resend | Free Tier | Active | Requires `RESEND_API_KEY` + verified `RESEND_WEBHOOK_SECRET` (fail-closed webhook verification). |

---

## 2. Why Combining All 3 Python AI Services Into `ratvic-g` (512 MiB) Is NOT Safe

- `ratvic-g` already runs Java 21 Spring Boot + compiled Rust reconciliation binary inside **512 MiB RAM**.
- Adding `litellm-gateway` (~180–260 MiB), `agent-orchestrator` (~140–220 MiB), and `docling-worker` (PyTorch CPU + Docling OCR weights: ~600–1500+ MiB under PDF parsing) inside the same container **will trigger Linux OOM kills (`SIGKILL`)**, taking down authentication, API requests, and Rust financial verification.
- Even combining Python services together without separating `docling-worker` fails under heavy PDF OCR bursts.

---

## 3. Free-Compatible Options Without a Credit Card

1. **Option A — Core Platform Only (`RATVIC_*_ENABLED=false`, $0 extra, highest stability):**
   - Document extraction automatically uses built-in **PDFBox text extraction** on `ratvic-g`.
   - Agent workflows execute via `CONTROL_PLANE_GUARD` deterministic mode with mandatory human approval gates.
   - AI requests route directly over HTTPS (`DIRECT` mode) from `ratvic-g` to OpenAI, Gemini, Anthropic, or verified OpenAI-compatible endpoints using tenant/admin AES-256-GCM BYOK credentials.
   - System & Health honestly reports the 3 external sidecars as `DISABLED` (`DISABLED_BY_FLAG`).
2. **Option B — Separate Render Free Web Services (`infra/render-free.yaml`, $0 on accounts allowing free web services):**
   - Deploy `ratvic-agent-orchestrator-free`, `ratvic-litellm-gateway-free`, and optionally `ratvic-docling-worker-free` independently over `https://<service>.onrender.com` with:
     - `RATVIC_ENABLE_API_DOCS=false`
     - Strict `X-Internal-Service-Secret` / `LITELLM_MASTER_KEY` authentication
     - Exact matching secrets on `ratvic-g`:
       - `RATVIC_AGENT_ORCHESTRATOR_ENABLED=true`, `RATVIC_AGENT_ORCHESTRATOR_URL=https://...`
       - `RATVIC_LITELLM_ENABLED=true`, `RATVIC_LITELLM_URL=https://...`
       - `RATVIC_DOCLING_ENABLED=true`, `RATVIC_DOCLING_URL=https://...`
   - **Limitations on Render Free Web Services:**
     - **Cold starts (20–60s spin-up)** after 15 minutes idle can exceed `20s`/`30s` default request timeouts on the first cold call.
     - **512 MiB RAM cap on `docling-worker`**: simple text/image documents fit; large multi-page OCR scans can still hit 512 MiB OOM. Keep `RATVIC_DOCLING_MAX_PAGES` conservative (e.g., `10–20`) on free containers or keep `RATVIC_DOCLING_ENABLED=false` until a 2 GiB+ host is used.
3. **Option C — Local Full Stack via Docker Compose (`docker-compose.yml --profile agent-factory`):**
   - Zero cloud cost for full local verification of Docling + LangGraph + LiteLLM + Postgres + Redis + Rust + ClamAV.

---

## 4. Future Private Migration (Config-Only Cutover)

When ready to move to Render Private Services (`infra/render-private.yaml`) or a private VM (`infra/docker-compose.yml` + WireGuard/Tailscale):
- No code rewrites are required — update only environment variables (`RATVIC_*_URL` and secrets) on `ratvic-g`.
