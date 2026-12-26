# RATVIC Environment Variables Reference

Never commit real secrets, API keys, JWT signing keys, or database passwords into source control. Copy templates from [config/service-config.example.env](../config/service-config.example.env).

## 1. Spring Boot Backend (`ratvic-g`) External Service Variables

| Variable | Default (Local Dev Only) | Purpose | Production Requirement |
| --- | --- | --- | --- |
| `RATVIC_DOCLING_ENABLED` | `false` | Enables Docling worker routing & `/health` probes | `false` if omitted, `true` when deployed |
| `RATVIC_DOCLING_URL` | `http://localhost:8091` | Base URL of Docling worker | Required when enabled; never `localhost`; must use `https://` if public |
| `RATVIC_DOCLING_INTERNAL_SECRET` | *(empty)* | Shared header secret (`X-Internal-Service-Secret`) | Mandatory non-empty 32+ byte secret when enabled |
| `RATVIC_DOCLING_TIMEOUT_MS` | `20000` | Read timeout for Docling extraction | Recommended `20000`–`45000` |
| `RATVIC_DOCLING_MAX_RETRIES` | `2` | Bounded retries on connect/`5xx` | `1`–`3` (enforced bounded) |
| `RATVIC_DOCLING_MAX_FILE_BYTES` | `12582912` | Max upload payload forwarded to Docling (12 MiB) | Matches `docling-worker` limit |
| `RATVIC_AGENT_ORCHESTRATOR_ENABLED` | `false` | Enables LangGraph state-graph orchestrator | `false` if omitted, `true` when deployed |
| `RATVIC_AGENT_ORCHESTRATOR_URL` | `http://localhost:8092` | Base URL of LangGraph orchestrator | Required when enabled; never `localhost`; must use `https://` if public |
| `RATVIC_AGENT_ORCHESTRATOR_SECRET` | *(empty)* | Shared header secret (`X-Internal-Service-Secret`) | Mandatory non-empty 32+ byte secret when enabled |
| `RATVIC_AGENT_ORCHESTRATOR_TIMEOUT_MS` | `30000` | Read timeout for graph execution/resume | Recommended `30000` |
| `RATVIC_AGENT_ORCHESTRATOR_MAX_RETRIES` | `2` | Bounded retries on idempotent run/resume/`health` | `1`–`3` (enforced bounded) |
| `RATVIC_LITELLM_ENABLED` | `false` | Enables LiteLLM gateway routing | `false` if omitted, `true` when deployed |
| `RATVIC_LITELLM_URL` | `http://localhost:4000` | Base URL of LiteLLM gateway | Required when enabled; never `localhost`; must use `https://` if public |
| `RATVIC_LITELLM_MASTER_KEY` *(or `LITELLM_MASTER_KEY`)* | *(empty)* | Bearer token authenticating internal backend -> LiteLLM requests | Mandatory non-empty secret matching `litellm-gateway` |
| `RATVIC_LITELLM_FALLBACK_MODEL` | *(empty)* | Optional platform fallback model identifier | Non-secret model identifier |

## 2. Sidecar Service Variables

| Variable | Service(s) | Purpose |
| --- | --- | --- |
| `PORT` | `docling-worker`, `agent-orchestrator`, `litellm-gateway`, `rust-engine` | Dynamic port binding (`8091`/`8092`/`4000`/`8081` local & private; injected by Render on Free Web Services) |
| `LANGGRAPH_POSTGRES_URI` | `agent-orchestrator` | Durable PostgreSQL `PostgresSaver` checkpoint URI (fails closed if missing) |
| `LITELLM_MASTER_KEY` | `litellm-gateway`, `agent-orchestrator` | LiteLLM gateway master key (fails closed if absent) |
| `RATVIC_ENABLE_API_DOCS` | `docling-worker`, `agent-orchestrator` | Set `"false"` (default) to disable public `/docs`, `/redoc`, `/openapi.json` |
| `RATVIC_RATE_LIMIT_RPM` | `docling-worker` (`120`), `agent-orchestrator` (`240`) | Per-worker in-memory sliding-window RPM throttle |
