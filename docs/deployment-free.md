# Deploying Optional AI Services on Free-Compatible Infrastructure

Use [infra/render-free.yaml](../infra/render-free.yaml) when adding standalone Free-tier containers alongside the existing `ratvic-g` backend without creating paid Render Private Services.

## Important Safety & Limitations

1. **Preserve `ratvic-g`:** `infra/render-free.yaml` intentionally omits `ratvic-g`, PostgreSQL, and Redis so importing or applying it never touches your running backend or databases.
2. **Public HTTPS + Mandatory Service Auth:** Render Free services (`type: web`, `plan: free`) have `.onrender.com` public endpoints. Always configure `https://` URLs in `ratvic-g` (plain HTTP to public hosts in production is rejected by `AiStackStartupValidator`) and set unique 32+ byte secrets for `RATVIC_DOCLING_INTERNAL_SECRET`, `RATVIC_AGENT_ORCHESTRATOR_SECRET`, and `LITELLM_MASTER_KEY`.
3. **Free-Tier Sleep & 512 MiB Memory Limit:**
   - Render Free instances spin down after 15 minutes of inactivity (`AiStackProbeSupport` uses 2 retries / bounded timeouts to ride out short wakeups, or surfaces `UNAVAILABLE` accurately until awake).
   - `ratvic-agent-orchestrator-free` and `ratvic-litellm-gateway-free` fit comfortably in 512 MiB RAM.
   - `ratvic-docling-worker-free` loads Docling/PyTorch layout dependencies that can exceed 512 MiB on heavy multi-page scanned PDFs. If Docling hits Render Free memory caps, keep `RATVIC_DOCLING_ENABLED=false` (PDFBox fast-path continues working) or host `docling-worker` on a 2 GiB+ container/VM later.

## Steps

1. Deploy `infra/render-free.yaml` (or create individual Free Web Services from `services/agent-orchestrator/Dockerfile`, `services/litellm-gateway/Dockerfile`, `services/docling-worker/Dockerfile`).
2. Populate secrets in the Render dashboard using placeholders from [config/service-config.example.env](../config/service-config.example.env).
3. On existing `ratvic-g` service, set `RATVIC_*_ENABLED=true`, the `https://...onrender.com` URLs, and matching secrets.
4. Click **Run Live Probes** in `console.ratvic.in` -> **System Configuration**.
