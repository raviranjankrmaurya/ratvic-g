# RATVIC — Complete Production Readiness Audit

**Audit Date:** 2026-12-26  
**Scope:** End-to-end live browser + codebase production readiness audit across all four RATVIC domains (`https://ratvic.in`, `https://app.ratvic.in`, `https://console.ratvic.in`, `https://crm.ratvic.in`).  
**Mode:** Strictly read-only & non-destructive (zero production code edits, zero deployments, zero form submissions, zero email sends, zero data mutations, zero PII recorded).

---

## 1. Executive Summary & Overall Verdict

**Overall Verdict:** **Conditionally Production-Ready (84 / 100) — Fix 4 P1 issues prior to wide enterprise rollout.**

RATVIC's core architecture across the public marketing site, Customer Operations Workspace (`app.ratvic.in`), Internal Admin Console (`console.ratvic.in`), and Revenue CRM (`crm.ratvic.in`) is functional end-to-end:
- **Zero P0 blockers** were observed in live browser routing, session cookies, API CORS, PostgreSQL tenant isolation design, or `5xx` error rates.
- All discovered public and authenticated portal routes render real database-backed views or accurate empty states cleanly with zero console errors and zero `5xx` responses.
- **Four P1 defects** require targeted remediation before broad customer onboarding:
  1. Unauthenticated `GET /api/v1/public/unsubscribe?email=...` mutates global suppression state without a signed verification token (`backend/src/main/java/in/ratvic/web/controller/CrmController.java`).
  2. Mobile notification popover (`w-80 right-0`) on `app.ratvic.in` overflows off the left viewport edge (`x < 0`) at `390x844` (`apps/customer-app/src/components/AppShell.tsx`).
  3. Admin Console `/api/v1/admin/organizations` executes N+1 per-organization database queries (`AdminControlPlaneService.toOrgSummary`), causing >6–8s load latency (`backend/src/main/java/in/ratvic/service/AdminControlPlaneService.java`).
  4. Admin Console renders zero `<h1>` landmarks across all 12 modules and collapses its mobile Alerts button to an unlabelled icon-only `<button>` (`apps/admin-console/src/pages/OverviewPage.tsx`, `apps/admin-console/src/App.tsx`).

---

## 2. Production Readiness Scorecard

| Category | Score | Basis (Verified Evidence) |
| --- | --- | --- |
| UI/UX | 84 / 100 | Consistent design system, Dark/Light support, real data rendering; deducted for truncated KPI subtitles, skeleton full-main flashes on date filter switches, and CTA text wrapping at intermediate widths. |
| Responsive Design | 85 / 100 | 0px page-level horizontal overflow across all 8 tested viewports (`1920x1080` down to `360x800`); deducted for mobile notification popover clipping (`app.ratvic.in` at `390x844`), truncated topbar search trigger (`360px`/`390px`), and narrow stepper/table clipping. |
| Functional Testing | 88 / 100 | All 4 portals load live data cleanly; public validation blocks empty/invalid submissions without firing POSTs; dropdowns, Escape, `Cmd+K`, filters, and drawers work; deducted because role-restricted (`MEMBER` -> `403`) post-auth checks were not exercised (active `ADMIN` session) and Resend confirmed delivery remains `0 / 5` on CRM. |
| Backend/API Reliability | 82 / 100 | Zero `5xx` errors or CORS failures across all inspected routes; clean `404` error handling; deducted for >6–8s latency on `/api/v1/admin/organizations` due to synchronous N+1 queries over Neon TLS. |
| Security | 84 / 100 | `HttpOnly` + `Secure` + `SameSite` cookies, `OriginValidationFilter`, strict Vercel CSP/HSTS/XFO headers, `@PreAuthorize` RBAC, fail-closed Python internal secrets & RLS; deducted for P1 unauthenticated `GET /api/v1/public/unsubscribe` email suppression. |
| Accessibility | 74 / 100 | Strong keyboard Escape support, focus rings, public `<h1>` hierarchy, and image alt attributes; deducted for `0` `<h1>` headings on all 12 Console pages, unlabelled icon buttons on mobile (`Alerts`, `360px Search`), nested `<button>` inside `<a>`, and unlabelled filter inputs in Console & CRM. |
| Performance | 78 / 100 | Self-hosted WOFF2 fonts (`200`), WebP hero/section assets, lazy-loaded portal bundles; deducted because Lighthouse/CWV (`LCP`/`INP`/`CLS`) could not run locally (`lighthouse`/`google-chrome` absent; `page.evaluate()` restricted) and `/organizations` API takes >6–8s. |
| SEO | 95 / 100 | Unique `<title>`, description, canonical, OG/Twitter cards, JSON-LD graphs, valid `robots.txt` + `sitemap.xml` (39 URLs), genuine `404` (`noindex,nofollow`) on `/pricing`, and `X-Robots-Tag: noindex, nofollow` across portals & auth routes. |
| **Overall Production Readiness** | **84 / 100** | Weighted synthesis across all 8 disciplines (see blockers & remediation roadmap below). |

