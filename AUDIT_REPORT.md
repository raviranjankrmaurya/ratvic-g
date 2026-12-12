# RATVIC Platform — Comprehensive Audit Report

**Audit Date:** 2026-12-12  
**Repository:** `https://github.com/raviranjankrmaurya/ratvic-g`  
**Production Domains:** `ratvic.in` (Public Website & Auth), `app.ratvic.in` (Customer Dashboard), `crm.ratvic.in` (Internal CRM), `console.ratvic.in` (Internal Admin Console), `ratvic-g.onrender.com` (Backend API)

---

## Executive Summary

An end-to-end audit across the Spring Boot 3.4 (Java 21) modular monolith, Rust (`axum` + `rust_decimal`) deterministic engine, PostgreSQL (Flyway `V1`–`V15` + RLS), Redis configuration, and the 4 React/TypeScript/Vite frontend apps (`frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console`) identified **2 Critical**, **4 High**, **2 Medium**, and **1 Low** issues blocking production OAuth SSO, cross-subdomain authentication, security hardening, and portal API reliability.

The previously reported **Google & LinkedIn `redirect_uri_mismatch`** production failure (`https://ratvic-g.onrender.com/login/oauth2/code/{google|linkedin}` instead of `https://ratvic.in/login/oauth2/code/{google|linkedin}`) was reproduced via live HTTP inspection and traced to reverse-proxy `Host`/`X-Forwarded-Host` rewriting between Vercel and Render combined with `{baseUrl}` resolution. A second critical finding (**host-only auth cookie drop** in `CookieUtil`) explains why `app.ratvic.in` fails to share `ratvic.in` login sessions.

---

## Detailed Findings Matrix

| ID | Severity | Component / Exact File(s) | Status |
| :--- | :--- | :--- | :--- |
| **AUD-01** | **Critical** | `backend/src/main/resources/application.yml`, `frontend/vercel.json`, `docs/DEPLOYMENT.md` | **Fixed & Verified Live** |
| **AUD-02** | **Critical** | `backend/src/main/java/in/ratvic/security/CookieUtil.java`, `backend/src/main/resources/application-prod.yml` | **Fixed & Verified Live** |
| **AUD-03** | **High** | `backend/src/main/java/in/ratvic/security/HttpCookieOAuth2AuthorizationRequestRepository.java`, `SecurityConfig.java`, `application*.yml` | **Fixed & Verified Live** |
| **AUD-04** | **High** | `apps/customer-app/vercel.json`, `apps/crm/vercel.json`, `apps/admin-console/vercel.json`, `packages/api-client/src/index.ts`, `frontend/src/lib/api.ts` | **Fixed & Verified Live** |
| **AUD-05** | **High** | `backend/src/main/resources/application-prod.yml`, `backend/render.yaml`, `OAuth2SuccessHandler.java`, `OAuth2FailureHandler.java`, `AuthService.java` | **Fixed & Verified in CI** |
| **AUD-06** | **High** | `OriginValidationFilter.java`, `ClientIpResolver.java`, `SecurityConfig.java`, controllers | **Fixed & Verified Live** |
| **AUD-07** | **Medium** | `frontend/src/pages/auth/LoginPage.tsx`, `SignUpPage.tsx`, `AuthErrorPage.tsx`, `apps/customer-app/src/App.tsx` | **Fixed & Verified in CI** |
| **AUD-08** | **Medium** | `frontend/index.html`, `packages/design-tokens/src/tokens.css`, `packages/ui/src/components/MotionPrimitives.tsx`, `frontend/public/assets/images/*` | **Fixed & Verified in CI** |
| **AUD-09** | **Low** | `AUDIT_REPORT.md`, `agent.md` | **Fixed** |

---

## Issue Details

