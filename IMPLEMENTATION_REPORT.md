# RATVIC Implementation Report

This document summarizes every technical fix implemented across the RATVIC monorepo (`frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console`, `packages/*`, and `backend`), root causes, before/after behavior, and verified test evidence through CI `#49000732991`.

---

## 1. Rust Deterministic Engine & Health Stabilization (`P0`)

- **Root Causes:**
  1. Single-container Render Web Service (`backend/Dockerfile`) no longer built/ran `ratvic-rust-engine` after commit `365df5c` (`"stay within single-container RAM/port limits"`), where `main.rs` previously bound `0.0.0.0:8081` ahead of Spring Boot's `$PORT` and `tokio` spawned host-CPU-count threads alongside `-XX:MaxRAMPercentage=75.0`.
  2. Even when Rust was running (`docker-compose` / sidecar), Spring Jackson serialized omitted optional fields (`taxRatePct: null`, `unitPriceTolerancePct: null`), while Rust `serde` `#[serde(default)]` rejected explicit JSON `null` with `HTTP 422 Unprocessable Entity`, causing silent `JAVA_FALLBACK`.
  3. `RustEngineClient` lacked HTTP connect/read timeouts and bounded retries, `HealthController` reported `"status": "UP"` when Rust was down, and persisted `ReconciliationRunEntity` did not record `execution_mode`.
- **Changes Made:**
  - `backend/rust-engine/Cargo.toml` & `src/main.rs`: Configured `RUST_BIND_HOST` (default `0.0.0.0`; `127.0.0.1` when co-located), bounded `RUST_WORKER_THREADS`, trimmed Tokio features (`["rt-multi-thread", "net", "macros"]`), release strip/opt-level, and expanded `/health` payload (`decimalEngine`, `uptimeSeconds`, `version`).
  - `backend/rust-engine/src/reconciler.rs` & `backend/src/main/java/in/ratvic/web/dto/ReconcileDtos.java`: Added null-safe custom `serde` deserializers + `@JsonInclude(JsonInclude.Include.NON_NULL)`.
  - `backend/Dockerfile`, `backend/start.sh`, `docker-compose.yml`: Re-enabled multi-stage Rust build (`CARGO_BUILD_JOBS=2`), loopback startup (`RUST_BIND_HOST=127.0.0.1 RUST_WORKER_THREADS=2`), `-XX:MaxRAMPercentage=65.0`, and `EMBEDDED_RUST_ENGINE=false` + container healthcheck in Docker Compose.
  - `RustEngineClient.java`: Explicit `SimpleClientHttpRequestFactory` timeouts from `ratvic.rust-engine.timeout-ms` (`min(timeoutMs, 1500)` connect, `500..15000ms` read) and bounded `MAX_ATTEMPTS = 2` retry for transient `ResourceAccessException`/`5xx` only.
  - `HealthController.java`: Reports `"status": "UP"` / `"rustEngineStatus": "HEALTHY"` when healthy and truthful `"status": "DEGRADED"` / `"rustEngineUp": false` / `"rustEngineStatus": "UNREACHABLE"` when unreachable.
  - `V16__reconciliation_execution_mode.sql`, `ReconciliationRunEntity.java`, `CustomerAppService.java`, `ReconciliationPreview.tsx`, `ReconciliationWorkbenchPage.tsx`: Persisted and visibly displayed `executionMode` (`RUST_ENGINE` vs `JAVA_FALLBACK` vs `LOCAL_PREVIEW`).

---

## 2. Authentication, OAuth2, Session Security & RBAC (`P0`/`P1`)