---

## 3. Master Finding Register (All Severities)

| ID | Sev | Panel & Page | Exact Route | Device / Viewport | Problem | Evidence | User / Business Impact | Recommended Fix | Likely File / Component |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | **P1** | Public / CRM Unsubscribe API | `/api/v1/public/unsubscribe?email=...` | All | Unauthenticated `GET` mutates email suppression state for any email parameter without HMAC token; manual `<`/`>` replace misses `&`, quotes. | Code inspection (`CrmController.java#L31-L50`) | Third parties or link scanners can suppress arbitrary customer contacts from operational/CRM emails. | Require HMAC-signed expiring token on GET one-click / POST unsubscribe and escape with `HtmlUtils.htmlEscape`. | `backend/src/main/java/in/ratvic/web/controller/CrmController.java` |
| F-02 | **P1** | Customer App Notifications Popover | `https://app.ratvic.in/*` | Mobile `390x844` | Notifications popover (`w-80 right-0`) shifts left past `x < 0`, clipping `"Notifications"` heading and alert text off-screen. | Live browser + `step_138_shot_3_mobile_notif_390.png` | Mobile operators cannot read or dismiss approval notifications. | Anchor mobile popover to viewport (`fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80`). | `apps/customer-app/src/components/AppShell.tsx#L311` |
| F-03 | **P1** | Admin Console Organizations API | `https://console.ratvic.in/organizations` | All | `/api/v1/admin/organizations` takes >6–8s; `toOrgSummary` runs 3 per-org DB queries (`memberCount`, `agents`, `integrations`) inside a loop over `findAll()`. | Live latency (>6–8s) + `AdminControlPlaneService.java#L1457-L1459` | Noticeable freeze/skeleton delay when switching to Organizations or loading concurrent admin views. | Replace per-org repository loops with single aggregated `GROUP BY organization_id` native/JPQL count queries. | `backend/src/main/java/in/ratvic/service/AdminControlPlaneService.java#L222-L228` |
| F-04 | **P1** | Admin Console Accessibility | `https://console.ratvic.in/` + all 12 modules + topbar | All (1440px & 390px/360px) | `h1Count = 0` across all 12 Admin Console pages (`<h2>` used as top heading); topbar Alerts `<button>` collapses to icon-only with zero accessible name at `390x844`/`360x800`. | Live browser (`step_85_shot_2.png`, `step_194_shot_2_console_390_home.png`) + `OverviewPage.tsx#L25` | Screen-reader landmark navigation breaks on every Console page; mobile AT users cannot identify Alerts button. | Render a single semantic `<h1>` heading per module page and add `aria-label` (with dynamic count) on the Alerts button. | `apps/admin-console/src/pages/OverviewPage.tsx`, `apps/admin-console/src/App.tsx#L287-L300` |
| F-05 | **P2** | Customer & Workspace Topbar Search | `https://app.ratvic.in/*` | Mobile `390x844`, `360x800` | Search trigger `<button>` truncates text to `"Se..."` (`390px`) and becomes unlabelled icon-only (`360px`) with no `aria-label`. | Live browser (`step_128_shot_1_vp360_home.png`, `step_138_shot_3_mobile_notif_390.png`) + `WorkspaceShell.tsx#L413` | Fails WCAG 4.1.2 Name, Role, Value at narrow widths; looks visually broken (`"Se..."`). | Add `aria-label={searchPlaceholder}` on the search trigger `<button>` and clean compact mobile icon/width styling. | `packages/ui/src/design-system/WorkspaceShell.tsx#L413-L423` |
| F-06 | **P2** | Admin Console & CRM Filters | Console (`10` modules), CRM (`6` modules) | All | Search inputs, selects, and Deals bulk checkbox lack `<label>` / `aria-label`, relying solely on placeholder or default option text. | Live browser DOM check + `OverviewDashboard.tsx#L86` | Screen readers announce unlabelled inputs/selects across daily workflows. | Add explicit `aria-label` or `sr-only <label>` to shared filter toolbars, selects, and table checkboxes. | `apps/admin-console/src/components/AdminPrimitives.tsx`, `apps/crm/src/pages/OverviewDashboard.tsx` |
| F-07 | **P2** | Customer App Semantic HTML & Heading | `/`, `/documents/:id/structured-review`, `/documents` | Desktop & Mobile | `<button>Run Reconciliation</button>` nested inside `<Link>` on `/`; `0` `<h1>` headings on `/documents/:id/structured-review` `404` state; hidden `<input type="file">` relies on outer `<button>`. | Live browser + `StructuredDocumentReviewPage.tsx#L112-L119` | Invalid interactive HTML nesting causes unpredictable keyboard/AT activation; missing heading on document review errors. | Use styled `<Link>` or `<button onClick={navigate}>` (never button-in-anchor); render `<h1>` in error state; add `aria-label` on file input. | `apps/customer-app/src/pages/OverviewPage.tsx`, `StructuredDocumentReviewPage.tsx`, `DocumentsPage.tsx` |
| F-08 | **P2** | Mobile Narrow Containers & Tables | `/`, `/solutions/invoice-po-reconciliation`, `/reconciliation`, `/documents`, CRM `/deals` | Mobile `360x800`–`430x932`, intermediate widths | Public evaluator table clips `Status` inside `308px` scroll box (`step_24_shot_1.png`); `/reconciliation` 7-step progress bar clips step 3 on `390px`; `/documents` placeholder clips at `360px`; CRM `+ New Deal` wraps to 2 lines. | Live browser + `step_24_shot_1.png`, `step_128_shot_2_vp360_documents.png` | Mobile users must horizontally scroll inner evaluator/table widgets to read status verdicts; awkward wrapping. | Stack evaluator summary/lines cleanly below `sm:`, enable responsive wrap/scroll affordance on stepper, add `whitespace-nowrap` on CTAs. | `frontend/src/components/interactive/ReconciliationPreview.tsx`, `apps/customer-app/src/pages/ReconciliationWorkbenchPage.tsx`, `apps/crm/src/pages/DealsAndPipelinePages.tsx` |
| F-09 | **P2** | Analytics & CRM Refetch UX | `app.ratvic.in/analytics`, `crm.ratvic.in/` | All | Switching `7D`/`30D`/`90D`/`12M` or `ALL` replaces `<main>` (including page heading & range buttons) with loading skeletons. | Live browser observation | Visually jarring layout jump and temporary loss of interactive controls on filter clicks. | Use `placeholderData: keepPreviousData` or localize loading indicator to data cards while keeping header/toolbar mounted. | `apps/customer-app/src/pages/GovernancePages.tsx`, `apps/crm/src/pages/OverviewDashboard.tsx` |
| F-10 | **P2** | CRM Email Delivery Verification & Optional AI Stack State | `crm.ratvic.in/email-campaigns`, `console.ratvic.in/system-config` | All | CRM displays `5` accepted emails with `0` confirmed delivered; optional external AI sidecars (`DOCLING`, `LANGGRAPH`, `LITELLM`) remain `DISABLED` pending PR #32 deployment. | Live browser (`final_step_211.png`) + Console System Health | Operators cannot yet confirm live Resend delivery webhook events or external AI worker processing end-to-end. | Verify live Resend webhook secret/endpoint delivery in Render and deploy/enable external AI workers per `docs/deployment-free.md`. | `backend/src/main/java/in/ratvic/service/CrmAndEmailService.java`, `docs/deployment-free.md` |
| F-11 | **P2** | Audit Coverage Boundaries | Unauthenticated Console/CRM login forms, `MEMBER` RBAC runtime, Lighthouse CWV | All | Active `*.ratvic.in` `ADMIN` session prevented runtime verification of unauthenticated Console/CRM submit validation and cross-role `403` isolation; `lighthouse` CLI unavailable. | Environment/session constraint | Authenticated paths verified, but client RBAC `403` UI banner and lab Core Web Vitals remain unmeasured live. | Re-test in an isolated incognito/clean profile with a `MEMBER` test account and run Google PageSpeed Insights / Lighthouse CI on `ratvic.in`. | `apps/admin-console/src/App.tsx`, `apps/crm/src/App.tsx` |
| F-12 | **P3** | Minor UI Polish & Contrast | `app.ratvic.in/`, `app.ratvic.in/analytics`, `ratvic.in` mobile drawer | `1440x900` & `390x844` | KPI card subtitles truncate with `...` at `1440x900`; public mobile menu drawer item contrast appears dim against `#141A20` in screenshot inspection. | Live browser + `final_step_69.png` | Minor readability loss on secondary copy. | Allow 2-line wrap or tighten copy on KPI cards; verify muted link text token contrast against `#141A20` (>= 4.5:1). | `apps/customer-app/src/components/ui/DashboardPrimitives.tsx`, `packages/ui/src/components/NavigationBlocks.tsx` |

