# RATVIC — Performance & SEO/GEO/AEO Audit

**Audit Date:** 2026-12-26  
**Scope:** Asset sizes, network payloads, page timing observations, API latency bottlenecks, and full technical SEO / structured data / AI search readiness on `https://ratvic.in` and portal apps.

---

## 1. Performance & Latency Observations

### Measured vs. Unmeasured Metrics (Honest Status)
| Metric / Check | Observed Value / Status | Measurement Method & Notes |
| --- | --- | --- |
| Public homepage `page.goto(..., { waitUntil: 'load' })` (`1440x900`) | **2,787 ms** (`2.79s`) | Measured live via Playwright navigation on `https://ratvic.in/`; initial 13 requests returned HTTP `200`. |
| Lighthouse Performance / Accessibility / Best Practices / SEO | **NOT TESTED** | `lighthouse`, `google-chrome`, and `chromium` CLI binaries were not present in the local shell environment. |
| Field / Lab Core Web Vitals (`LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1`) | **NOT MEASURED** | Browser sandbox disables `page.evaluate()` so `PerformanceObserver` LCP/CLS/INP entries could not be sampled directly. |
| Webfont loading (`Lexend Deca`, `Open Sans`) | **PASS (HTTP 200)** | All 3 preloaded variable `.woff2` files returned HTTP `200` with zero missing font requests. |
| Hero & public imagery assets | **PASS (Optimized WebP)** | Audited `frontend/public/assets/images/` (`hero-operations-facility.webp` = 59 KiB desktop / 26 KiB 800w / 8.9 KiB 400w; hero `<link rel="preload" fetchpriority="high">` in `index.html`). Total `frontend/public/assets/images/` = 4.3 MB across all responsive WebP variants, served per route on demand. |
| **P1 API Latency Bottleneck:** `GET /api/v1/admin/organizations` | **>6,000–8,000 ms (SLOW)** | Observed live on `https://console.ratvic.in/organizations`; root cause confirmed in `AdminControlPlaneService.java#L1457-L1459` (66+ sequential per-organization DB count/list queries over Neon TLS on 22 orgs). |
| Analytics & CRM filter refetch responsiveness | **Fast API (<1s), Poor UI Continuity** | Refetches (`?days=7/30/90/365` and `?rangeDays=...`) update quickly, but unmount `<main>` into skeleton bars during fetch (**F-09**). |

### Performance Remediation Priorities
1. **Fix `AdminControlPlaneService.listOrganizations()` N+1 queries (P1):** Replace per-org `memberRepo.countByOrganizationId`, `agentRepo.findByOrganizationId...`, and `integrationRepo.findByOrganizationId...` calls with grouped aggregate queries so `/organizations` responds in a single round-trip (<200ms warm).
2. **Optimize Initial Homepage Load (<2.5s LCP target):** Run PageSpeed Insights / Lighthouse CI against `https://ratvic.in/` once Chromium/Lighthouse runner is available to inspect mobile LCP and verify `AntigravityFieldCanvas` / Framer Motion bundle weight does not block main thread.
3. **Eliminate Skeleton Flicker on Filter Switches:** Add `placeholderData: keepPreviousData` on React Query hooks in `GovernancePages.tsx` and `OverviewDashboard.tsx`.

---

## 2. Public Website SEO, Structured Data & AEO/GEO Audit (`https://ratvic.in`)

### Technical SEO Verification (All Live-Checked at `1440x900` & `390x844`)
- **Total Public Content Routes Verified Live:** **31 indexable routes** + `/robots.txt` + `/sitemap.xml` + `/pricing` (`404`) + 3 auth routes (`/login`, `/signup`, `/forgot-password`).
- **Unique `<title>` & `<meta name="description">`:** **PASS** across all 31 content routes.
- **Self-Referencing `<link rel="canonical">`:** **PASS** on every indexable route (`https://ratvic.in/...`); omitted on `noindex` auth routes (`/login`, `/signup`, `/forgot-password`) and `404` (`/pricing`).
- **`robots` Directives & Portal Protection:**
  - Public content routes: `index,follow`.
  - Auth & 404 routes (`/login`, `/signup`, `/forgot-password`, `/pricing`): `noindex,nofollow` (matching `X-Robots-Tag: noindex, nofollow` headers in `frontend/vercel.json`).
  - Portal subdomains (`app.`, `console.`, `crm.ratvic.in`): `/robots-private.txt` disallowing crawl + `X-Robots-Tag: noindex, nofollow` header.
- **Open Graph & Twitter Cards:** **PASS** (`12` `og:*` properties including `1200x630` JPEG OG assets per major page in `frontend/public/og/`, plus `5` `twitter:*` `summary_large_image` tags).
- **`/robots.txt`:** **PASS (HTTP 200)** — allows public pages, blocks `/login`, `/signup`, `/api/`, `/dashboard/`, `/oauth2/`, blocks training scrapers (`CCBot`, `Bytespider`), references `https://ratvic.in/sitemap.xml`.
- **`/sitemap.xml`:** **PASS (HTTP 200)** — valid XML with **39** `<url>` entries matching canonical URLs cleanly.
- **404 Status & Handling (`/pricing`):** **PASS** — returns genuine HTTP **404**, renders `Page Not Found | RATVIC`, sets `noindex,nofollow`, and avoids soft-200 indexing.
- **301 Redirects (`www` -> apex, legacy legal aliases):** Configured cleanly in `frontend/vercel.json` (`/privacy`, `/terms`, `/cookies`, `/legal`, `/solutions/export-compliance-copilot`).

### Structured Data & AEO / GEO / SXO Readiness
- **JSON-LD Graphs (`2` scripts on homepage):** `Organization`, `WebSite`, `WebPage`, and `FAQPage` (`4` factual Q&As matching visible UI FAQs without fabricated reviews or ratings).
- **AI Discovery & Content Architecture:** Root `llms.txt` present in `frontend/public/llms.txt`; dedicated domain guides on `Invoice & PO Reconciliation`, `Three-Way Matching`, `Document Intelligence`, and `Human Approval Workflows` feature clear problem definitions, deterministic technical answers, interactive verification sandbox (SXO), and honest product demo boundaries.
- **Unverified External Search Engines (Honest Gap):** Google Search Console verification, Bing Webmaster Tools indexing status, and GA4 live event ingestion cannot be checked without external console credentials and remain manual owner verification items.
