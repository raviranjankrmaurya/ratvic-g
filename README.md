# RATVIC (`ratvic.in`) — Enterprise AI & Automation Platform

**RATVIC — Governed AI Operations Infrastructure** | *Build. Integrate. Automate. Govern.*

## Monorepo Layout

- **`frontend/`** — Public corporate website (`ratvic.in` / `ratvic.com`) + Auth/OTP/Onboarding (Vercel root: `frontend`).
- **`apps/customer-app/`** — Customer operations workspace (`app.ratvic.in`, port `5174`).
- **`apps/admin-console/`** — Internal governance & administration console (`console.ratvic.in`, port `5175`).
- **`apps/crm/`** — Internal CRM & Resend email marketing (`crm.ratvic.in`, port `5176`).
- **`packages/`** — Shared `design-tokens`, `types`, `validation`, `api-client`, and 32-component `ui` library.
- **`backend/`** — Java 21 Spring Boot modular monolith, Flyway `V1`–`V34` + PostgreSQL RLS, JUnit 5 + Testcontainers.
- **`backend/rust-engine/`** — Rust + Axum + `rust_decimal` + SHA-256 deterministic reconciliation & AI policy engine.
- **`services/`** — Python FastAPI sidecars & AI gateway (`docling-worker`, `agent-orchestrator` with LangGraph `PostgresSaver`, `litellm-gateway`).
- **`docs/`** — [ARCHITECTURE.md](docs/ARCHITECTURE.md), [DEPLOYMENT.md](docs/DEPLOYMENT.md), [SECURITY.md](docs/SECURITY.md).
- **`assets/IMAGE_MANIFEST.md`** — Visual asset registry for all `.webp` images in `frontend/public/assets/images/`.

## Verification Commands

```bash
# 1. Build all frontend apps
for app in frontend apps/customer-app apps/admin-console apps/crm; do
  (cd "$app" && npm install && npm run build)
done

# 2. Rust deterministic engine
cd backend/rust-engine && cargo test && cargo build --release

# 3. Spring Boot + Testcontainers (requires Docker)
cd backend && mvn test

# 4. Full stack + Playwright E2E
docker compose up --build -d
cd frontend && npm run test:e2e
```
