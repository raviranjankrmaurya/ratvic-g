# RATVIC Implementation Report

This document summarizes every technical fix implemented across the RATVIC monorepo (`frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console`, `packages/*`, and `backend`), root causes, before/after behavior, and verified test evidence.

---

## 1. Authentication, OAuth2 & Session Architecture (`P0`)

### A. OAuth Callback URI Mismatch (`google` & `linkedin`)
- **Root Cause:** Vercel external rewrites (`/oauth2/*`, `/login/oauth2/*`) to `ratvic-g.onrender.com` caused `{baseUrl}` in Spring Security to resolve to `https://ratvic-g.onrender.com`.
- **Files Changed:** `backend/src/main/resources/application.yml`, `backend/src/main/resources/application-prod.yml`, `backend/src/main/java/in/ratvic/config/RatvicProperties.java`
- **Before:** `https://ratvic-g.onrender.com/login/oauth2/code/{google,linkedin}`
- **After:** `https://ratvic.in/login/oauth2/code/{google,linkedin}` in production; `http://localhost:5173/login/oauth2/code/{google,linkedin}` locally (`${ratvic.frontend-url}/login/oauth2/code/{registrationId}`).

### B. Post-OAuth `/onboarding` `"Sign in required"` Loop
- **Root Cause:** `SecurityConfig` used `SessionCreationPolicy.IF_REQUIRED`, storing `OAuth2AuthenticationToken` (`DefaultOAuth2User`) in `JSESSIONID`. On `/api/v1/auth/me`, `SecurityContextHolderFilter` populated `Authentication != null`, causing `JwtAuthenticationFilter` to skip `ratvic_access` JWT parsing; `@AuthenticationPrincipal RatvicUserPrincipal` injected `null` in `AuthController.me` and threw `NullPointerException` (`500`).
- **Files Changed:** `SecurityConfig.java`, `JwtAuthenticationFilter.java`, `AuthController.java`, `OAuth2SuccessHandler.java`, `packages/api-client/src/index.ts`, `frontend/src/context/AuthContext.tsx`
- **Before:** `GET /api/v1/auth/me` emitted `JSESSIONID` and failed after OAuth redirect.
- **After:** Fully stateless (`SessionCreationPolicy.STATELESS`, `NullSecurityContextRepository`, `NullRequestCache`), `JwtAuthenticationFilter` always prioritizes JWT `RatvicUserPrincipal`, `AuthController.me` cleanly returns `401` when unauthenticated, and `/api/v1/auth/me` supports silent refresh retry + transient 5xx retry.

### C. Stateless Signed OAuth State Cookie & Cross-Subdomain Cookies
- **Root Cause:** Single-JVM `JSESSIONID` lost OAuth state on restarts/multiple instances; Render overwrote `X-Forwarded-Host` to `ratvic-g.onrender.com`, causing `CookieUtil` to omit `Domain=.ratvic.in`; `SameSite=None` triggered Safari ITP strictness.
- **Files Changed:** `HttpCookieOAuth2AuthorizationRequestRepository.java`, `CookieUtil.java`, `apps/*/vercel.json`, `packages/api-client/src/index.ts`, `frontend/src/lib/api.ts`
- **After:** HMAC-SHA256 authenticated JSON cookie `ratvic_oauth2_auth_req` (`300s`, `HttpOnly`, `SameSite=Lax`, `Secure`); `CookieUtil` resolves verified `ratvic.in` / `*.ratvic.in` origin & OAuth callback hosts and sets `Domain=.ratvic.in; SameSite=Lax`; all 4 apps route `/api/*` same-origin via Vercel rewrites.

---

## 2. Security Hardening (`P0`)

- Removed `https://*.vercel.app` wildcard from `application-prod.yml` and `backend/render.yaml`.
- Added `OriginValidationFilter.java` rejecting untrusted cross-origin `POST`/`PUT`/`PATCH`/`DELETE` mutations to `/api/**` (`403 ORIGIN_NOT_ALLOWED`).
- Added `SUSPENDED` account block and `email_verified=false` OIDC claim guard in `AuthService.upsertOAuthLogin` and `OAuth2SuccessHandler.java`.
- Sanitized OAuth failure query strings in `OAuth2FailureHandler.java` + mapped friendly errors in `AuthErrorPage.tsx`.
- Centralized proxy IP extraction (`ClientIpResolver.java`) across controllers, `RateLimitFilter.java`, and `OAuth2SuccessHandler.java`.
- Extracted inline scripts/handlers to `/theme-init.js` and added strict `Content-Security-Policy` + `Strict-Transport-Security` headers across all 4 `vercel.json` manifests.

---

## 3. SEO, Indexing Isolation, Accessibility & Performance (`P1`/`P2`)

- **Private Portal Indexing Lockout:** Added host-scoped `X-Robots-Tag: noindex, nofollow` and `/robots.txt` -> `/robots-private.txt` rewrite on `(app|crm|console)\.ratvic\.in` in `frontend/vercel.json`, runtime `PortalNoIndexEffect` in `frontend/src/App.tsx`, and `noindex`/`robots.txt` in `apps/*`.
- **JSON-LD & Skip Links:** Added `FAQPage` JSON-LD on `HomePage.tsx`, `SoftwareApplication` + `BreadcrumbList` JSON-LD on `ReconciliationSolutionPage.tsx`, and keyboard `Skip to main content` link (`#main-content`) in `PublicLayout.tsx`.
- **Contrast, Touch Targets & Performance:** Enforced `#FFFFFF` on `#007A74` (`5.20:1`), WCAG AA light-mode semantic colors (`#15803D`, `#B45309`, `#B91C1C`), `44px` auth/portal CTA buttons, `/ratvic-logo-64.png`, `400w`/`800w` WebP image compression, eager `HomePage`, and `display=optional` non-blocking Google Fonts.

---

## 4. Test Verification Summary

| Suite | Scope | Latest Result |
| :--- | :--- | :--- |
| Backend Maven (`mvn -B test`) | 7 integration test suites (`PublicAndLeads`, `Auth`, `TenantIsolation`, `CrmRevenue`, `AdminControlPlane`, `OAuthAndSecurity`, `OAuthProdRedirectUri`) | `18` passed, `0` failed, `0` skipped (`#48994640995`) |
| Rust Engine (`cargo test`) | Deterministic `rust_decimal` matching & policy tests | `9` passed, `0` failed (`#48992057005`) |
| Frontend Vitest (`npm test`) | Design system, ReconciliationPreview, ArchitectureDiagram, Zod schemas, `resolveBrowserApiBaseUrl` | `7` passed (`1` file, `#48992057005`) |
| Builds (`npm run build`) | TypeScript + Vite production bundles (`frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console`) | All `4` passed (`#48994640995`) |
| Playwright E2E + Lighthouse | All public/auth routes, `320px–1920px` responsive overflow, OAuth redirect & cookies, mobile/desktop Lighthouse | `20` E2E passed; Mobile & Desktop Lighthouse `100/100/100/100` (`#48994640995`) |
