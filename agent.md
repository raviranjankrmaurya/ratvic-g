# RATVIC Engineering Agent Log (`agent.md`)

Persistent project runbook documenting system architecture, verified fixes, commands, test results, and deployment status.

---

## Current Project Status (`2026-12-13`)

### Verified Completed Work
6. **System-Aware Light & Dark Theme Platform Implementation (`3e74e5b`)**
   - **Design Tokens (`packages/design-tokens/src/tokens.css`, `index.ts`):** Updated Dark (`#0B0F14` bg, `#141A20` surface, `#007A74` primary, `#3DDC97` accent, `#E8EDF2` text) and Light (`#F5F7F9` bg, `#FFFFFF` surface, `#EDF2F6` elevated hover, `#007A74` primary, `#168B68` accent/success with `#117054` high-contrast text variant, `#18232D` main text, `#647383` secondary text, `#DCE3E9` borders) CSS variables and semantic overrides across all public, auth, and portal components, adding `.ratvic-media-surface` & `.ratvic-media-chip` so photography overlays preserve crisp light ink over dark imagery in both OS modes.
   - **Zero-Flash Pre-Paint Init & Live Sync (`packages/ui/src/theme.ts`, all 4 `public/theme-init.js` scripts, all 4 root `App.tsx` files):** Synchronously applies OS `prefers-color-scheme` (or explicit `ratvic_theme` cookie preference across `.ratvic.in` subdomains without touching forbidden `localStorage`) before initial render and listens live to `matchMedia` `change` events across open sessions. Added explicit **Appearance (`System` / `Light` / `Dark`)** controls inside Customer App `OrganizationSettingsPage` (`apps/customer-app/src/pages/GovernancePages.tsx`).
   - **Theme-Aware Diagrams (`frontend/src/components/diagrams/ArchitectureDiagram.tsx`):** Converted marker arrowheads and edge strokes from hardcoded hex colors to semantic CSS variables.
   - **Verification (`CI #49072895551`):** `8` Vitest unit tests passed (including live OS change + `System/Light/Dark` persistence tests), all `4` Vite TypeScript builds passed, `24` Playwright E2E checks passed (OS Light, OS Dark, live `emulateMedia` changes, `/login`, `/signup`, `/onboarding`, mobile `320/390/414px` in both themes, plus all 14 `app.localhost` portal routes with mocked portal APIs), and Lighthouse Mobile/Desktop (audited in OS Light Mode) scored **`100` Perf / `100` A11y / `100` BP / `100` SEO** (`Mobile LCP 1.3s, TBT 20ms, CLS 0`; `Desktop LCP 0.4s, TBT 0ms, CLS 0`). Verified live `https://ratvic.in/` and `https://ratvic.in/login` rendering in both Light and Dark Chrome modes.
5. **Public Website Visual & Navigation Redesign (`https://ratvic.in`)**
   - **Hero & Layout Refactor:** Replaced text-heavy/dashboard hero in `frontend/src/pages/HomePage.tsx` with a full-viewport (`~100svh` desktop) industrial automation photography hero (`hero-operations-facility.webp`), directional obsidian scrims, subtle GPU scroll parallax (`prefers-reduced-motion` guarded), headline `"Intelligence. Engineered for Operations."`, dual CTAs (`Explore Solutions`, `Book a Demo`), and dark media surface isolation.
   - **Visual Service, Reconciliation & Industry Storytelling:** Replaced dense schematic cards with 6 original dark photographic Service cards, image-led 5-stage Invoice & PO Reconciliation showcase paired directly with the live Rust-backed `<ReconciliationPreview />` sandbox, 5-card asymmetric Industries bento grid (`Manufacturing`, `Export & Supply Chain`, `Financial Operations`, `Logistics`, `Professional Services`), concise architectural trust/stack band, and governance FAQ accordion.
   - **Minimal Top Navigation:** Simplified `frontend/src/components/layout/Navbar.tsx` desktop navigation to `Solutions`, `Industries`, and `Company` dropdown menus plus `Sign In` / `Book a Demo` (and authenticated `Dashboard` / account dropdown), preserving mobile `44×44px` toggle (`#mobile-nav-drawer`), Escape close, and auth state handling.
   - **Visual Assets & Preload:** Exported 28 compressed WebP image variants across 13 original photography visuals (`546.8 KB` total; 44.4 KB `1440×810` hero, 6.9–41.3 KB responsive variants) documented in `assets/IMAGE_MANIFEST.md` and preloaded hero LCP image in `frontend/index.html`.
   - **Latest CI & Live Verification (`CI #49069475290`):** `22` Playwright E2E checks passed (all 39 routes, `320px–1920px` zero overflow, OAuth, Rust reconciliation preview), and Lighthouse Mobile/Desktop **`100` Perf / `100` A11y / `100` BP / `100` SEO** (Mobile FCP `0.9s`, LCP `1.3s`, TBT `10ms`, CLS `0`; Desktop FCP `0.2s`, LCP `0.4s`, TBT `0ms`, CLS `0`).