- **OAuth Callback & Stateless Request State:** `application.yml` binds both `google` and `linkedin` `redirect-uri` to `"${ratvic.frontend-url}/login/oauth2/code/{registrationId}"`. `HttpCookieOAuth2AuthorizationRequestRepository.java` stores OAuth authorization state in HMAC-SHA256 authenticated cookie `ratvic_oauth2_auth_req`.
- **Session & JWT Precedence:** `SecurityConfig.java` runs stateless (`SessionCreationPolicy.STATELESS`, `NullSecurityContextRepository`, `NullRequestCache`), `JwtAuthenticationFilter` prioritizes `ratvic_access`, `CookieUtil.java` resolves `.ratvic.in` + `SameSite=Lax` across Vercel proxies, and `AuthService.java` blocks `SUSPENDED` and unverified users during login, OAuth, refresh rotation (`refreshSession`), and email verification (`completeEmailVerification`).
- **Origin & Access Control:** Removed wildcard `https://*.vercel.app` CORS in `application-prod.yml` and `backend/render.yaml`; added `OriginValidationFilter` (`403` for untrusted mutations) and `ClientIpResolver`; verified strict RBAC across Customer (`MEMBER`), CRM (`ADMIN`, `CRM_MANAGER`, `SALES_REP`, `MARKETING_MANAGER`, `VIEWER`), and Admin Console (`ADMIN`). Kept Consumer Google/LinkedIn buttons off CRM and Admin Console login screens to enforce internal provisioning policy.

---

## 3. Contact & Consultation Forms (`P1`)

- **Files Changed:** `ContactPage.tsx`, `BookConsultationPage.tsx`, `LeadDtos.java`, `LeadCaptureService.java`, `ContactEnquiryRepository.java`, `ConsultationRequestRepository.java`.
- **Changes Made:** Confirmed zero `"Reconcilliation"` spelling errors across repo and live CMS; added required `*` indicators, `aria-required`/`aria-invalid`/`aria-describedby` error linking, `role="alert"` inline failure banners, `44px+` inputs/buttons, `focus-visible` outlines, client/server phone format validation, hidden `website` honeypot bot trap, and backend `409` duplicate submission protection.

---

## 4. Security Headers, SEO, Performance & Accessibility (`P1`/`P2`)

- Moved inline theme/font scripts to `/theme-init.js` and enforced strict `Content-Security-Policy` (`script-src 'self'`), `Strict-Transport-Security`, and `X-Frame-Options: DENY` across all 4 `vercel.json` files.
- Renamed `frontend/public/robots.txt` to `robots-public.txt` (served via Vite dev/preview plugin locally and `frontend/vercel.json` rewrite on `ratvic.in`) so `app.ratvic.in`, `crm.ratvic.in`, and `console.ratvic.in` dynamically serve `robots-private.txt` (`Disallow: /`) alongside `X-Robots-Tag: noindex, nofollow`.
- Added `Skip to main content` (`#main-content`), `FAQPage` + `SoftwareApplication` JSON-LD, WCAG AA contrasts (`#FFFFFF` on `#007A74`, light-mode `#15803D`/`#B45309`/`#B91C1C`), `/ratvic-logo-64.png`, `400w`/`800w` WebP assets, and `display=optional` Google Fonts.

---

## 5. Automated Verification Summary (`CI #49000732991`)

| Suite | Scope | Verified Result |
| :--- | :--- | :--- |
| **Static Security Audit** | JSON/XML manifests, `V1`–`V16` contiguous Flyway migrations, zero `localStorage` tokens | **Passed** |
| **Rust Engine (`cargo test`)** | Decimal matching, tolerance rules, policy guardrails, `/health`, Jackson `null` compat | **`10` passed, `0` failed** |
| **Backend Maven (`mvn -B test`)** | 8 PostgreSQL Testcontainers integration suites (incl. `RustEngineIntegrationTest`) | **`20` passed, `0` failed, `0` skipped** |
| **Frontend Vitest (`npm test`)** | Design system, `ReconciliationPreview`, SVG diagram, Zod, `resolveBrowserApiBaseUrl` | **`7` passed (`1` file)** |
| **TypeScript + Vite Builds** | `frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console` | **All `4` passed** |
| **Docker + Playwright + Lighthouse (`e2e`)** | Live `rust-engine` Docker `/health` + `RUST_ENGINE` preview, 30+ routes, `320px–1920px`, OAuth, forms, Lighthouse | **`22` Playwright passed; Mobile & Desktop Lighthouse `100/100/100/100`** |

## 6. Visual Homepage & Navigation Redesign (`CI #49069475290`)

