# RATVIC Engineering Agent Log (`agent.md`)

Operational log tracking inspection findings, implemented fixes, modified files, executed tests, and remaining manual configuration steps across audit remediation phases.

---

## Phase 1 — Repository Inspection & Audit Baseline (`2026-12-12`)

### What Was Inspected
- Monorepo structure (`frontend/`, `apps/customer-app`, `apps/crm`, `apps/admin-console`, `packages/*`, `backend/`, `backend/rust-engine/`, `docs/`).
- Deployment & proxy configs: `frontend/vercel.json`, `apps/*/vercel.json`, `backend/render.yaml`, `docker-compose.yml`, `backend/Dockerfile`, `docs/DEPLOYMENT.md`.
- Spring Boot OAuth & security pipeline: `application.yml`, `application-prod.yml`, `SecurityConfig.java`, `OAuth2SuccessHandler.java`, `OAuth2FailureHandler.java`, `CookieUtil.java`, `JwtService.java`, `JwtAuthenticationFilter.java`, `AuthController.java`, `AuthService.java`, `RateLimitFilter.java`, `TenantHeaderFilter.java`.
- Live HTTP behavior checks via `curl` against `https://ratvic.in/oauth2/authorization/{google|linkedin}`, `https://ratvic-g.onrender.com/oauth2/authorization/google`, and `https://ratvic.in/api/v1/auth/logout`.

### Key Findings Confirmed
- Live `https://ratvic.in/oauth2/authorization/google` and `/linkedin` both emitted `redirect_uri=https://ratvic-g.onrender.com/login/oauth2/code/{google|linkedin}` instead of `https://ratvic.in/login/oauth2/code/{google|linkedin}`.
- Live `Set-Cookie: JSESSIONID=...; Path=/; HttpOnly` lacked `Secure`/`SameSite=Lax` and depended on single-JVM memory.
- Live `Set-Cookie: ratvic_access` on `https://ratvic.in/api/v1/auth/logout` omitted `Domain=.ratvic.in` because Render overwrites `X-Forwarded-Host` to `ratvic-g.onrender.com`, breaking shared authentication across `ratvic.in` and `app.ratvic.in`.
- `apps/customer-app`, `apps/crm`, and `apps/admin-console` lacked `/api/*` Vercel rewrites and `resolveBrowserApiBaseUrl()` DNS fallback safety.
- `application-prod.yml` and `render.yaml` permitted wildcard `https://*.vercel.app` CORS with credentials enabled.

### Files Created
- `AUDIT_REPORT.md`
- `agent.md`

### Next Steps
- **Phase 2**: Fix OAuth `redirect-uri` binding (`FRONTEND_URL`), implement HMAC-signed cookie-backed `HttpCookieOAuth2AuthorizationRequestRepository`, fix `CookieUtil` reverse-proxy domain resolution, add `/api/*` rewrites across portal `vercel.json` configs, and unify `resolveBrowserApiBaseUrl` in `packages/api-client`.

---

## Phase 2–8 — Implementation & Automated Test Updates (`2026-12-12`)

### What Was Changed
- **OAuth2 Redirect URI & Signed State Repository**:
  - Updated `backend/src/main/resources/application.yml` so both `google` and `linkedin` bind `redirect-uri` to `"${ratvic.frontend-url}/login/oauth2/code/{registrationId}"` (producing `https://ratvic.in/login/oauth2/code/google` and `https://ratvic.in/login/oauth2/code/linkedin` in prod while keeping `http://localhost:5173/...` in local dev).
  - Created `HttpCookieOAuth2AuthorizationRequestRepository.java` storing HMAC-SHA256 authenticated JSON OAuth authorization requests in an `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie (`ratvic_oauth2_auth_req`) with 5-minute TTL, eliminating single-JVM `JSESSIONID` state loss (`authorization_request_not_found`).
  - Configured `server.servlet.session.cookie` (`http-only: true`, `same-site: lax`, and `secure: true` in `application-prod.yml`).
- **Cross-Subdomain Auth Cookies & Portal Proxies**:
  - Updated `CookieUtil.java` to inspect candidate public hosts (`X-Forwarded-Host`, server name, validated `Origin`/`Referer`, and `properties.getFrontendUrl()` on `/login/oauth2/` callbacks) before applying `Domain=.ratvic.in`, fixing cookie drop across `ratvic.in` and `app.ratvic.in` without breaking Vercel preview URLs.
  - Added `/api/(.*)` -> `https://ratvic-g.onrender.com/api/$1` rewrites to `apps/customer-app/vercel.json`, `apps/crm/vercel.json`, and `apps/admin-console/vercel.json`.
  - Centralized `resolveBrowserApiBaseUrl` inside `packages/api-client/src/index.ts` and removed duplicate logic in `frontend/src/lib/api.ts`.
- **Security Hardening & Client IP Auditing**:
  - Removed `https://*.vercel.app` wildcard from `application-prod.yml` and `backend/render.yaml` and standardized `COOKIE_SAME_SITE=Lax`, `COOKIE_DOMAIN=.ratvic.in`.
  - Added `OriginValidationFilter.java` blocking untrusted cross-origin `POST`/`PUT`/`PATCH`/`DELETE` mutations on `/api/**`.
  - Hardened `OAuth2SuccessHandler.java` & `AuthService.java` to reject `SUSPENDED` accounts and `email_verified=false` OIDC claims cleanly.
  - Sanitized `OAuth2FailureHandler.java` error redirects into concise safe error codes mapped cleanly in `frontend/src/pages/auth/AuthErrorPage.tsx`.
  - Added `ClientIpResolver.java` across controllers, `RateLimitFilter`, and `OAuth2SuccessHandler`.
- **UI/UX, Accessibility & Portal SSO**:
  - Standardized 44px touch targets and `text-white` (`5.20:1` on `#007A74`) across `LoginPage.tsx`, `SignUpPage.tsx`, `AuthErrorPage.tsx`.
  - Added Google & LinkedIn SSO initiation links (`WEBSITE_URL/oauth2/authorization/{google|linkedin}`) to `apps/customer-app/src/App.tsx`.
  - Updated `docs/DEPLOYMENT.md`.
- **Automated Tests Added**:
  - `backend/src/test/java/in/ratvic/OAuthAndSecurityIntegrationTest.java`
  - `backend/src/test/java/in/ratvic/OAuthProdRedirectUriIntegrationTest.java`
  - Added `resolveBrowserApiBaseUrl` unit tests to `frontend/src/__tests__/ui.test.tsx` and OAuth redirect/cookie E2E test to `frontend/e2e/ratvic.spec.ts`.

### Next Steps
- Run full CI pipeline (`backend`, `rust-engine`, `frontend-and-apps`, `static-security-audit`, `e2e`) and verify live `https://ratvic.in` / `https://ratvic-g.onrender.com` deployment.