### Previous Production Stabilization (`2026-12-12`)
1. **Rust Deterministic Engine Restoration & Stabilization (`P0`)**
   - **Root Cause:** Production Render service (`ratvic-g.onrender.com`) ran a Java-only `backend/Dockerfile` without the Rust binary, while earlier `0.0.0.0:8081` co-located binding conflicted with Render's `$PORT` scanner. Additionally, `serde`'s `#[serde(default)]` rejected explicit JSON `null` optional fields (`taxRatePct`, tolerances) from Java Jackson with HTTP `422`, and `RestClient` lacked timeouts/bounded retries.
   - **Fixes:** Restored multi-stage Rust build in `backend/Dockerfile` (`CARGO_BUILD_JOBS=2`), loopback co-located startup in `backend/start.sh` (`RUST_BIND_HOST=127.0.0.1`, `RUST_WORKER_THREADS=2`, JVM `-XX:MaxRAMPercentage=65.0`), configurable `RUST_BIND_HOST` & `RUST_WORKER_THREADS` + trimmed Tokio features in `backend/rust-engine/`, explicit `RustEngineClient` connect/read timeouts & bounded 2-attempt retries, truthful `UP` / `DEGRADED` status in `HealthController.java`, null-safe deserializers in `reconciler.rs` + `@JsonInclude(NON_NULL)` in `ReconcileDtos.java`, `V16__reconciliation_execution_mode.sql`, and honest `RUST_ENGINE` vs `JAVA_FALLBACK` UI disclosure in `ReconciliationPreview.tsx` and `ReconciliationWorkbenchPage.tsx`.
   - **Live Evidence:** All 5 hosts (`ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`, `ratvic-g.onrender.com`) return `{"status":"UP","rustEngineUp":true,"rustEngineStatus":"HEALTHY"}`, and live `POST https://ratvic.in/api/v1/public/reconcile-preview` executes with `"executionMode":"RUST_ENGINE"` for both `AUTO_APPROVE` and `HOLD_FOR_HUMAN_APPROVAL`.
2. **OAuth2, Sessions & RBAC (`P0`/`P1`)**
   - OAuth callbacks locked to `${ratvic.frontend-url}/login/oauth2/code/{registrationId}` (`https://ratvic.in/...` in prod), persisted in HMAC-SHA256 cookie `ratvic_oauth2_auth_req`.
   - `SecurityConfig` runs strictly `STATELESS` (`NullSecurityContextRepository`, `NullRequestCache`); `JwtAuthenticationFilter` prioritizes `ratvic_access`; `CookieUtil` sets `Domain=.ratvic.in; Secure; HttpOnly; SameSite=Lax`; `AuthService` rejects `SUSPENDED` & unverified accounts on login, OAuth, refresh (`refreshSession`), and OTP verification (`completeEmailVerification`).
   - Removed wildcard `https://*.vercel.app` CORS; enforced `OriginValidationFilter` (`403` on untrusted cross-origin mutations) and backend RBAC (`MEMBER`, `CRM_MANAGER`, `ADMIN`). CRM and Admin Console intentionally preserve credential/RBAC gating rather than public consumer OAuth buttons.
3. **Contact & Consultation Forms (`P1`)**
   - Confirmed zero `Reconcilliation` spelling typos in repo and live CMS API; added required `*` markers, `aria-required`/`aria-invalid`/`aria-describedby`, `role="alert"` error banners, `44px+` inputs/buttons, `website` honeypot anti-spam trap, and `409` duplicate submission protection.