- **Cinematic Hero & Obsidian Palette (`frontend/src/pages/HomePage.tsx`, `frontend/public/theme-init.js`, `frontend/index.html`):**
  - Replaced text-dense layout and hero dashboard card with a near-full-screen photography hero (`hero-operations-facility.webp`), directional scrims, headline `"Intelligence. Engineered for Operations."`, two CTAs (`Explore Solutions`, `Book a Demo`), and eager `fetchpriority="high"` preload.
  - Enforced the dark obsidian corporate theme (`#0B0F14` background, `#141A20` surface, `#007A74` primary teal, `#3DDC97` emerald accent, `#E8EDF2` ink) inside `frontend/public/theme-init.js` and kept scroll reveals (`ratvic-reveal-section` in `frontend/src/index.css`) at full opacity with `@media (prefers-reduced-motion: reduce)` fallbacks so WCAG contrast hits `100` across both OS light and dark preferences.
- **Photographic Services, Reconciliation & Industry Storytelling (`HomePage.tsx`, `assets/IMAGE_MANIFEST.md`):**
  - Replaced schematic list boxes with 6 large photography-led Service cards, an editorial Reconciliation split + 5 visual workflow stages paired with `<ReconciliationPreview />` (still calling Rust `RUST_ENGINE`), an asymmetric 5-card photographic Industry bento grid, clean runtime stack & governance pillars grid, FAQ accordion, and final CTA.
- **Streamlined Top Navbar (`frontend/src/components/layout/Navbar.tsx`):**
  - Consolidated desktop primary navigation into `Solutions`, `Industries`, and `Company` dropdowns plus `Sign In` / `Book a Demo` (and authenticated `Dashboard` / account menu), keeping all routes and mobile drawer targets (`44×44px`) intact.
- **Latest Verification (`CI #49069475290`):** `static-security-audit`, `rust-engine`, `backend` (`20` tests), all `4` app builds + Vitest, `22` Playwright E2E checks across `320px–1920px` and 39 routes, and Lighthouse Mobile/Desktop **`100` Perf / `100` A11y / `100` BP / `100` SEO** (Mobile LCP `1.3s`, CLS `0`, TBT `10ms`; Desktop LCP `0.4s`, CLS `0`, TBT `0ms`).

## 7. System-Aware Light & Dark Theme Platform (`CI #49072895551`)

- **Design Tokens & Light Palette (`packages/design-tokens/src/tokens.css`, `packages/design-tokens/src/index.ts`):** Defined matching semantic CSS variables for Dark (`#0B0F14` bg, `#141A20` surface, `#007A74` primary, `#3DDC97` accent, `#E8EDF2` text) and Light (`#F5F7F9` bg, `#FFFFFF` surface, `#EDF2F6` elevated surface, `#007A74` primary, `#168B68` accent/success + `#117054` AA text contrast token, `#18232D` main text, `#647383` secondary text, `#DCE3E9` borders) plus `.ratvic-media-surface` and `.ratvic-media-chip` so photography overlays keep dark scrim contrast in both modes.
- **Zero-Flash Boot & Live OS Tracking (`packages/ui/src/theme.ts`, all 4 `public/theme-init.js` scripts, all 4 `App.tsx` roots):** Synchronous `<head>` script reads `ratvic_theme` preference cookie (defaulting to `system`) and resolves OS `prefers-color-scheme` before body render (`0` flash), while `useSystemThemeSync()` subscribes to live `matchMedia` change events across public, auth, customer-app, admin-console, and CRM apps.
- **Settings Selector & Theme-Aware Diagrams:** Added `System` / `Light` / `Dark` selector to `OrganizationSettingsPage` (`apps/customer-app/src/pages/GovernancePages.tsx`) persisted across `.ratvic.in` subdomains cleanly via first-party cookie (zero `localStorage` usage), and updated SVG arrow markers/edges in `ArchitectureDiagram.tsx` to CSS custom properties.
- **Verification (`CI #49072895551`):** `8` Vitest tests, all `4` app TypeScript builds, `24` Playwright E2E tests (`OS Light`, `OS Dark`, live `emulateMedia`, mobile `320/390/414px`, auth flows, and all `14` customer portal routes on `app.localhost` with mocked portal APIs), and Lighthouse `100/100/100/100` (audited under Light Mode).