---

## 4. Prioritized Remediation Plan (Awaiting Approval)

1. **Immediate (Before Broad Customer Rollout — P1):**
   - Replace unauthenticated `GET /api/v1/public/unsubscribe?email=...` with HMAC-signed tokens + `HtmlUtils.htmlEscape` (**F-01**).
   - Fix `app.ratvic.in` mobile Notifications popover positioning (`fixed inset-x-3 top-16 sm:absolute ...`) (**F-02**).
   - Eliminate N+1 SQL queries in `AdminControlPlaneService.listOrganizations()` using batch count queries (**F-03**).
   - Add `<h1>` headings across Admin Console pages and `aria-label` on mobile Alerts button (**F-04**).
2. **Next Sprint (Usability & Accessibility Hardening — P2):**
   - Add `aria-label` + compact sizing on `WorkspaceShell` search trigger (`360px`/`390px`) (**F-05**).
   - Label all Admin Console & CRM filter inputs/selects/checkboxes (**F-06**).
   - Remove `<button>`-inside-`<Link>` nesting on `app.ratvic.in/`, add `<h1>` to Structured Review error state, label hidden dropzone file input (**F-07**).
   - Refine mobile layout of public Evaluator table, `/reconciliation` stepper, `/documents` placeholder, and CRM CTA buttons (**F-08**); keep header/toolbars mounted during filter refetches (**F-09**).
   - Complete clean-session RBAC (`MEMBER` 403) + Lighthouse CWV verification (**F-11**) and confirm live Resend webhook delivery (**F-10**).

---

## 5. Sub-Reports Index
- Route discovery & verification status: [panel-coverage-report.md](file:///Users/raviranjankumar/.gemini/antigravity/scratch/ratvic-g/docs/panel-coverage-report.md)
- Responsive, visual & accessibility audit: [ui-responsive-audit.md](file:///Users/raviranjankumar/.gemini/antigravity/scratch/ratvic-g/docs/ui-responsive-audit.md)
- Security & access-control audit: [security-audit.md](file:///Users/raviranjankumar/.gemini/antigravity/scratch/ratvic-g/docs/security-audit.md)
- Performance & SEO/AEO/GEO audit: [performance-audit.md](file:///Users/raviranjankumar/.gemini/antigravity/scratch/ratvic-g/docs/performance-audit.md)