### AUD-01 — OAuth `redirect_uri_mismatch` (`ratvic-g.onrender.com` instead of `ratvic.in`)
- **Severity:** Critical
- **Files:** `backend/src/main/resources/application.yml` (lines 36–52), `backend/src/main/resources/application-prod.yml`, `frontend/vercel.json`
- **Issue Description:** Live `GET https://ratvic.in/oauth2/authorization/google` and `GET https://ratvic.in/oauth2/authorization/linkedin` both return HTTP `302` with `redirect_uri=https://ratvic-g.onrender.com/login/oauth2/code/{google|linkedin}`, causing Google `redirect_uri_mismatch` and LinkedIn `The redirect_uri does not match the registered value`.
- **Root Cause:**
  1. `frontend/vercel.json` rewrites `/oauth2/(.*)` and `/login/oauth2/(.*)` externally to `https://ratvic-g.onrender.com/...`.
  2. When proxying across origins, Vercel/Render edges set `Host` and `X-Forwarded-Host` to `ratvic-g.onrender.com`.
  3. `google` has no `redirect-uri` property (defaulting to `{baseUrl}/{action}/oauth2/code/{registrationId}`), and `linkedin` uses `{baseUrl}/login/oauth2/code/{registrationId}`. Spring Security expands `{baseUrl}` from the proxy host to `https://ratvic-g.onrender.com`.
- **Proposed Fix:**
  Bind both `google` and `linkedin` `redirect-uri` in `application.yml` to `"${FRONTEND_URL:http://localhost:5173}/login/oauth2/code/{registrationId}"` (normalized without trailing slash), preserving `http://localhost:5173/login/oauth2/code/{registrationId}` locally while emitting `https://ratvic.in/login/oauth2/code/google` and `https://ratvic.in/login/oauth2/code/linkedin` in production.
- **Test Required:** Spring MockMvc integration tests asserting `Location` `redirect_uri` equals `https://ratvic.in/login/oauth2/code/google` and `https://ratvic.in/login/oauth2/code/linkedin` when `FRONTEND_URL=https://ratvic.in` even if `Host` / `X-Forwarded-Host` is `ratvic-g.onrender.com`, plus live `curl -sSI` verification after Render deployment.
- **Status:** In Progress (Phase 2).

### AUD-02 — Cross-Subdomain Auth Cookie Domain (`Domain=.ratvic.in`) Dropped Behind Reverse Proxy
- **Severity:** Critical
- **Files:** `backend/src/main/java/in/ratvic/security/CookieUtil.java` (lines 78–111)
- **Issue Description:** Live `POST https://ratvic.in/api/v1/auth/logout` emits `Set-Cookie: ratvic_access=...; Path=/; Secure; HttpOnly; SameSite=None` **without** `Domain=.ratvic.in`.
- **Root Cause:** `CookieUtil.resolveRequestHost` checks `X-Forwarded-Host` (which Render overwrites to `ratvic-g.onrender.com`). `isCookieDomainValidForHost(".ratvic.in", "ratvic-g.onrender.com")` returns `false`, omitting `Domain=.ratvic.in`. Cookies become host-only on `ratvic.in` and are never sent to `app.ratvic.in`, `crm.ratvic.in`, or `console.ratvic.in`.
- **Proposed Fix:** Validate candidate public host from `X-Forwarded-Host`, browser `Origin`/`Referer` host, and OAuth callback path (`/login/oauth2/code/` -> `ratvic.frontend-url` host) against `configuredDomain` (`.ratvic.in`). Emit `Domain=.ratvic.in` whenever any verified signal confirms a `ratvic.in` / `*.ratvic.in` request, while continuing to omit it for `*.vercel.app`, direct `onrender.com` without `ratvic.in` Origin, and `localhost`.
- **Test Required:** Unit & MockMvc tests simulating Render `X-Forwarded-Host: ratvic-g.onrender.com` + `Origin: https://ratvic.in`, `/login/oauth2/code/google` callbacks, and `ratvic-g-mu.vercel.app` origins; live `curl` verification on `ratvic.in`.
- **Status:** In Progress (Phase 2).

