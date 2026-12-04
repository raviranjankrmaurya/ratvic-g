# RATVIC Security & Governance Architecture

## 1. Authentication & Session Protection
- **No `localStorage` Tokens**: Access and refresh tokens are issued strictly as `HttpOnly`, `Secure` (production), `SameSite` cookies (`ratvic_access`, `ratvic_refresh`).
- **Password Hashing**: BCrypt cost factor 12.
- **Rotating Refresh Token Families**: Refresh tokens are SHA-256 hashed in `refresh_tokens` with `family_id` tracking. Reusing any revoked token immediately revokes the entire token family and writes a `REFRESH_TOKEN_REUSE_DETECTED` audit record.
- **6-Digit OTP Verification**: Verification codes are SHA-256 hashed with a 15-minute expiry, 5-attempt lockout, and 30-second resend cooldown.
- **Active Account Check on Every Request**: `JwtAuthenticationFilter` rejects suspended (`SUSPENDED`) or unverified accounts even before JWT expiry.

## 2. Organization Isolation & RBAC
- **Database Row-Level Security (RLS)**: PostgreSQL RLS policies (`app.current_org_id`) protect `ai_agents`, `automations`, `integrations`, `documents`, `reconciliation_runs`, and `audit_logs`.
- **Workspace Membership Enforcement**: `TenantHeaderFilter` validates optional `X-Organization-Id` UUID headers, and `TenantContextService` verifies `organization_members` membership (`403 ORGANIZATION_ACCESS_DENIED` on cross-tenant access).
- **Org & Platform RBAC**:
  - `OWNER` / `ADMIN` membership required for org mutations, role changes, and member invites/removals (`LAST_OWNER_PROTECTED` prevents locking out an org).
  - `@PreAuthorize("hasRole('ADMIN')")` enforced across `/api/v1/admin/**`.
  - `@PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")` enforced across `/api/v1/crm/**`.

## 3. Deterministic Financial & AI Controls
- **No LLM Financial Math**: Invoice & PO 3-way reconciliation runs deterministically using `rust_decimal` fixed-point arithmetic and canonical SHA-256 audit digests in `backend/rust-engine/`.
- **AI Policy Gate**: `POST /api/v1/app/agents/{id}/evaluate-policy` delegates to Rust `policy.rs` (checking tool allowlists, USD spend caps, human approval requirements, and prompt-injection guardrail markers).
- **Rate Limiting & Headers**: Bucket4j rate limits `/api/v1/auth/**` and lead capture forms; Spring Security and Vercel emit `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.

## 4. Email Consent & Suppression Enforcement
- Marketing dispatches (`CrmAndEmailService.dispatchCampaign` and scheduled/retry sends) strictly filter `marketing_consent = TRUE AND suppressed = FALSE` and check `email_suppressions`.
- Resend bounce/complaint webhooks (`/api/v1/public/resend-webhook`) and one-click unsubscribes (`/api/v1/public/unsubscribe`) automatically suppress recipients and revoke consent.
