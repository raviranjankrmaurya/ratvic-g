# RATVIC Engineering Agent Log (`agent.md`)

Persistent project runbook documenting architecture, verified changes, operational commands, environment contracts, and instructions for future agents.

---

## Current Project Status (`2026-12-12`)

### Completed Work
1. **OAuth2 & Session Architecture (`P0`)**
   - Fixed Google & LinkedIn `redirect_uri_mismatch` (`application.yml` uses `${ratvic.frontend-url}/login/oauth2/code/{registrationId}`).
   - Replaced volatile in-memory `JSESSIONID` OAuth state with HMAC-SHA256 signed JSON cookie `HttpCookieOAuth2AuthorizationRequestRepository` (`ratvic_oauth2_auth_req`).
   - Switched `SecurityConfig` to `SessionCreationPolicy.STATELESS` + `NullSecurityContextRepository` + `NullRequestCache` and updated `JwtAuthenticationFilter` to prioritize `ratvic_access` JWTs over non-`RatvicUserPrincipal` tokens (fixing post-OAuth `/onboarding` `"Sign in required"` loop).
   - Fixed `CookieUtil` cross-subdomain `.ratvic.in` resolution behind Vercel -> Render proxies and enforced `SameSite=Lax` when `Domain=.ratvic.in` applies.
   - Added `/api/(.*)` same-origin rewrites across all 3 portal `vercel.json` manifests (`apps/customer-app`, `apps/crm`, `apps/admin-console`) and unified `resolveBrowserApiBaseUrl` inside `packages/api-client/src/index.ts`.
2. **Security Hardening (`P0`/`P1`)**
   - Removed wildcard `https://*.vercel.app` CORS from `application-prod.yml` and `backend/render.yaml`.
   - Added `OriginValidationFilter` (`403 ORIGIN_NOT_ALLOWED`), `ClientIpResolver`, `SUSPENDED` / `email_verified=false` OAuth rejections, and sanitized `OAuth2FailureHandler` error codes.
   - Moved inline `<script>` / `onload` font hooks to `/theme-init.js` and added strict `Content-Security-Policy` + `Strict-Transport-Security` headers in all `vercel.json` files.
3. **SEO, Performance & Accessibility (`P1`/`P2`)**
   - Added host-based `X-Robots-Tag: noindex, nofollow` + `/robots-private.txt` for `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`.
   - Added `Skip to main content` (`#main-content`), `FAQPage` & `SoftwareApplication` JSON-LD, WCAG AA button/status contrasts (`#FFFFFF` on `#007A74` `5.20:1`, light-mode semantic overrides), `44px` auth/portal CTA buttons, `/ratvic-logo-64.png`, and `400w`/`800w` WebP image compression.

### Pending Manual Operator Actions
1. Confirm Authorized Redirect URIs in external provider dashboards:
   - Google Cloud Console: `https://ratvic.in/login/oauth2/code/google`
   - LinkedIn Developer Portal: `https://ratvic.in/login/oauth2/code/linkedin`
2. Perform interactive Google & LinkedIn login sign-off with real user credentials once provider URIs are confirmed.
3. Update Render Dashboard (`ratvic-backend`) env vars: remove `https://*.vercel.app` from `CORS_ALLOWED_ORIGINS` and set `COOKIE_SAME_SITE=Lax`.
4. Remove stale `VITE_API_BASE_URL=https://api.ratvic.in` in Vercel Dashboard (already neutralized at runtime).
5. Verify `ratvic.in` in Google Search Console and submit `https://ratvic.in/sitemap.xml`.

---

## Key Commands

- **CI Pipeline:** Triggered automatically on push to `main` via `.github/workflows/ci.yml` (`static-security-audit`, `backend`, `rust-engine`, `frontend-and-apps`, `e2e`).
- **Frontend Unit Tests & Build (inside `frontend/`, `apps/customer-app/`, `apps/crm/`, `apps/admin-console/`):**
  ```bash
  npm install && npm test --if-present && npm run build
  ```
- **Rust Deterministic Engine (`backend/rust-engine/`):**
  ```bash
  cargo test && cargo build --release
  ```
- **Spring Boot + Postgres Testcontainers (`backend/`):**
  ```bash
  mvn -B test
  ```
- **Full Stack + Playwright E2E (`frontend/`):**
  ```bash
  docker compose up -d postgres redis rust-engine backend
  PLAYWRIGHT_BASE_URL=http://localhost:5173 npm run test:e2e
  ```

---

## Important Architecture & Environment Notes

- **Single Multi-Portal Host Routing:** Live domains `ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, and `console.ratvic.in` are served from `frontend/` (`frontend/src/App.tsx` lazy-loads `apps/*` by `window.location.hostname`), while each `apps/*` folder also supports standalone builds/deployments. Keep `frontend/vercel.json` and `apps/*/vercel.json` synchronized!
- **OAuth Proxy Path:** OAuth initiation and callback (`/oauth2/*`, `/login/oauth2/*`) MUST execute on `ratvic.in` (`FRONTEND_URL=https://ratvic.in`), issuing `Domain=.ratvic.in` cookies so `app.ratvic.in`, `crm.ratvic.in`, and `console.ratvic.in` share first-party authentication seamlessly.
- **No `localStorage` Tokens:** CI `static-security-audit` fails if `localStorage` appears in source code; use `HttpOnly` cookies for credentials and `sessionStorage` strictly for non-sensitive UI hints.
- **CSP Safety:** Never re-introduce inline `<script>` tags or `onload="..."` HTML attributes; keep initialization logic in `/theme-init.js`.
- **Render Environment Variables (`ratvic-backend`):** `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `DASHBOARD_URL`, `CORS_ALLOWED_ORIGINS`, `COOKIE_SECURE`, `COOKIE_SAME_SITE`, `COOKIE_DOMAIN`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `LINKEDIN_OAUTH_CLIENT_ID`, `LINKEDIN_OAUTH_CLIENT_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`.
- **Instructions for Future AI Agents:** Read `AUDIT_REPORT.md`, `IMPLEMENTATION_REPORT.md`, `SEO_REPORT.md`, `PERFORMANCE_REPORT.md`, and `ACCESSIBILITY_REPORT.md` before modifying auth, proxies, or tokens; preserve all design tokens, verify changes in CI + live headers, and never fabricate client metrics or unverified test scores.
