# RATVIC — Final Production Verification & Audit Report

**Audit Date:** December 13, 2026  
**Scope:** `https://ratvic.in/`, `https://ratvic.in/login`, `https://app.ratvic.in/`, `https://crm.ratvic.in/`, `https://console.ratvic.in/`  
**Verified Code Commit SHA:** `427bce249d10270c971d725f981979aa39afcb06` (`main`)  
**Vercel Production Deployment ID:** `dpl_HjzYaj8kTifhsSdNDWvKYUWK6anK` (`prj_4ObMogr0OrHww1HfSXplWuP8K5Rn` / `ratvic-g`, state `READY`)  
**GitHub Actions CI Run:** `49141473357` (`8/8` jobs `success`)

---

## 1. Root Cause Analysis & Fixes Applied

### Issue A — CSS Asset Verification (`index-7c2e643f.css`)
- **Initial Symptom:** Earlier external inspections reported `index-7c2e643f.css` missing while live CSS hashes could not be matched consistently.
- **Root Cause Discovered:**
  1. `index-7c2e643f.css` was an older superseded Vite asset hash replaced by later builds (`index-CjAGwCcd.css` on commit `122fd15496c135e3c5905a0a5573a9dce3d0d642`, and `index-CSdXNBbG.css` on `6ce69b916e2d02c1ca13ed6b52f4f4263caf3fcf`).
  2. `frontend/vercel.json` (and `apps/*/vercel.json`) used a catch-all SPA rewrite `{"source": "/(.*)", "destination": "/index.html"}`. Because of that wildcard, any request to a stale or missing `/assets/*.css` path (including `/assets/index-7c2e643f.css`) returned `HTTP/2 200` with `content-type: text/html; charset=utf-8` (`index.html`) instead of HTTP `404`, masking missing asset diagnostics.
  3. Notice also that all five production aliases (`ratvic.in`, `www.ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) route through Vercel project `ratvic-g` (`frontend/vercel.json`) and dynamically mount portal bundles via `resolvePortalMode()` in `frontend/src/App.tsx`.
- **Fix Applied:**
  - Updated `frontend/vercel.json`, `apps/customer-app/vercel.json`, `apps/crm/vercel.json`, and `apps/admin-console/vercel.json` SPA catch-all rewrite from `"/(.*)"` to `"/((?!assets/).*)"` so SPA routes continue resolving to `/index.html` while stale or missing `/assets/*` paths truthfully return `HTTP 404`.
- **Before / After Evidence:**
  - Before (`122fd15`): `GET https://ratvic.in/assets/index-7c2e643f.css` -> `200 text/html; charset=utf-8`; active CSS was `/assets/index-CjAGwCcd.css` (`200 text/css; charset=utf-8`, `69,672` bytes).
  - After (`6ce69b9`): `GET https://ratvic.in/assets/index-7c2e643f.css` -> `404 text/plain; charset=utf-8`; active CSS across all five aliases is `/assets/index-CSdXNBbG.css` (`200 text/css; charset=utf-8`, `69,714` bytes).

### Issue B — Actual Font Rendering Verification
- **Architecture Inspected:**
  - All 4 frontend packages (`frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console`) bundle self-hosted `@fontsource-variable/lexend-deca` (`100 900`), `@fontsource-variable/open-sans` (`300 800`), and `@fontsource-variable/roboto-mono` (`100 700`) via `src/main.tsx` and map semantic CSS variables inside `packages/design-tokens/src/tokens.css` and each app's `tailwind.config.js` / `src/index.css`.
  - `packages/design-tokens/src/viteFontPreload.ts` injects `<link rel="preload" as="font" type="font/woff2" crossorigin="anonymous">` strictly for the two critical above-the-fold Latin variable WOFF2 files (`lexend-deca-latin-wght-normal-*.woff2` and `open-sans-latin-wght-normal-*.woff2`), preventing duplicate downloads and render-blocking font requests.
- **Root Cause Check:** No font regression or missing `@font-face` existed; CSS declares all 19 subset WOFF2 files (`unicode-range`), all 19 return `HTTP 200 font/woff2`, and browsers download only the 3 Latin subset WOFF2 files needed.

---

## 2. Live Production Asset & Deployment Inventory (`6ce69b9` / `dpl_5GNPoK4CeyBaTbGBdr2XZLhWczzc`)

- **Vercel Project:** `prj_4ObMogr0OrHww1HfSXplWuP8K5Rn` (`ratvic-g`, Framework: `vite`, Regions: `iad1`)
- **Aliases Verified on `dpl_5GNPoK4CeyBaTbGBdr2XZLhWczzc`:** `ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`, `www.ratvic.in`, `ratvic-g-mu.vercel.app`
- **Production HTML Assets Referenced & Verified HTTP 200:**
  - CSS: `/assets/index-CSdXNBbG.css` (`HTTP 200`, `text/css; charset=utf-8`, `69,714` bytes)
  - Entry JS (Vercel production build): `/assets/index-Bl_38g0x.js` (`HTTP 200`, `application/javascript; charset=utf-8`, `158,633` bytes)
  - Shared Chunks: `/assets/vendor-BoGjCVii.js` (`HTTP 200`, `165,476` bytes), `/assets/query-EEVHg9P0.js` (`HTTP 200`, `42,189` bytes), `/theme-init.js` (`HTTP 200`, `1,032` bytes)
  - Preloaded Latin WOFF2:
    - `/assets/lexend-deca-latin-wght-normal-Cz7ZdjVl.woff2` (`HTTP 200`, `font/woff2`, `39,680` bytes)
    - `/assets/open-sans-latin-wght-normal-CWNzRldh.woff2` (`HTTP 200`, `font/woff2`, `48,320` bytes)
  - On-demand Latin Mono WOFF2:
    - `/assets/roboto-mono-latin-wght-normal-CZtBPCCa.woff2` (`HTTP 200`, `font/woff2`, `32,796` bytes)
  - All 19 `@font-face` WOFF2 files inside CSS verified `HTTP 200 font/woff2`.
- **Standalone Build Verification Across All 4 Packages (`tsc && vite build`):**
  - `frontend`: `index-CSdXNBbG.css` + `19/19` WOFF2 + `vitest run` (`10/10` passed)
  - `apps/customer-app`: `index-DuBQWrMY.css` + `19/19` WOFF2
  - `apps/admin-console`: `index-C9S1_g5L.css` + `19/19` WOFF2
  - `apps/crm`: `index-B8VH3yAY.css` + `19/19` WOFF2

---

## 3. Chrome DevTools Protocol (CDP) Rendered Font Evidence

All five live URLs returned `document.fonts.check() === true` for `Lexend Deca Variable` (`400`, `600`), `Open Sans Variable` (`400`, `600`), and `Roboto Mono Variable` (`400`, `500`), with `0` console errors and `0` asset errors:

| Production URL | H1 Platform Font (`CSS.getPlatformFontsForNode`) | Body / Paragraph / Input / Button Platform Font | Technical / Mono Platform Font |
|---|---|---|---|
| `https://ratvic.in/` | `Lexend Deca` (`LexendDeca-Medium`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://ratvic.in/login` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, button + typed `#login-email` input `16 glyphs`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://app.ratvic.in/` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://crm.ratvic.in/` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://console.ratvic.in/` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular` / `RobotoMono-Bold`, `isCustomFont: true`) |

---

## 4. Responsive Layout Verification (`1440px`, `1024px`, `768px`, `390px`, `320px`)

Tested all five production URLs post-deploy (`6ce69b9` / `dpl_5GNPoK4CeyBaTbGBdr2XZLhWczzc`) plus Light/Dark multi-route checks (`/solutions/invoice-po-reconciliation`, `/contact`, `/signup`, `/forgot-password`):
- `1440px`: `scrollWidth === 1440`, `overflowX: false`, `clippedCount: 0`, header controls non-overlapping.
- `1024px`: `scrollWidth === 1024`, `overflowX: false`, `clippedCount: 0`.
- `768px`: `scrollWidth === 768`, `overflowX: false`, `clippedCount: 0`.
- `390px`: `scrollWidth === 390`, `overflowX: false`, `clippedCount: 0`, mobile `#mobile-nav-drawer` opens & closes via Escape cleanly.
- `320px`: `scrollWidth === 320`, `overflowX: false`, `clippedCount: 0`, auth inputs and portal forms remain within viewport bounds.
- Scrolled image integrity check (`https://ratvic.in/`): `15/15` images loaded (`broken: []`).

---

## 5. Business Email Login Incident, Auth Fixes & Verification

### Root Causes Identified & Fixed (`341411c`, `427bce2`)
1. **Raw `@Email` DTO & Frontend Schema Rejection on Whitespace / Trailing Dots (`P0`):**
   - *Before (reproduced live at `99dec52`):* `POST /api/v1/auth/login` with `{"email":" employee@company.com ",...}` or `"employee@company.com."` returned `HTTP 400 VALIDATION_ERROR` (`"must be a well-formed email address"`) from Hibernate `@Email` before `AuthService.login` trimmed input; Zod `z.string().email()` schemas in `frontend/src/pages/auth/*` and `packages/validation` rejected whitespace-padded work emails client-side.
   - *Fix:* Removed raw `@Email` annotations from request DTOs in `AuthDtos.java` (preserving `@NotBlank` and pattern constraints), added `.trim()` across `packages/validation/src/index.ts`, `LoginPage.tsx`, `SignUpPage.tsx`, `VerifyEmailPage.tsx`, `ForgotPasswordPage.tsx`, and portal login forms (`apps/customer-app/src/App.tsx`, `apps/crm/src/App.tsx`, `apps/admin-console/src/App.tsx`).
2. **Inconsistent Lookup Normalization & `DISABLED` Account Gap (`P0`):**
   - *Before:* `AuthService.login`, `verifyOtp`, `resendOtp`, `forgotPassword`, `resetPassword`, and `upsertOAuthLogin` applied only `.trim().toLowerCase()`, unlike `signUp` / `changeEmail` / `adminCreateUser` which normalized domains via `IDN.toASCII` Punycode and stripped trailing dots. Separately, `AuthService.login`, `refreshSession`, `upsertOAuthLogin`, `completeEmailVerification`, and `JwtAuthenticationFilter` checked `"SUSPENDED"` but omitted `"DISABLED"`.
   - *Fix:* Added `EmailDomainSecurityService.normalizeForLookup(rawEmail)` (canonical trim + lowercase + trailing dot removal + `IDN.toASCII`, intentionally **without** disposable-blocklist or MX checks during login) and wired it into all lookup/auth methods; aligned `"SUSPENDED"` + `"DISABLED"` checks in `AuthService` and `JwtAuthenticationFilter`.
3. **DNS MX/A/AAAA Lookup Fragility & NAT Rate-Limit Contention (`P1`):**
   - *Before:* `EmailDomainSecurityService.jndiMxCheck` queried `{"MX","A","AAAA"}` in a single JNDI call (rejecting `MX`-less domains that had an `A` record such as `company.in`), and `RateLimitFilter` charged read-only `GET /api/v1/auth/me` & `/auth/sessions` requests against the `/api/v1/auth/login` `40/min` bucket.
   - *Fix:* Updated `jndiMxCheck` to query `MX` first then `A`/`AAAA` individually (rejecting only explicit RFC 7505 Null MX without address fallback or domains missing all records), and excluded `GET /api/v1/auth/me` and `GET /api/v1/auth/sessions` from `RateLimitFilter`.
4. **Portal Login Inline Alert & Verification/Remediation Parity (`P1`):**
   - *Fix:* Added inline `role="alert"` error banners to `LoginPage.tsx`, `apps/customer-app/src/App.tsx`, `apps/crm/src/App.tsx`, and `apps/admin-console/src/App.tsx`, added `noValidate` + busy states, and exposed verification/remediation links when `EMAIL_NOT_VERIFIED` or `DISPOSABLE_EMAIL_REMEDIATION_REQUIRED` is returned on portal logins.

### Separated Verification Evidence (`427bce2`)
- **Source-Code Inspection:** Verified via static security audit (`V1..V19` contiguous Flyway migrations, valid JSON/XML manifests, zero `localStorage` token usage) and full auth call-path review (`docs/audits/initial-auth-audit-findings.md`).
- **Local Automated Tests:**
  - Backend unit suites (`javac --release 21` + JUnit 5 `JupiterTestEngine` + ByteBuddy Mockito agent): **6/6 passed** (`EmailDomainSecurityServiceUnitTest`, `EmailProtectionWorkflowUnitTest`).
  - Frontend Vitest (`frontend`): **11/11 passed** (including `loginSchema` / `signUpSchema` corporate emails and `LoginPage` trimmed submit + inline `role="alert"` test).
  - Frontend TypeScript & Vite production builds: **4/4 passed** (`frontend`, `apps/customer-app`, `apps/admin-console`, `apps/crm`).
- **GitHub Actions CI (`RATVIC CI` run `49141473357`):**
  - `static-security-audit`: **PASS** (`5s`).
  - `rust-engine`: **PASS** (`cargo test` **10/10 passed**, `cargo build --release`).
  - `backend` (`mvn -B test` with Testcontainers PostgreSQL `V1..V19`): **PASS** (**33/33 passed**, `0` failures, `0` skipped — including `AuthIntegrationTest.businessAndEnterpriseEmailLoginMatrixAndPortalRoleIsolation` covering `employee@company.com`, `accounts@company.in`, `admin@manufacturing-company.com`, `finance@exportcompany.in`, `user@custom-domain.org`, `gmail.com`, `outlook.com`, `zoho.com`, whitespace/mixed-case/trailing-dot login, `MEMBER`/`CRM_MANAGER`/`ADMIN` RBAC isolation, wrong password, and `DISABLED` account rejection).
  - `frontend-and-apps`: **PASS** across all 4 packages.
  - `e2e` (Docker Compose PostgreSQL + Redis + Rust Engine + Spring Boot + Chromium Playwright + Lighthouse): **PASS** (**30/30 Playwright tests passed** across desktop & mobile Chromium, including mocked authenticated portal workflows & `403` RBAC gates across `app.localhost`, `crm.localhost`, `console.localhost`; **Lighthouse Mobile/Desktop `100` Perf / `100` A11y / `100` BP / `100` SEO**, Mobile `LCP 1.5s`, Desktop `LCP 0.4s`).
- **Production HTTP & Browser Verification (Live after `427bce2` / `dpl_HjzYaj8kTifhsSdNDWvKYUWK6anK`):**
  - `GET https://ratvic.in/api/v1/health` -> `HTTP 200`, `{"status":"UP","rustEngineUp":true,"rustEngineStatus":"HEALTHY"}`.
  - Live browser & curl probes across `https://ratvic.in/login`, `https://app.ratvic.in/`, `https://crm.ratvic.in/`, `https://console.ratvic.in/` submitting `"  employee@company.com  "`, `"  finance@exportcompany.in  "`, `"  admin@manufacturing-company.com  "`, and `"accounts@company.in."` returned **`HTTP 401 INVALID_CREDENTIALS`** with visible inline `role="alert": "Invalid email or password."` (previously `HTTP 400 VALIDATION_ERROR`), `0` console errors, `0` horizontal overflow at `1440px` and `390px`, and `HTTP 200` on `/assets/index-CSdXNBbG.css`, `/assets/index-CnS_D5PV.js`, and WOFF2 fonts.
  - **Live Authenticated Dashboards (`app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`):** **BLOCKED** — interactive production credentials and email-inbox OTP access are unavailable in this automated session; protected endpoints cleanly enforce `401` and are not bypassed. (Live `employee@company.com` signup returned `201 VERIFICATION_REQUIRED`, while non-existent test domains without DNS records such as `manufacturing-company.com`, `exportcompany.in`, and `custom-domain.org` continue to be rejected on signup when `AUTH_VERIFY_EMAIL_MX=true`.)

---

## 6. Files Modified

- `backend/src/main/java/in/ratvic/web/dto/AuthDtos.java`
- `backend/src/main/java/in/ratvic/service/EmailDomainSecurityService.java`
- `backend/src/main/java/in/ratvic/service/AuthService.java`
- `backend/src/main/java/in/ratvic/security/JwtAuthenticationFilter.java`
- `backend/src/main/java/in/ratvic/config/RateLimitFilter.java`
- `backend/src/test/java/in/ratvic/EmailProtectionWorkflowUnitTest.java`
- `backend/src/test/java/in/ratvic/AuthIntegrationTest.java`
- `packages/validation/src/index.ts`
- `frontend/src/pages/auth/LoginPage.tsx`
- `frontend/src/pages/auth/SignUpPage.tsx`
- `frontend/src/pages/auth/VerifyEmailPage.tsx`
- `frontend/src/pages/auth/ForgotPasswordPage.tsx`
- `apps/customer-app/src/App.tsx`
- `apps/crm/src/App.tsx`
- `apps/admin-console/src/App.tsx`
- `frontend/src/__tests__/ui.test.tsx`
- `frontend/e2e/ratvic.spec.ts`
- `docs/audits/initial-auth-audit-findings.md`
- `docs/audits/ratvic-final-production-verification.md`
- `agent.md`
