# Deploying AI Infrastructure on Private Networks

Two private deployment paths exist for future production scale, reusing the **exact same Dockerfiles and environment contracts**:

## Option A: Render Private Services ([infra/render-private.yaml](../infra/render-private.yaml))

- Provisions `ratvic-docling-worker` (`standard`), `ratvic-agent-orchestrator` (`starter`), `ratvic-litellm-gateway` (`starter`), and optional `ratvic-rust-engine` (`starter`) as `type: pserv` inside Render's private network in the same region as `ratvic-g`.
- Set on `ratvic-g`:
  - `RATVIC_DOCLING_URL=http://ratvic-docling-worker:8091`
  - `RATVIC_AGENT_ORCHESTRATOR_URL=http://ratvic-agent-orchestrator:8092`
  - `RATVIC_LITELLM_URL=http://ratvic-litellm-gateway:4000`
  - Plus matching `RATVIC_DOCLING_INTERNAL_SECRET`, `RATVIC_AGENT_ORCHESTRATOR_SECRET`, and `RATVIC_LITELLM_MASTER_KEY`.

## Option B: Self-Hosted Private Docker Host / VM ([infra/docker-compose.yml](../infra/docker-compose.yml))

1. Provision a private Linux VM (e.g., 4+ vCPU / 8 GiB RAM, firewall blocking inbound ports `4000`, `8081`, `8091`, `8092` publicly).
2. Create an env file from [config/service-config.example.env](../config/service-config.example.env) with strong generated secrets and `LANGGRAPH_POSTGRES_URI` pointing to Neon PostgreSQL (`sslmode=require`).
3. Validate & start internal services:
   ```bash
   docker compose -f infra/docker-compose.yml config --quiet
   docker compose -f infra/docker-compose.yml up -d --build
   ```
4. Connect `ratvic-g` to the private VM over an encrypted tunnel / mTLS ingress proxy with TLS `https://` URLs and verify `/api/v1/admin/system-config/health-refresh` reports `HEALTHY`.