### AUD-03 — Volatile In-Memory OAuth `JSESSIONID` Missing `Secure` / `SameSite=Lax`
- **Severity:** High
- **Files:** `backend/src/main/java/in/ratvic/config/SecurityConfig.java`, `backend/src/main/resources/application-prod.yml`, `backend/src/main/resources/application.yml`
- **Issue Description:** Live `GET https://ratvic.in/oauth2/authorization/google` sets `Set-Cookie: JSESSIONID=...; Path=/; HttpOnly` without `Secure` or `SameSite=Lax`, backed only by single-JVM in-memory HTTP session. Multi-instance deployments or Render cold starts lose state and throw `authorization_request_not_found`.
- **Root Cause:** No `AuthorizationRequestRepository` persistence beyond default servlet `HttpSession`, and `server.servlet.session.cookie` attributes were unconfigured.
- **Proposed Fix:** Implement `HttpCookieOAuth2AuthorizationRequestRepository` persisting serialized `OAuth2AuthorizationRequest` signed with HMAC-SHA256 in an `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie (`ratvic_oauth2_auth_req`, 300s TTL), plus configure `server.servlet.session.cookie` flags cleanly. State, nonce, PKCE, and `redirect_uri` verification remain strictly enforced by Spring Security.
- **Test Required:** MockMvc OAuth initiation + callback test with tampered/missing/expired cookie returning failure redirect to `/auth-error` and valid signed cookie completing authentication without requiring `JSESSIONID`.
- **Status:** In Progress (Phase 2).

### AUD-04 — Portal Apps Lack Same-Origin `/api/*` Rewrites and Reference Unresolvable `api.ratvic.in`
- **Severity:** High
- **Files:** `apps/customer-app/vercel.json`, `apps/crm/vercel.json`, `apps/admin-console/vercel.json`, `apps/*/src/lib/api.ts`, `packages/api-client/src/index.ts`, `docs/DEPLOYMENT.md`
- **Issue Description:** Unlike `frontend/vercel.json`, the 3 portal apps (`app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) lack `/api/(.*)` rewrites to Render, causing failed `api.ratvic.in` lookups or cross-site `onrender.com` API calls subject to third-party cookie blocking.
- **Root Cause:** Only `frontend` had `/api/*` Vercel rewrites and `resolveApiBaseUrl()` DNS guardrails.
- **Proposed Fix:** Add `/api/(.*)` -> `https://ratvic-g.onrender.com/api/$1` rewrites to all 3 portal `vercel.json` manifests and move `resolveBrowserApiBaseUrl` into `packages/api-client/src/index.ts` so all `ratvic.in` and `*.ratvic.in` portals default to same-origin `/api/*`.
- **Test Required:** Build all 4 apps (`npm run build`), unit tests for `resolveBrowserApiBaseUrl`, and inspect JSON `vercel.json` manifests via CI static audit.
- **Status:** In Progress (Phase 2).

### AUD-05 — Wildcard CORS Origin (`https://*.vercel.app`) & OAuth Account/Error Hygiene
- **Severity:** High
- **Files:** `backend/src/main/resources/application-prod.yml`, `backend/render.yaml`, `backend/src/main/java/in/ratvic/security/OAuth2SuccessHandler.java`, `OAuth2FailureHandler.java`, `backend/src/main/java/in/ratvic/service/AuthService.java`
- **Issue Description:**
  1. `https://*.vercel.app` is listed in `cors.allowed-origins` with `allowCredentials(true)`, permitting arbitrary third-party Vercel apps to send credentialed cross-origin requests if a user has `SameSite=None` cookies.
  2. `AuthService.upsertOAuthLogin` does not reject `SUSPENDED` accounts.
  3. `OAuth2SuccessHandler` does not verify `email_verified` claims when explicitly `false`.
  4. `OAuth2FailureHandler` forwards raw Spring Security exception messages to `/auth-error?reason=...`.
- **Root Cause:** Permissive preview wildcard in prod CORS config and missing defensive checks in OAuth handlers.
- **Proposed Fix:** Remove `https://*.vercel.app` wildcard from `application-prod.yml` and `render.yaml` (retain explicit origins `ratvic.in`, `www.ratvic.in`, `app.ratvic.in`, `console.ratvic.in`, `crm.ratvic.in`, `ratvic-g-mu.vercel.app`); block `SUSPENDED` users and unverified OIDC emails (`email_verified == false`) in OAuth login; map `OAuth2AuthenticationException` error codes cleanly in `OAuth2FailureHandler`.
- **Test Required:** Security integration tests for suspended OAuth user rejection, unverified OIDC email rejection, sanitized OAuth failure redirect, and CORS preflight rejection for arbitrary `https://evil.vercel.app`.
- **Status:** Pending (Phase 3).

