# RATVIC — Panel & Route Coverage Report

**Audit Date:** 2026-12-26  
**Objective:** Complete inventory of all discovered routes across the codebase and live inspection coverage across `ratvic.in`, `app.ratvic.in`, `console.ratvic.in`, and `crm.ratvic.in`.

---

## 1. Domain & Panel Coverage Summary

| Domain | Discovered Routes | Live Inspected Routes | Auth Status Observed | HTTP Errors / Unexpected Failures |
| --- | --- | --- | --- | --- |
| `https://ratvic.in` (Public + Auth) | 40+ routes (including dynamic slugs & legal/auth/redirects) | 31 public content routes + `/login`, `/signup`, `/forgot-password`, `/pricing` (`404`), `/robots.txt`, `/sitemap.xml` | Public routes open; auth pages tested pre-login (`401` on `/auth/me`) | `0` unexpected errors (`404` expected on `/pricing`) |
| `https://app.ratvic.in` (Customer Workspace) | 17 routes (16 primary + `/documents/:id/structured-review`) | All **17 / 17** routes inspected live (`1440x900`); core routes also tested at `768px`, `390px`, `360px` | Initial visit showed login gate; authenticated audit performed via existing active session | `0` 5xx/CORS; expected `404` on `/documents/:id/structured-candidate` for unextracted doc |
| `https://console.ratvic.in` (Admin Console) | 12 primary routes (+ `/audit`, `/system` aliases) | All **12 / 12** routes inspected live (`1440x900`); key routes tested at `768px`, `390px`, `360px` | Initial visit showed login gate; authenticated `ADMIN` audit performed via active session | `0` 5xx/CORS; slow API (>6–8s) on `/organizations` |
| `https://crm.ratvic.in` (Revenue CRM) | 11 primary routes (+ `/companies/:id`) | All **12 / 12** routes inspected live (`1440x900`); key routes tested at `768px`, `390px`, `360px` | Initial visit showed login gate; authenticated audit performed via active session | `0` 5xx/CORS (`0` network failures across settled loads) |

---

## 2. Public Website (`https://ratvic.in`) Route Ledger

