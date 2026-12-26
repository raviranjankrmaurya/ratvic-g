# RATVIC — Security & Access Control Audit

**Audit Date:** 2026-12-26  
**Scope:** Live browser security headers / auth gates / API traffic verification plus codebase security review across Spring Boot backend, Vercel frontend edge rules, and internal Python/Rust services.  
**Safety Compliance:** Zero credential harvesting, zero unauthorized privilege escalation tests, zero destructive probing.

---

## 1. Security Control Matrix (Verified Status)

| Control Area | Status | Evidence (Code & Live Observation) |
| --- | --- | --- |
| **Session Cookies (`HttpOnly`, `Secure`, `SameSite`)** | **PASS** | `CookieUtil.java` sets `httpOnly(true)`, `secure(properties.getCookies().isSecure())`, `path("/")` on `ratvic_access` and `path("/api/v1/auth")` on `ratvic_refresh`. Zero `localStorage` JWT storage (`static-security-audit` CI confirms zero token storage in `frontend/src`, `apps/`, `packages/`). |
| **CSRF / Origin Defense** | **PASS** | `OriginValidationFilter.java` validates browser-supplied `Origin` / `Referer` against `ratvic.cors.allowed-origins` on mutating `/api/**` routes (exempting only `/api/v1/public/**` and `/api/v1/webhooks/**`). |
| **Edge Security Headers (CSP, HSTS, XFO, XCTO)** | **PASS** | Configured across `frontend/vercel.json`, `apps/customer-app/vercel.json`, `apps/admin-console/vercel.json`, and `apps/crm/vercel.json`: HSTS `max-age=63072000; includeSubDomains; preload`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, strict CSP (`script-src 'self'` on portals). |
| **Backend Role-Based Access Control (`@PreAuthorize`)** | **PASS (Code) / PARTIAL (Live)** | `AdminConsoleController` enforces class-level `@PreAuthorize("hasRole('ADMIN')")`; `CrmController` enforces per-endpoint `@PreAuthorize("hasAnyRole('ADMIN','CRM_MANAGER','SALES_REP','MARKETING_MANAGER','VIEWER')")`; `SecurityConfig.java` requires `.anyRequest().authenticated()` for all non-public endpoints. *Live non-admin (`MEMBER` -> `403`) runtime rejection not tested because active browser session was `ADMIN`.* |
| **Multi-Tenant PostgreSQL RLS Isolation** | **PASS (Code)** | Customer workspace operations bind organization context server-side (`RlsContextHelper`) and validate `X-Organization-Id` as UUID in `TenantHeaderFilter.java`; admin endpoints explicitly invoke `bypassRls()` only under `ADMIN` guard. |
| **Unauthenticated Portal Access** | **PASS** | Unauthenticated visits to `app.ratvic.in`, `console.ratvic.in`, and `crm.ratvic.in` (observed in initial pass) return `401` on `GET /api/v1/auth/me` and render fail-closed login screens without leaking dashboard payloads or console secrets. |
| **Internal Service Auth (Docling / Orchestrator)** | **PASS (Code & CI)** | Both Python workers fail closed when internal secrets (`X-Internal-Service-Secret`) are missing or empty, disable `/docs`, `/redoc`, and `/openapi.json` by default (`RATVIC_ENABLE_API_DOCS=false`), and enforce TLS on public AI URLs in `prod` (`AiStackStartupValidator` + `AiStackProbeSupport`). |
| **Public Unsubscribe State Mutation & Escaping** | **FAIL (P1)** | See Finding **S-01** below (`GET /api/v1/public/unsubscribe?email=...`). |

---

## 2. Security Findings

### S-01 [P1] — Unauthenticated `GET` Email Suppression Without Verification Token & Incomplete HTML Escaping
- **Location:** `backend/src/main/java/in/ratvic/web/controller/CrmController.java#L31-L50`
- **Code Observed:**
  ```java
  @GetMapping("/api/v1/public/unsubscribe")
  public ResponseEntity<?> publicUnsubscribe(
          @RequestParam String email,
          @RequestHeader(value = HttpHeaders.ACCEPT, required = false) String accept) {
      crmService.suppressEmail(email, "USER_UNSUBSCRIBED");
      ...
      String safeEmail = email.replace("<", "&lt;").replace(">", "&gt;");
  ```
- **Risk & Impact:**
  1. **Arbitrary Contact Suppression (Abuse / DoS):** Because `/api/v1/public/**` is permitted unauthenticated and exempt from `OriginValidationFilter`, any external actor or link-prefetch scanner guessing a target email can call `GET /api/v1/public/unsubscribe?email=target@company.com` and permanently add them to the email suppression registry.
  2. **Incomplete HTML Output Escaping:** Manual `.replace("<", "&lt;").replace(">", "&gt;")` omits `&` and quotes compared to standard library `HtmlUtils.htmlEscape(email)`.
- **Recommended Fix:**
  - Require a signed HMAC-SHA256 / expiring `token` alongside (or instead of) raw `email` on `GET /api/v1/public/unsubscribe` generated when campaigns/emails are dispatched.
  - Escape HTML response output with `org.springframework.web.util.HtmlUtils.htmlEscape`.

### S-02 [P2] — Portal Unauthenticated Form UX & Cross-Role `403` Isolation Runtime Verification Pending
- **Scope:** `app.ratvic.in`, `console.ratvic.in`, `crm.ratvic.in`
- **Gap:** When authenticated as an `ADMIN` user across `*.ratvic.in`, `console.ratvic.in` and `crm.ratvic.in` immediately grant access. While initial unauthenticated visits confirmed `401` gating on `GET /api/v1/auth/me` and rendering of login gates, post-login **cross-role rejection** (logging in as a standard `MEMBER` user and verifying HTTP `403` + `"Administrator Privileges Required"` on `console.ratvic.in` and CRM error state on `crm.ratvic.in`) was not exercised live during this audit.
- **Recommended Fix:** Execute an isolated clean-browser verification pass with a dedicated `MEMBER` test account prior to enterprise sign-off.

### S-03 [P3] — Excessive Active Refresh Sessions Visibility Observation
- **Scope:** `https://app.ratvic.in/settings`
- **Observation:** The Active Sessions list on the audited workspace showed **23 active sessions**. While session listing and cookie rotation work properly, users returning repeatedly across devices accumulate active refresh families until TTL expiry or manual revocation.
- **Recommended Fix:** Consider a clear "Revoke all other sessions" bulk button alongside per-session revocation (and confirm idle refresh-family pruning policy is documented).

---

## 3. Secrets & Console Hygiene Verification
- Live browser console inspection across all 4 applications recorded **0 exposed JWTs, secrets, stack traces, or customer credentials**.
- Vercel static bundles and `index.html` headers confirm `/api/(.*)` sets `Cache-Control: no-store, private` and `X-Robots-Tag: noindex, nofollow`.
- CI job `static-security-audit` passed on commit `03e60ef` verifying zero `localStorage` token storage.
