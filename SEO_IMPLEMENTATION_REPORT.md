# RATVIC — SEO, GEO, AEO, AIO & SXO Implementation Report

**Target Domain:** `https://ratvic.in`  
**Repository:** `raviranjankrmaurya/ratvic-g`  
**Audit & Implementation Date:** 2026-12-13  

---

## 1. Phase 1 — Initial SEO & AI Discovery Audit Findings

Inspected source architecture (`frontend/index.html`, `frontend/src/lib/seo.tsx`, `frontend/src/App.tsx`, `frontend/vercel.json`, `frontend/vite.config.ts`, `frontend/public/sitemap.xml`, `frontend/public/robots-public.txt`, `frontend/public/llms.txt`, `frontend/src/data/catalogFallback.ts`, `backend/src/main/java/in/ratvic/service/PublicCmsService.java`, `V5__seed_case_studies_and_articles.sql`, and all 17 public page components) plus live production HTTP responses on `2026-12-13`.

| Check Area | Initial Status | Verified Evidence & Root Cause | Planned Remediation |
| --- | --- | --- | --- |
| Unique titles & descriptions | **NEEDS IMPROVEMENT** | `useSeo()` sets unique titles/descriptions client-side on mount, but initial HTML (`frontend/index.html`) serves homepage title/description for every route before JS hydration. | Generate per-route static HTML snapshots in `frontend/dist/<route>/index.html` during Vite `closeBundle` and enrich `useSeo()` metadata. |
| Self-referencing canonical URLs | **NEEDS IMPROVEMENT** | Client-side `useSeo()` sets canonical URLs, but initial HTML hardcodes `https://ratvic.in/`, and invalid detail slugs emit canonicals instead of `noindex`. | Pre-render per-route `<link rel="canonical">` in static route HTML; omit canonical and set `noindex: true` on `NotFoundPage` and missing-slug fallback states. |
| Open Graph & Twitter cards | **NEEDS IMPROVEMENT** | `seo.tsx` omits `og:locale`, `og:image:alt`, `twitter:image`, `article:published_time`, `article:modified_time`, and defaults to `summary` + `/ratvic-logo.png` instead of `summary_large_image` when wide editorial visuals exist. | Extend `SeoOptions` with `imageAlt`, `publishedTime`, `modifiedTime`, `twitterCard`, plus per-route static OG/Twitter tags. |
| Robots directives & headers | **NEEDS IMPROVEMENT** | `robots-public.txt` / `robots-private.txt` work, but `/login`, `/signup`, `/onboarding`, and `/dashboard*` return HTTP `200` without `X-Robots-Tag: noindex, nofollow`. | Add `X-Robots-Tag: noindex, nofollow` HTTP response headers in `frontend/vercel.json` for auth, onboarding, dashboard, and `404.html`. |
| `robots.txt` & AI crawler rules | **NEEDS IMPROVEMENT** | `https://ratvic.in/robots.txt` returns `200`, and `https://app.ratvic.in/robots.txt` returns `200` (`Disallow: /`), but public rules use only `User-agent: *` with no differentiated AI search vs AI training policies. | Add explicit per-bot directives (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`, `GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`, `Bytespider`, `Bingbot`, `Applebot`) with rationale. |
| XML Sitemap (`sitemap.xml`) | **NEEDS IMPROVEMENT** | Live `sitemap.xml` returns `200` with 34 indexable public URLs (no private/auth/dashboard routes), but `lastmod` is `2026-12-05` and only 3 insight articles are listed. | Synchronize `sitemap.xml` (`lastmod: 2026-12-13`) with all verified public routes and expanded technical guides. |
| 404 & soft-404 handling | **FAIL** | Live `https://ratvic.in/this-route-does-not-exist-check` returned HTTP `200 text/html` due to `vercel.json` catch-all rewrite `/((?!assets/).*) -> /index.html`; invalid detail slugs did not set `noindex`. | Configure `404.html` + filesystem-first SPA routing (`handle: filesystem` / route exclusion), keep client `NotFoundPage` with `noindex`, and add clean permanent redirects for legacy aliases (`/privacy`, `/terms`, `/cookies`). |
| Redirects & broken/stale links | **NEEDS IMPROVEMENT** | `/solutions/export-compliance-copilot` exists in `FALLBACK_SOLUTIONS` while `SolutionsPage` routes unknown detail slugs to `/book-consultation`; no alias redirects exist for `/privacy`, `/terms`, `/cookies`. | Align solution catalog slugs and add clean `308` redirects in `frontend/vercel.json` for common policy aliases. |
| Structured Data (JSON-LD) | **NEEDS IMPROVEMENT** | `index.html` defines `Organization` + `WebSite`; `HomePage`, `ServiceDetailPage`, `CaseStudyDetailPage`, `ArticleDetailPage`, `SolutionDetailPage`, `IndustryDetailPage` have partial JSON-LD; index pages (`About`, `Services`, `Solutions`, `Industries`, `CaseStudies`, `Insights`, `Contact`, `BookConsultation`, `Legal`) lack page/collection schemas; `SolutionDetailPage` & `IndustryDetailPage` lack `Service`/`SoftwareApplication` schemas. | Implement complete valid JSON-LD graphs (`Organization`, `WebSite`, `CollectionPage`, `AboutPage`, `ContactPage`, `WebPage`, `Service`, `SoftwareApplication`, `BlogPosting`, `BreadcrumbList`, and visible-only `FAQPage`) with zero fabricated claims/reviews. |
| Breadcrumb navigation | **NEEDS IMPROVEMENT** | Present on detail/hub pages, missing on `ServicesPage`, `ContactPage`, `BookConsultationPage`, and `LegalPage`. | Add accessible visual `<Breadcrumb />` + `BreadcrumbList` JSON-LD across all non-home public routes. |
| GEO / AEO / AIO content depth | **FAIL** | Only 3 short insight articles exist in PostgreSQL (`V5`) and `FALLBACK_ARTICLES`; articles lack visible Direct Answer boxes, structured workflow examples, benefits & limitations, FAQs, related services links, and CTAs. | Author 7 technical, factual GEO/AEO guides in `V32` + `FALLBACK_ARTICLES` + `detailCatalogExtensions.ts`, enhance `ArticleDetailPage.tsx` & `InsightsPage.tsx`, and update `llms.txt`. |
| Image alt text & dimensions | **PASS** | `Navbar.tsx` (`width={28} height={28}`), `ServicesPage`, `HomePage`, and `ImageReveal` include explicit dimensions, `.webp` responsive variants, and descriptive alt attributes tracked in `assets/IMAGE_MANIFEST.md`. | Preserve existing WebP optimization and add descriptive `og:image:alt` metadata across pages. |
| Mobile responsiveness & touch targets | **PASS** | Previous multi-viewport verification covered `320px`, `390px`, `768px`, `1024px`, `1440px` across dark/light themes; mobile drawer and reconciliation table scroll verified. | Re-verify after adding new FAQ/Direct Answer cards in `ArticleDetailPage` and footer/breadcrumb additions. |
| JavaScript rendering & crawlability | **NEEDS IMPROVEMENT** | All public copy loads in React SPA without static route HTML fallback for non-JS crawlers or AI retrieval fetchers. | Pre-render per-route static HTML (`<title>`, meta, canonical, OG/Twitter, JSON-LD, `<noscript>` summary) into `frontend/dist/`. |
| Analytics & search console hooks | **NEEDS IMPROVEMENT** | No opt-in env-var hooks exist for Google Search Console, Bing Webmaster verification meta tags, or GA4 measurement. | Support opt-in `VITE_GSC_VERIFICATION`, `VITE_BING_VERIFICATION`, and `VITE_GA4_MEASUREMENT_ID` with zero hardcoded/fabricated tokens and full CSP compliance. |

---

## 2. Implemented Fixes

### Phase 2 — Technical SEO, Routing, Canonicalization & 404 Handling
1. **Per-Route Static HTML Metadata Snapshots (`frontend/vite.config.ts`, `frontend/src/seo/staticRoutes.ts`):**
   - Added `ratvicSeoStaticPlugin()` running during Vite `closeBundle` to generate flat `.html` snapshots matching Vercel `"cleanUrls": true` across all 39 canonical public routes plus `404.html`.
   - Every static file serves route-specific `<title>`, `<meta name="description">`, `<meta name="robots">`, `<link rel="canonical">`, Open Graph (`og:locale`, `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image`, `og:image:alt`, `article:published_time`, `article:modified_time`), Twitter (`summary_large_image` / `summary`), route-scoped `<script id="ratvic-route-jsonld" type="application/ld+json">`, and semantic `<noscript><main>...</main></noscript>` content with internal navigation links for non-JS crawlers and AI retrieval bots.
2. **True `404` & `noindex` Enforcement (`frontend/vercel.json`, `frontend/src/lib/seo.tsx`, Detail Pages):**
   - Removed the blind global catch-all rewrite on `ratvic.in` (`(app|crm|console).ratvic.in` keep full portal SPA routing + `X-Robots-Tag: noindex, nofollow`).
   - Added `"cleanUrls": true`, permanent `308` redirects (`/privacy`, `/terms`, `/cookies`, `/legal`, `/solutions/export-compliance-copilot`), explicit auth/onboarding/dashboard/CMS rewrites, and `X-Robots-Tag: noindex, nofollow` headers across `/login`, `/signup`, `/verify-email`, `/verification-success`, `/forgot-password`, `/reset-password`, `/account-pending`, `/auth-error`, `/onboarding`, `/dashboard*`, and `/404*`.
   - Updated `useSeo()` in `frontend/src/lib/seo.tsx` to strip `<link rel="canonical">` and `#ratvic-route-jsonld` when `noindex` is `true`, and marked missing-slug states across `ServiceDetailPage`, `SolutionDetailPage`, `IndustryDetailPage`, `CaseStudyDetailPage`, and `ArticleDetailPage` with `noindex: true`.
3. **Visual Breadcrumb Parity:**
   - Added `<Breadcrumb />` navigation to `ServicesPage.tsx`, `ContactPage.tsx`, `BookConsultationPage.tsx`, and `LegalPage.tsx` so every non-home public route has consistent hierarchical breadcrumbs.
4. **Canonical XML Sitemap (`frontend/public/sitemap.xml`):**
   - Updated to 39 verified public URLs (`lastmod: 2026-12-13`), excluding all auth, onboarding, dashboard, and portal routes.

### Phase 3 — Structured Data (`JSON-LD`)
1. **Separated Base Graph & Route Graph (`frontend/index.html`, `frontend/src/lib/seo.tsx`):**
   - `frontend/index.html` emits `#ratvic-base-jsonld` (`Organization` + `WebSite` with `@id` anchors `#organization` and `#website` and `contactPoint` `operations@ratvic.in`).
   - `useSeo()` updates `#ratvic-route-jsonld` cleanly per route with zero fabricated reviews, ratings, awards, or street addresses:
     - `HomePage`: `WebPage` + visible `FAQPage`
     - `AboutPage`: `AboutPage` + `BreadcrumbList`
     - `ServicesPage`, `SolutionsPage`, `IndustriesPage`, `CaseStudiesPage`, `InsightsPage`: `CollectionPage` (`ItemList`) + `BreadcrumbList`
     - `ServiceDetailPage`, `SolutionDetailPage`, `IndustryDetailPage`: `WebPage` + `Service` + `BreadcrumbList`
     - `ReconciliationSolutionPage`: `WebPage` + `SoftwareApplication` + `BreadcrumbList`
     - `CaseStudyDetailPage`: `TechArticle` + `BreadcrumbList`
     - `ArticleDetailPage`: `BlogPosting` (`datePublished`, `dateModified`) + visible-only `FAQPage` + `BreadcrumbList`
     - `ContactPage`, `BookConsultationPage`, `LegalPage`: `ContactPage` / `WebPage` + `BreadcrumbList`

### Phase 4 — GEO + AEO + AI Discovery & Crawler Governance
1. **8 Answer-Focused Engineering Guides (`frontend/src/data/aeoArticles.ts`, `catalogFallback.ts`, `V32__seed_geo_aeo_insights.sql`, `ArticleDetailPage.tsx`):**
   - Expanded `Insights` with 5 new guides + upgraded 3 existing articles, synchronized across frontend fallback/API merge and Flyway `V32` PostgreSQL migration.
   - Covered topics: *Invoice & Purchase Order Reconciliation*, *Three-Way Matching*, *Manufacturing Automation*, *Document Intelligence*, *Export & Supply-Chain Automation*, *Human Approval Workflows & AI Audit Trails*, *Deterministic Verification Layers*, and *HttpOnly Rotating Sessions*.
   - `ArticleDetailPage.tsx` now renders: **Direct Engineering Answer** block, structured markdown body, **Worked Workflow Example**, **Benefits vs. Operational Limitations**, interactive **Technical Q&A** (`<Accordion />` synced to `FAQPage` JSON-LD), **Related Services & Solutions** cards, and next-step CTA.
2. **Differentiated AI Crawler Policy (`frontend/public/robots-public.txt`, `frontend/vite.config.ts`, `frontend/public/llms.txt`):**
   - `Search & Live Retrieval` (`Googlebot`, `Bingbot`, `Applebot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`): Allowed on public pages, disallowed on auth/onboarding/dashboard/API/OAuth routes.
   - `Foundation-Model Grounding` (`Google-Extended`, `GPTBot`, `ClaudeBot`): Scoped to `/insights`, `/solutions`, `/services`, `/industries`, `/case-studies`, `/about`; disallowed on `/legal/` and all private/auth/API routes.
   - `Bulk Archival & Scrapers` (`CCBot`, `Bytespider`): Blocked with `Disallow: /`.
   - Synced `localRobotsPlugin()` in `frontend/vite.config.ts` to serve `public/robots-public.txt` directly, and refreshed `frontend/public/llms.txt`.

### Phase 5, 6 & 7 — SXO, Performance & Opt-In Analytics Hooks
1. **CSP-Compatible Opt-In Analytics & Search Verification (`frontend/src/lib/analytics.ts`, `main.tsx`, `vite.config.ts`, `vercel.json`, `frontend/.env.example`):**
   - Added `VITE_GA4_MEASUREMENT_ID` support (strict `G-[A-Z0-9]+` guard, anonymized IP, automatic skip on `app.` / `crm.` / `console.` portals) and `VITE_GSC_VERIFICATION` / `VITE_BING_VERIFICATION` build-time meta injection without inline scripts.
   - Updated `Content-Security-Policy` in `frontend/vercel.json` to permit `https://www.googletagmanager.com` and `https://www.google-analytics.com` / `https://region1.google-analytics.com` without weakening `script-src 'self'`.
2. **Performance Preservation:**
   - Preserved self-hosted variable `@fontsource-variable/*` WOFF2 preloads, `React.lazy` code splitting (3D hero scene lazy-loaded), `1440w`/`800w`/`400w` responsive `.webp` visuals, and immutable 1-year caching on `/assets/*`.

---

## 3. Files Changed

- `frontend/index.html`
- `frontend/src/lib/seo.tsx`
- `frontend/src/lib/analytics.ts` *(new)*
- `frontend/src/main.tsx`
- `frontend/src/seo/staticRoutes.ts` *(new)*
- `frontend/src/data/aeoArticles.ts` *(new)*
- `frontend/src/data/catalogFallback.ts`
- `frontend/src/pages/HomePage.tsx`
- `frontend/src/pages/AboutPage.tsx`
- `frontend/src/pages/ServicesPage.tsx`
- `frontend/src/pages/ServiceDetailPage.tsx`
- `frontend/src/pages/SolutionsPage.tsx`
- `frontend/src/pages/SolutionDetailPage.tsx`
- `frontend/src/pages/ReconciliationSolutionPage.tsx`
- `frontend/src/pages/IndustriesPage.tsx`
- `frontend/src/pages/IndustryDetailPage.tsx`
- `frontend/src/pages/CaseStudiesPage.tsx`
- `frontend/src/pages/CaseStudyDetailPage.tsx`
- `frontend/src/pages/InsightsPage.tsx`
- `frontend/src/pages/ArticleDetailPage.tsx`
- `frontend/src/pages/ContactPage.tsx`
- `frontend/src/pages/BookConsultationPage.tsx`
- `frontend/src/pages/LegalPage.tsx`
- `frontend/public/sitemap.xml`
- `frontend/public/robots-public.txt`
- `frontend/public/llms.txt`
- `frontend/vercel.json`
- `frontend/vite.config.ts`
- `frontend/.env.example`
- `frontend/src/__tests__/ui.test.tsx`
- `backend/src/main/resources/db/migration/V32__seed_geo_aeo_insights.sql` *(new)*
- `SEO_IMPLEMENTATION_REPORT.md` *(new)*
- `agent.md`

---

## 4. Remaining Issues & Manual Actions

1. **Search Console, Bing Webmaster & GA4 Property Verification (Operator Action):** No real verification tokens or GA4 Measurement IDs were fabricated or committed; operators must configure real values in Vercel environment variables (`VITE_GSC_VERIFICATION`, `VITE_BING_VERIFICATION`, `VITE_GA4_MEASUREMENT_ID`) or DNS TXT records.
2. **Backend `V32` Migration Rollout:** New guide rows in `V32__seed_geo_aeo_insights.sql` apply to PostgreSQL when Render redeploys the backend container; `InsightsPage` and `ArticleDetailPage` already merge fallback + API responses so all 8 articles render cleanly even prior to backend DB migration.
3. **Lighthouse Agentic Resource Discovery (`ard-schema`):** Lighthouse CI scored `agentic-browsing: 75` (`Performance/Accessibility/Best Practices/SEO` all `100`) because `/.well-known/ard.json` / `/.well-known/ai-catalog.json` is not yet configured; tracked below as an optional future enhancement.

---

## 5. Validation Results

| Check | Scope | Result | Details |
| --- | --- | --- | --- |
| Vitest unit suite (`npm --prefix frontend test`) | UI, typography, email schemas, sitemap/routes parity, AI `robots.txt` policy, AEO guides, `useSeo` canonical/`noindex` | **PASS** | `15/15` tests passed (`1.55s`) |
| TypeScript + Vite builds (`frontend`, `customer-app`, `crm`, `admin-console`) | All 4 frontend builds (`tsc && vite build`) | **PASS** | `4/4` succeeded cleanly |
| Static HTML, JSON-LD & Sitemap validator | All 39 generated `.html` routes + `404.html` + `sitemap.xml` + `V1..V32` Flyway sequence | **PASS** | `39` unique titles, `39` unique descriptions, `39` valid `@graph` JSON-LD pairs, `404.html` `noindex`, `0` errors |
| `localStorage` security scan | `frontend/src`, `apps/*`, `packages/*` | **PASS** | `0` forbidden `localStorage.` usages |
| GitHub Actions CI (`RATVIC CI #50838156498` @ `1279749`) | `static-security-audit`, `rust-engine`, `backend` (Testcontainers + Flyway `V1..V32`), all 4 frontend builds, `e2e` Playwright (`30 passed`) | **PASS** | `8/8` jobs succeeded |
| Lighthouse CI (`50838156498`) | Desktop & Mobile `/` | **PASS** | **Mobile:** `100` Perf / `100` A11y / `100` BP / `100` SEO (`FCP 1.0s`, `LCP 1.4s`, `TBT 40ms`, `CLS 0`). **Desktop:** `100` Perf / `100` A11y / `100` BP / `100` SEO (`FCP 0.3s`, `LCP 0.4s`, `TBT 0ms`, `CLS 0.002`) |
| Live Vercel Deployment (`dpl_2DFaS5Zm9315nWnBZ2zYxbr5UwKQ` @ `1279749`) | Live HTTP status, canonicals, JSON-LD, `308` redirects, `404`, `robots.txt`, `sitemap.xml`, `llms.txt`, portal `X-Robots-Tag`, headless Chrome Desktop & `390px` mobile | **PASS** | Public canonical routes return `200` with unique static `<title>`/`<link rel="canonical">`/JSON-LD/`<noscript>`; `/login`, `/signup`, `/onboarding`, `/dashboard`, `app.`, `crm.`, `console.` return `200` + `X-Robots-Tag: noindex, nofollow`; `/privacy` & `/solutions/export-compliance-copilot` return `308`; unknown paths return `HTTP 404` + `noindex,nofollow`; `0` console errors & `0` horizontal overflow at `1440px` & `390px` |

---

## 6. Search Console, Bing Webmaster, GA4 & IndexNow Setup Instructions

1. **Google Search Console (`https://search.google.com/search-console`)**
   - Add a **Domain property** for `ratvic.in` (recommended DNS TXT verification in Cloudflare/DNS provider) **OR** add a **URL prefix** `https://ratvic.in/` and set `VITE_GSC_VERIFICATION=<token>` in the Vercel Frontend Project Environment Variables, then redeploy.
   - Submit sitemap URL: `https://ratvic.in/sitemap.xml`.
   - Use **URL Inspection** on key pages (`/`, `/solutions/invoice-po-reconciliation`, `/insights/invoice-and-purchase-order-reconciliation-guide`) to confirm Rich Results (`FAQPage`, `SoftwareApplication`, `BlogPosting`, `BreadcrumbList`).
   - Do **not** add `app.ratvic.in`, `crm.ratvic.in`, or `console.ratvic.in` to public sitemaps; they intentionally return `X-Robots-Tag: noindex, nofollow`.

2. **Bing Webmaster Tools (`https://www.bing.com/webmasters`)**
   - Import verified Search Console property or verify via `VITE_BING_VERIFICATION=<token>` in Vercel (`<meta name="msvalidate.01" ...>`).
   - Submit `https://ratvic.in/sitemap.xml`.

3. **Bing IndexNow (Immediate Indexing Notification on Publish)**
   - Generate a random 32-character hex key (e.g., via `openssl rand -hex 16`) and publish `<key>.txt` containing the key inside `frontend/public/<key>.txt`.
   - After deployments updating articles or solutions, notify IndexNow via CI or release script (`POST https://api.indexnow.org/indexnow` with JSON body `{ "host": "ratvic.in", "key": "<key>", "keyLocation": "https://ratvic.in/<key>.txt", "urlList": [...] }`) for updated public URLs only.

4. **Google Analytics 4 (Opt-In, Public Site Only)**
   - Create a GA4 web data stream for `https://ratvic.in`.
   - Set `VITE_GA4_MEASUREMENT_ID=G-XXXXXXXXXX` in Vercel Frontend Environment Variables and redeploy (`analytics.ts` initializes `gtag.js` only when this variable matches `^G-[A-Z0-9]+$` and automatically skips `app.*`, `crm.*`, and `console.*`).

---

## 7. Future Content Recommendations

1. **Interactive Workflow Guides per Industry:** Add industry-specific worked numerical scenarios (for Logistics carrier detention disputes and Financial Operations GST TDS/TCS edge cases) once ERP field schemas stabilize.
2. **Release-Driven Changelog (`llms.txt` + `sitemap.xml`):** Add an automated check in CI that verifies every public article in `V*__*.sql` / `catalogFallback.ts` is present in `sitemap.xml` and `llms.txt` (extending the new Vitest check).
3. **Public Technical Glossary:** Publish concise canonical definitions for operational AI governance terms (e.g., *Deterministic Tolerance Band*, *Three-Way GRN Match*, *SHA-256 Execution Digest*) cross-linked into solution pages.
4. **Agentic Resource Discovery (`/.well-known/ard.json`):** Add a static Agentic Resource Discovery (ARD) JSON manifest under `frontend/public/.well-known/ard.json` to raise Lighthouse `agentic-browsing` from `75` to `100`.

