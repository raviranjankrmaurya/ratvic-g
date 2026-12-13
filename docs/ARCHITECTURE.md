# RATVIC Architecture Documentation

## Independent Applications
1. **Public Corporate Website (`frontend/` -> `ratvic.in` / `ratvic.com`)**: 22+ public pages, interactive PO & Invoice Reconciliation sandbox, split-screen Auth + 6-digit OTP verification, and customer onboarding.
2. **Customer Application (`apps/customer-app/` -> `app.ratvic.in`)**: Overview, AI Agents (tool allowlists, spend caps, emergency kill-switch), Automations, Integrations, Documents, Invoice Reconciliation workbench, Approvals gate, Analytics, Audit Logs, Organization Settings, and User Management.
3. **Admin Console (`apps/admin-console/` -> `console.ratvic.in`)**: Cross-tenant Organization Management, User Management, Product Management, Global Agent Management, Integration Management, Projects, Billing & Subscriptions, Support Tickets, CMS Publishing, Audit & Security Ledger, and System Configuration (`ADMIN` role enforced).
4. **CRM & Email Marketing (`apps/crm/` -> `crm.ratvic.in`)**: Leads, Consent-Tracked Contacts, Companies, Deals, Kanban Sales Pipeline, Tasks, Activities, Proposals, Live Reports, Audience Segments, Reusable Templates, Visual Email Composer + Live Preview, Scheduled & Retryable Resend Campaigns, Bounce/Complaint Webhook Suppression, and Suppression Lists (`ADMIN` / `CRM_MANAGER` enforced).

## Shared Packages (`packages/`)
- `packages/design-tokens`: Color palette (`#0B0F14` bg, `#007A74` primary, `#3DDC97` accent), typography, reduced-motion tokens.
- `packages/types`: Shared TypeScript contracts across Website, Customer App, Admin Console, and CRM.
- `packages/validation`: Shared Zod schemas.
- `packages/api-client`: Shared cookie-authenticated (`credentials: 'include'`) HTTP client with single-flight refresh retry.
- `packages/ui`: 32 reusable enterprise UI primitives and blocks.

## Backend & Rust Engine (`backend/`)
- **Java 21 Spring Boot Modular Monolith**: Flyway migrations (`V1`–`V19`), PostgreSQL Row-Level Security (`app.current_org_id`) on tenant tables and `audit_logs`, `X-Organization-Id` membership-validated workspace switching, org-level RBAC, BCrypt(12), HttpOnly JWT + rotating refresh token families, Redis/Bucket4j rate limiting, Google & LinkedIn OAuth2, Resend email delivery, lightweight unauthenticated uptime endpoint (`GET /api/v1/health/ping`), and deep Rust probe (`GET /api/v1/health`).
- **Rust Deterministic Engine (`backend/rust-engine/`)**: Standalone Axum + Tokio + `rust_decimal` + SHA-256 microservice exposing `GET /health`, `POST /api/v1/reconcile`, and `POST /api/v1/policy-evaluate`.