4. **Security Headers, SEO Isolation, Performance & Accessibility (`P1`/`P2`)**
   - Externalized `/theme-init.js` + strict `Content-Security-Policy` (`script-src 'self'`), `HSTS`, `X-Frame-Options: DENY`.
   - Moved `public/robots.txt` to `robots-public.txt` (with local Vite plugin + `vercel.json` rewrite) so private portals (`app`, `crm`, `console.ratvic.in`) serve `Disallow: /` + `X-Robots-Tag: noindex, nofollow`, while `ratvic.in` serves `Allow: /` + `Sitemap: https://ratvic.in/sitemap.xml` (`34` URLs).
   - Verified `#FFFFFF` on `#007A74` (`5.20:1`), `#main-content` skip link, `FAQPage` & `SoftwareApplication` JSON-LD, `/ratvic-logo-64.png`, `400w`/`800w` WebP compression, and `display=optional` fonts.

### Latest CI & Live Verification Results (`CI #49000732991`)
- `static-security-audit`: Passed (`V1`–`V16` contiguous, zero `localStorage` tokens, valid JSON/XML).
- `rust-engine`: `10` Rust unit tests passed, release build passed.
- `backend`: `20` Maven PostgreSQL Testcontainers tests passed (`0` failed, `0` skipped — includes `RustEngineIntegrationTest` degraded/recovery/retry checks, OAuth, RBAC, and lead duplicate/honeypot tests).
- `frontend-and-apps`: All `4` Vite TypeScript builds + `7` Vitest unit tests passed.
- `e2e`: Live Docker Compose `rust-engine` (`rustEngineUp: true`, `executionMode: RUST_ENGINE`), `22` Playwright E2E checks passed (`320px–1920px` zero overflow, OAuth 302s, form accessibility), and Lighthouse Mobile/Desktop **`100` Perf / `100` A11y / `100` BP / `100` SEO** (Mobile LCP `1.6s`, CLS `0`, TBT `30ms`; Desktop LCP `0.4s`, CLS `0`, TBT `0ms`; field INP unavailable due to lack of CrUX traffic).

### Blocked / Pending Manual Actions
1. **Live Interactive Google & LinkedIn Sign-In**: Blocked here pending authorized test credentials and operator verification in Google Cloud Console (`https://ratvic.in/login/oauth2/code/google`) and LinkedIn Developer Portal (`https://ratvic.in/login/oauth2/code/linkedin`).
2. **Hosting Env Hygiene**: Confirm `CORS_ALLOWED_ORIGINS` (without `https://*.vercel.app`) & `COOKIE_SAME_SITE=Lax` in Render dashboard UI; delete stale `VITE_API_BASE_URL=https://api.ratvic.in` in Vercel UI.
3. **Google Search Console**: Verify DNS TXT ownership and submit `https://ratvic.in/sitemap.xml`.
4. **Screen-Reader Audit**: Run manual VoiceOver / NVDA review inside signed-in portal dashboards.

---

## Key Commands & Architecture Notes

- **CI Pipeline:** `.github/workflows/ci.yml` (`static-security-audit`, `rust-engine`, `backend`, `frontend-and-apps`, `e2e`).
- **Docker Compose Local Stack:** `docker compose up --build` sets `EMBEDDED_RUST_ENGINE="false"` on `backend` so Compose exercises standalone `http://rust-engine:8081` (`RUST_BIND_HOST=0.0.0.0`).
- **Render Single-Container Prod (`backend/Dockerfile` + `backend/start.sh`):** Boots embedded `/app/ratvic-rust-engine` bound strictly to `127.0.0.1:8081` (`RUST_WORKER_THREADS=2`) so it never steals Render's `0.0.0.0:$PORT` port scan from Java (`-XX:MaxRAMPercentage=65.0`).
- **No `localStorage` Tokens & CSP Rules:** CI fails on `localStorage.{getItem,setItem,removeItem}`; keep auth in `HttpOnly` `.ratvic.in` cookies and keep theme/font initialization inside `/theme-init.js`.
