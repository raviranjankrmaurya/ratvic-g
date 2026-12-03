# RATVIC (`ratvic.in`) — Enterprise AI & Automation Platform

**RATVIC — Governed AI Operations Infrastructure** | *Build. Integrate. Automate. Govern.*

## Architecture

- **`frontend/`** — React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, React Hook Form + Zod, Playwright E2E (Vercel target).
- **`backend/`** — Java 21 Spring Boot 3.4, Spring Security (BCrypt(12), HttpOnly/Secure/SameSite JWT + rotating refresh token families, Google & LinkedIn OAuth2, 6-digit OTP via Resend HTTP API, Bucket4j rate limiting), Flyway `V1`–`V5` PostgreSQL migrations, JUnit 5 + Testcontainers.
- **`backend/rust-engine/`** — Rust + Axum + Tokio + `rust_decimal` + SHA-256 deterministic PO-to-Invoice reconciliation microservice.

## Local Verification Commands

```bash
# 1. Frontend build
cd frontend && npm install && npm run build

# 2. Rust deterministic engine
cd backend/rust-engine && cargo test && cargo build --release

# 3. Spring Boot + Testcontainers (requires Docker)
cd backend && mvn test

# 4. Full stack + Playwright E2E
docker compose up --build -d
cd frontend && npm run test:e2e
```
