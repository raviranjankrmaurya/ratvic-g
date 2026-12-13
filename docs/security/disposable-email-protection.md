# Disposable & Temporary Email Protection Architecture

## Overview

RATVIC enforces centralized, server-side protection against temporary, throwaway, and disposable email services across account creation, workspace invitations, email changes, OAuth sign-in, and legacy account remediation.

The implementation reuses RATVIC's existing Spring Boot security stack (`AuthService`, `CustomerAppService`, `AdminControlPlaneService`, `RateLimitFilter`, and PostgreSQL/Flyway schema) without introducing a second authentication subsystem.

## Architecture

1. **Central Validation Gate (`in.ratvic.service.EmailDomainSecurityService`)**
   - Canonicalizes and normalizes addresses (`trim`, lowercasing, `IDN.toASCII` Punycode conversion, stripping trailing dots).
   - Enforces strict RFC-aligned local-part and domain hostname syntax checks.
   - Evaluates exact domain and parent/subdomain hierarchy matches against an in-memory blocklist of **11,144** disposable domains bundled on the classpath (`backend/src/main/resources/security/disposable-email-domains.txt`), unioned with scheduled dynamic updates.
   - Preserves an explicit protected allowlist of legitimate email providers (`gmail.com`, `outlook.com`, `hotmail.com`, `live.com`, `yahoo.com`, `icloud.com`, `proton.me`, `protonmail.com`, `zoho.com`, `fastmail.com`) and established privacy-forwarding relays (`privaterelay.appleid.com`, `mozmail.com`, `relay.firefox.com`, `duck.com`, `simplelogin.com`, `anonaddy.com`, `addy.io`), plus admin overrides stored under `system_configurations` key `disposable_email_domain_allowlist`.
   - Returns a uniform, non-leaking user error when a disposable address is rejected (`DISPOSABLE_EMAIL_NOT_ALLOWED`):
     > *"We don't accept temporary or disposable email addresses. Please use a permanent email address to create your RATVIC account."*

2. **Enforcement Across All Entry Points**
   - **Customer Signup (`POST /api/v1/auth/signup`)**: Validates email before persisting `users` rows or issuing OTPs.
   - **Organization Team Invitations (`POST /api/v1/app/members/invite`)**: Validates invited email prior to member lookup/grant.
   - **Admin User Provisioning & Updates (`POST /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}`)**: Validates email when admins provision or modify accounts.
   - **Authenticated Email Change (`POST /api/v1/auth/change-email`, `POST /api/v1/auth/confirm-email-change`)**: Validates new email through `EmailDomainSecurityService`, stores a hashed 6-digit OTP challenge in `email_change_requests` (Flyway `V18__disposable_email_remediation.sql`), and verifies ownership of the new permanent inbox before updating `users.email`.
   - **OAuth Login (`AuthService.upsertOAuthLogin` / `OAuth2SuccessHandler`)**: Rejects disposable addresses at OAuth account linking/creation cleanly (`/auth-error?reason=disposable_email_not_allowed`) while permitting privacy relays.

3. **Rate Limiting & Safe Auditing**
   - `RateLimitFilter` enforces Token-Bucket limits (Bucket4j) across `/api/v1/auth/signup`, `/api/v1/auth/resend-otp`, `/api/v1/auth/verify-otp`, `/api/v1/auth/verify-email`, `/api/v1/auth/change-email`, `/api/v1/auth/confirm-email-change`, and remediation endpoints.
   - Blocked attempts are recorded in `audit_logs` (`DISPOSABLE` / `SIGNUP_DISPOSABLE_EMAIL_BLOCKED`, redacted via `AuditService.redactMetadata`). Passwords, raw OTP codes, and verification tokens are never logged.

## Blocklist Source & Automated Update Mechanism

- **Bundled Source**: `disposable-email-domains/disposable-email-domains` (`disposable_email_blocklist.conf`), normalized and filtered to exclude legitimate email providers and privacy forwarding relays (`11,144` domains).
- **Scheduled Updates (`@Scheduled`)**: `EmailDomainSecurityService.scheduledBlocklistRefresh()` executes daily at `03:00` UTC (`ratvic.auth.blocklist-update-cron`, default `0 0 3 * * *`) using a bounded-timeout `RestClient` (`4000ms`), strictly outside user request paths (never per-signup).
- **Resilience & Integrity Guards**: Enforces HTTPS URL validation (except loopback tests), reads at most 250,000 lines, rejects payloads with fewer than 100 valid domains, strips protected providers/relays, and retains the bundled dataset on any network failure.

## Configuration & Environment Variables