| Route | Title / Heading Verified | HTTP Status | Inspected Viewports |
| --- | --- | --- | --- |
| `/` | `RATVIC — Verifiable AI & Deterministic Enterprise Workflows` / `Make enterprise operations verifiable` | 200 | 1920, 1440, 1366, 1024, 768, 430, 390, 360 |
| `/about` | `About RATVIC` | 200 | 1440, 390 |
| `/services` | `Services \| RATVIC` | 200 | 1440 |
| `/services/artificial-intelligence` | `Artificial Intelligence \| RATVIC` | 200 | 1440, 390 |
| `/services/ai-agent-development` | `AI Agent Development \| RATVIC` | 200 | 1440 |
| `/services/business-process-automation` | `Business Process Automation \| RATVIC` | 200 | 1440, 390 |
| `/services/ai-integration` | `AI Integration \| RATVIC` | 200 | 1440, 390 |
| `/services/document-intelligence` | `Document Intelligence \| RATVIC` | 200 | 1440, 390 |
| `/services/software-engineering` | `Software Engineering \| RATVIC` | 200 | 1440, 390 |
| `/services/ai-governance-operations` | `AI Governance & Operations \| RATVIC` | 200 | 1440, 390 |
| `/solutions` | `Solutions \| RATVIC` | 200 | 1440 |
| `/solutions/invoice-po-reconciliation` | `Invoice & PO Reconciliation \| RATVIC` | 200 | 1920, 1440, 1366, 1024, 768, 430, 390, 360 |
| `/solutions/document-processing` | `Document Processing \| RATVIC` | 200 | 1440, 390 |
| `/solutions/approval-workflows` | `Approval Workflows \| RATVIC` | 200 | 1440, 390 |
| `/solutions/enterprise-workflow-automation` | `Enterprise Workflow Automation \| RATVIC` | 200 | 1440, 390 |
| `/industries` | `Industries \| RATVIC` | 200 | 1440 |
| `/industries/manufacturing` | `Manufacturing Automation \| RATVIC` | 200 | 1440 |
| `/industries/export-supply-chain` | `Export & Supply Chain Automation \| RATVIC` | 200 | 1440, 390 |
| `/industries/financial-operations` | `Financial Operations Automation \| RATVIC` | 200 | 1440, 390 |
| `/industries/logistics` | `Logistics Automation \| RATVIC` | 200 | 1440, 390 |
| `/industries/professional-services` | `Professional Services Automation \| RATVIC` | 200 | 1440, 390 |
| `/case-studies` + `/case-studies/deterministic-three-way-invoice-reconciliation` | Detail case study checked live | 200 | 1440, 390 |
| `/insights` + `/insights/human-approval-workflows-and-ai-audit-trails` | Engineering brief checked live | 200 | 1440, 390 |
| `/contact` | Client form validation checked cleanly (`0` emails sent) | 200 | 1440 |
| `/book-consultation` | Client form validation checked cleanly (`0` emails sent) | 200 | 1440 |
| `/legal/privacy-policy`, `/legal/terms`, `/legal/cookie-policy` | Verified live | 200 | 1440, 390 |
| `/login`, `/signup`, `/forgot-password` | Verified unauthenticated + responsive (`noindex,nofollow`) | 200 | 1920..360 (`/login`), 1440 |
| `/pricing` | Genuine 404 route check (`Page Not Found \| RATVIC`) | 404 | 1440 |
| `/robots.txt`, `/sitemap.xml` | Valid robots rules & 39 sitemap URLs | 200 | 1440 |

*Routes discovered in codebase (`frontend/src/App.tsx`) not individually navigated as tokenized callback flows:* `/verify-email`, `/verification-success`, `/reset-password`, `/account-pending`, `/auth-error`, `/onboarding`, `/dashboard` (redirects to `app.ratvic.in`), plus secondary article/case-study slugs.

---

## 3. Authenticated Portal Panels Covered (`app`, `console`, `crm`)

- **Customer App (`https://app.ratvic.in` — 17/17 routes):** `/`, `/reconciliation`, `/purchase-orders`, `/goods-receipts`, `/exceptions`, `/approvals`, `/documents`, `/documents/:id/structured-review` (`404` candidate empty state checked read-only), `/agents`, `/automations`, `/integrations`, `/analytics`, `/audit-logs`, `/billing`, `/notifications`, `/settings`, `/members`.
- **Admin Console (`https://console.ratvic.in` — 12/12 routes):** `/`, `/organizations`, `/users`, `/products`, `/agents`, `/integrations`, `/projects`, `/billing`, `/tickets`, `/cms`, `/audit-security`, `/system-config`.
- **CRM (`https://crm.ratvic.in` — 12/12 routes):** `/`, `/leads`, `/contacts`, `/companies`, `/companies/:id`, `/pipeline`, `/deals`, `/tasks`, `/activities`, `/proposals`, `/reports`, `/email-campaigns`.

---

## 4. Non-Tested / Restricted Flows (Requires Approval or Dedicated Profile)
1. Live submission of `/contact`, `/book-consultation`, signup/OTP creation, invoice file upload/extraction trigger, AI agent creation/disabling, organization suspension, or CRM email campaign sending (withheld intentionally per non-destructive audit constraints).
2. Clean unauthenticated submission tests on `app.ratvic.in`, `console.ratvic.in`, and `crm.ratvic.in` login gates and cross-role `403` isolation with a non-ADMIN `MEMBER` test account.
3. Lighthouse CLI / browser `PerformanceObserver` CWV (`LCP`, `INP`, `CLS`) and external Search Console / Bing Webmaster Tools checks.
