# RATVIC Audit Report (P0 / P1 / P2)

**Audit Date:** 2026-12-12  
**Repository:** `https://github.com/raviranjankrmaurya/ratvic-g`  
**Verified Production Hosts:** `https://ratvic.in`, `https://app.ratvic.in`, `https://crm.ratvic.in`, `https://console.ratvic.in`, `https://ratvic-g.onrender.com`

---

## Priority Findings Summary

| ID | Priority | Issue | Affected URL(s) | Affected File / Component | Status | Verification Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P0-01** | **P0** | Google & LinkedIn OAuth `redirect_uri_mismatch` (`ratvic-g.onrender.com` instead of `ratvic.in`) | `ratvic.in/oauth2/authorization/{google,linkedin}` | `backend/src/main/resources/application.yml`, `frontend/vercel.json`, `RatvicProperties.java` | **Fixed & Deployed** | Live `curl` `Location` confirmed `https://ratvic.in/login/oauth2/code/{google,linkedin}`; CI `#48994640995` passed |
| **P0-02** | **P0** | Post-OAuth `/onboarding` `"Sign in required"` loop due to `JSESSIONID` `OAuth2AuthenticationToken` shadowing JWT | `ratvic.in/onboarding`, `ratvic.in/api/v1/auth/me` | `SecurityConfig.java`, `JwtAuthenticationFilter.java`, `AuthController.java`, `OAuth2SuccessHandler.java`, `AuthContext.tsx` | **Fixed & Deployed** | Live `GET /api/v1/auth/me` returns `401` with zero `JSESSIONID`; `OAuthAndSecurityIntegrationTest` tests JWT priority |
| **P0-03** | **P0** | Cross-subdomain `.ratvic.in` auth cookie dropped behind Vercel -> Render proxy; Safari ITP `SameSite=None` rejection | `ratvic.in/api/*`, `app.ratvic.in/api/*` | `CookieUtil.java`, `application-prod.yml`, `render.yaml` | **Fixed & Deployed** | Live `POST /api/v1/auth/logout` (`Origin: https://ratvic.in`) emits `Domain=.ratvic.in; Secure; HttpOnly; SameSite=Lax` |
| **P0-04** | **P0** | Volatile single-JVM OAuth state (`authorization_request_not_found` on restarts/multi-instance) | `ratvic.in/login/oauth2/code/*` | `HttpCookieOAuth2AuthorizationRequestRepository.java`, `SecurityConfig.java` | **Fixed & Deployed** | Live `Set-Cookie: ratvic_oauth2_auth_req=<HMAC>; Max-Age=300; HttpOnly; SameSite=Lax` |
| **P0-05** | **P0** | Portal apps lacked same-origin `/api/*` rewrites & hit unresolvable `api.ratvic.in` | `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in` | `apps/*/vercel.json`, `packages/api-client/src/index.ts`, `frontend/src/lib/api.ts` | **Fixed & Deployed** | Live `https://{app,crm,console,}.ratvic.in/api/v1/health` return `200`; unit tested in `ui.test.tsx` |
| **P0-06** | **P0** | Wildcard `https://*.vercel.app` credentialed CORS & missing OAuth suspension/unverified checks/origin validation | Backend `/api/**`, `/oauth2/**` | `application-prod.yml`, `render.yaml`, `OriginValidationFilter.java`, `OAuth2SuccessHandler.java`, `OAuth2FailureHandler.java`, `AuthService.java` | **Fixed (Code + CI)** | Live `POST /api/v1/auth/logout` with `Origin: https://evil.vercel.app` -> `403`; CI `18` backend tests passed |
| **P1-01** | **P1** | Private portal hosts (`app`, `crm`, `console.ratvic.in`) served `robots.txt` `Allow: /` and `index,follow` HTML | `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in` | `frontend/vercel.json`, `frontend/public/robots-public.txt`, `frontend/public/robots-private.txt`, `frontend/src/App.tsx`, `apps/*/index.html` | **Fixed & Verified** | Live `X-Robots-Tag: noindex, nofollow` verified; `/robots.txt` rewrite unblocked by moving static file to `robots-public.txt` |
| **P1-02** | **P1** | Missing strict `Content-Security-Policy` header (inline `<script>` & `onload` font handler) | All 4 domains | `frontend/public/theme-init.js`, `frontend/index.html`, `apps/*/index.html`, `*/vercel.json` | **Fixed & Deployed** | Live `curl` verified strict `CSP` (`script-src 'self'`), `HSTS`, `X-Frame-Options: DENY`, and `theme-init.js=200` on all 4 hosts |
| **P1-03** | **P1** | Missing Skip Navigation (`Skip to main content`), `FAQPage` & `SoftwareApplication` JSON-LD | `ratvic.in/`, `/solutions/invoice-po-reconciliation` | `PublicLayout.tsx`, `HomePage.tsx`, `ReconciliationSolutionPage.tsx` | **Fixed & Verified** | `20` Playwright E2E assertions & CI Lighthouse `100` SEO/A11y passed (`#48996448058`) |
| **P1-04** | **P1** | WCAG contrast (`#FFFFFF` on `#007A74` `5.20:1`; light-mode `#15803D`/`#B45309`/`#B91C1C`), Mobile LCP (`3.8s` -> `1.6s`), Mobile CLS (`0`) | `ratvic.in` + auth + portals | `tokens.css`, `MotionPrimitives.tsx`, `Navbar.tsx`, `frontend/public/assets/images/*`, auth pages | **Fixed & Verified** | CI Lighthouse `#48996448058`: `100` Perf / `100` A11y / `100` BP / `100` SEO (`0` CLS) |
| **P2-01** | **P2** | Portal login `min-h-[44px]` button targets, explicit `width`/`height` logo dims, and `apps/customer-app` Google/LinkedIn SSO links | `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in` | `apps/customer-app/src/App.tsx`, `apps/crm/src/App.tsx`, `apps/admin-console/src/App.tsx`, `ContactPage.tsx`, `BookConsultationPage.tsx` | **Fixed & Verified** | Verified in CI builds across all 4 apps + Playwright (`#48996448058`) |

---

## Remaining Manual / External Items

1. **Google Cloud Console & LinkedIn Developer Portal**: Operator must confirm `https://ratvic.in/login/oauth2/code/google` and `https://ratvic.in/login/oauth2/code/linkedin` are added in provider OAuth dashboards, then run a real-user browser login test.
2. **Render Dashboard Env Cleanup**: Confirm `CORS_ALLOWED_ORIGINS` (without `https://*.vercel.app`) and `COOKIE_SAME_SITE=Lax` in Render's UI environment settings.
3. **Vercel Env Cleanup**: Remove stale `VITE_API_BASE_URL=https://api.ratvic.in` from Vercel dashboard (already bypassed at runtime by `resolveBrowserApiBaseUrl`).
4. **Google Search Console**: Verify `ratvic.in` DNS TXT ownership and submit `https://ratvic.in/sitemap.xml`.