| Environment Variable | Spring Property | Default | Purpose |
|---|---|---|---|
| `AUTH_VERIFY_EMAIL_MX` | `ratvic.auth.verify-email-mx` | `false` (`true` in `prod`) | Optional JNDI MX/A/AAAA check (indeterminate DNS timeouts fall back open) |
| `DISPOSABLE_BLOCKLIST_UPDATE_ENABLED` | `ratvic.auth.blocklist-update-enabled` | `true` (`false` in `test`) | Enables daily scheduled blocklist refresh |
| `DISPOSABLE_BLOCKLIST_UPDATE_URL` | `ratvic.auth.blocklist-update-url` | Official GitHub raw blocklist | HTTPS feed URL for scheduled blocklist updates |
| `DISPOSABLE_BLOCKLIST_UPDATE_CRON` | `ratvic.auth.blocklist-update-cron` | `0 0 3 * * *` | Cron expression for background blocklist updates |
| `DISPOSABLE_BLOCKLIST_TIMEOUT_MS` | `ratvic.auth.blocklist-timeout-ms` | `4000` | Connect/read timeout in ms for feed updates |
| `EMAIL_REPUTATION_API_ENABLED` | `ratvic.auth.reputation-api-enabled` | `false` | Enables optional backend-only external reputation API check |
| `EMAIL_REPUTATION_API_URL` | `ratvic.auth.reputation-api-url` | `""` | External reputation API endpoint (`{domain}` template or `?domain=` query) |
| `EMAIL_REPUTATION_API_KEY` | `ratvic.auth.reputation-api-key` | `""` | Bearer credential kept strictly server-side (never exposed to clients) |
| `EMAIL_REPUTATION_API_TIMEOUT_MS` | `ratvic.auth.reputation-api-timeout-ms` | `1500` | Bounded lookup timeout; timeouts resolve to `INDETERMINATE` fallback |

## Fallback Policy & False-Positive Handling

- **External DNS / Reputation Timeouts**: Neither transient JNDI MX timeouts (`INDETERMINATE`) nor external reputation API timeouts/5xx errors reject legitimate signups. Both fail open to allow valid domains while still enforcing the local blocklist.
- **False-Positive Mitigation**:
  1. `PROTECTED_DOMAINS` in `EmailDomainSecurityService` guarantees major free/enterprise providers and privacy relays (`privaterelay.appleid.com`, `mozmail.com`, `duck.com`, `simplelogin.com`, `addy.io`) cannot be blocked.
  2. Administrators can add an immediate exception domain via `PUT /api/v1/admin/system-config/disposable_email_domain_allowlist` (in RATVIC Console → System Configuration) without code redeployment.

## Existing Account Audit & Controlled Migration Procedure

Existing accounts using disposable domains are **never auto-deleted or auto-suspended**:

1. **Admin Visibility**: `GET /api/v1/admin/security/disposable-email-audit` (rendered in RATVIC Console → Audit & Security → **Disposable Email Audit**) scans all accounts non-destructively and surfaces `flaggedUsers`, blocklist diagnostics, and redacted recent block attempts.
2. **Controlled Login Remediation**:
   - When an existing disposable-email account authenticates with valid password credentials on `/api/v1/auth/login`, the backend returns HTTP `403` with code `DISPOSABLE_EMAIL_REMEDIATION_REQUIRED`.
   - On `/login`, the user is prompted to enter a permanent email address, triggering `POST /api/v1/auth/remediate-disposable-email/request` (which re-verifies password credentials, validates the new domain against `EmailDomainSecurityService`, and dispatches a 6-digit OTP to the new inbox).
   - Submitting the OTP to `POST /api/v1/auth/remediate-disposable-email/confirm` atomically replaces `users.email`, resets active refresh sessions, verifies email ownership, and signs the user in cleanly.

## Verification Status

Automated test suites covering syntax normalization, blocklist enforcement, legitimate/relay provider preservation, organizational invites, admin provisioning, email change, non-destructive existing-account audit, controlled login remediation, and external reputation timeout fallback:

- `backend/src/test/java/in/ratvic/EmailDomainSecurityServiceUnitTest.java`: **2/2 passed** (`javac --release 21` + direct JUnit test execution with Temurin JDK & Mockito agent against bundled `disposable-email-domains.txt`).
- `backend/src/test/java/in/ratvic/EmailProtectionWorkflowUnitTest.java`: **2/2 passed** (Mockito unit coverage across `AuthService`, `CustomerAppService`, and `AdminControlPlaneService`).
- `backend/src/test/java/in/ratvic/DisposableEmailProtectionIntegrationTest.java`: **Compiled cleanly (`javac --release 21`)**; full Testcontainers PostgreSQL/MockMvc integration execution (`mvn -B test`) requires Docker/Maven (not installed on local host; executes in GitHub Actions `backend` workflow).
- Frontends & static audit:
  - `frontend`: `vitest run` **10/10 passed**; `tsc && vite build` passed.
  - `apps/customer-app`, `apps/admin-console`, `apps/crm`: `tsc && vite build` passed.
  - Static security audit: contiguous Flyway `V1..V18`, valid JSON/XML manifests, zero `localStorage` usage.