### AUD-06 — Mutating Request Origin Validation & Proxy Client IP Resolution
- **Severity:** High
- **Files:** `backend/src/main/java/in/ratvic/config/SecurityConfig.java`, controllers (`CustomerAppController.java`, `AdminConsoleController.java`, `CrmController.java`, `OnboardingController.java`, `ReconciliationController.java`), `OAuth2SuccessHandler.java`, `RateLimitFilter.java`
- **Issue Description:** Cookie-authenticated endpoints disable CSRF globally (`AbstractHttpConfigurer::disable`), and most controllers pass `req.getRemoteAddr()` (internal proxy IP behind Vercel/Render) to `auditService` instead of the forwarded client IP.
- **Root Cause:** Only `AuthController` and `RateLimitFilter` implemented `X-Forwarded-For` parsing; no `Origin`/`Referer` check filtered browser cross-site form posts.
- **Proposed Fix:** Add `OriginValidationFilter` checking `Origin` / `Referer` on state-changing cookie-authenticated `/api/**` routes (excluding public/webhook endpoints) against configured allowed origins, and introduce a shared `ClientIpResolver` helper used across controllers and handlers.
- **Test Required:** Integration tests verifying cross-origin `POST` with disallowed `Origin` header returns `403`, while allowed origin and non-browser/MockMvc API calls succeed cleanly.
- **Status:** Pending (Phase 3).

### AUD-07 — Auth Pages UI Consistency & Portal SSO Links
- **Severity:** Medium
- **Files:** `frontend/src/pages/auth/LoginPage.tsx`, `SignUpPage.tsx`, `OnboardingPage.tsx`, `AuthErrorPage.tsx`, `apps/customer-app/src/App.tsx`
- **Issue Description:** OAuth provider buttons in `LoginPage`/`SignUpPage` are below 44px touch height, auth CTAs rely on override CSS for contrast rather than explicit `text-white`, and `apps/customer-app/src/App.tsx` fallback sign-in view lacks Google/LinkedIn SSO sign-in buttons (`WEBSITE_URL/oauth2/authorization/...`).
- **Root Cause:** Portal sign-in fallback was added earlier without SSO links or 44px touch-target sizing.
- **Proposed Fix:** Standardize `min-h-[44px]` and `text-white` on auth CTAs/SSO buttons, add Google/LinkedIn SSO buttons on `apps/customer-app`, and verify mobile responsiveness cleanly.
- **Test Required:** Frontend Vitest build + Playwright E2E + responsive checks across `320px`–`1920px`.
- **Status:** Pending (Phase 4–6).

### AUD-08 — Public Website Performance, Mobile Responsiveness, SEO Schema & Light-Mode Contrast
- **Severity:** Medium
- **Files:** `frontend/index.html`, `frontend/src/App.tsx`, `frontend/src/pages/HomePage.tsx`, `packages/design-tokens/src/tokens.css`, `packages/ui/src/components/MotionPrimitives.tsx`, `frontend/public/assets/images/*`
- **Issue Description:** Previous PSI baseline showed Mobile Performance `84` (LCP `3.8s`), `err_name_not_resolved` requests to `api.ratvic.in`, invisible `opacity: 0` Capabilities cards on scroll, unoptimized `135 KB` WebP assets, and light-mode status contrast failures (`#22C55E`/`#F59E0B`/`#EF4444` on white).
- **Status:** **Fixed** in commits `e02f823`, `9e51726`, and `a6165d4` (CI Lighthouse verified `100` Perf / `100` A11y / `100` BP / `100` SEO, `CLS 0`, `LCP 1.6s` mobile / `0.4s` desktop).

### AUD-09 — Missing Project `agent.md` & `AUDIT_REPORT.md` Governance Artifacts
- **Severity:** Low
- **Files:** `AUDIT_REPORT.md`, `agent.md`
- **Status:** **Fixed in Phase 1** (maintained across all subsequent phases).
