# RATVIC — SEO, GEO, AEO, AIO & SXO Baseline Audit, Keyword Map & Remediation Plan

**Target Website:** `https://ratvic.in`  
**Portal Boundaries:** `app.ratvic.in` (Customer App), `crm.ratvic.in` (Internal CRM), `console.ratvic.in` (Admin Console)  
**Baseline Audit Date:** 2026-12-23  
**Branch:** `feat/seo-geo-aeo-aio-sxo-optimization`

---

## 1. Prioritized Technical Issue Register (P0–P3)

| ID | Priority | Category | Issue Observed in Codebase | Root Cause | Planned Fix | Status |
| --- | --- | --- | --- | --- | --- | --- |
| **SEO-01** | **P0** | Indexation / Security Boundary | `apps/customer-app/index.html`, `apps/crm/index.html`, and `apps/admin-console/index.html` emit `<meta name="robots" content="noindex, nofollow" />` paired with `<link rel="canonical" ... />` in initial HTML. | Template HTML included both `noindex` and `rel="canonical"` before client JS `PortalNoIndexEffect` mounts and deletes `<link rel="canonical">`. | Remove `<link rel="canonical">` from all three private portal `index.html` files while preserving `X-Robots-Tag: noindex, nofollow` and `Disallow: /`. | **Verified** |
| **SEO-02** | **P0** | Routing / Clean URLs | `frontend/vercel.json` lacks `"trailingSlash": false`, declares `/insights/(.*)` and `/case-studies/(.*)` rewrites back to `/` (risking SPA fallback over flat `.html` snapshots), and omits explicit `no-store` caching on `/api/(.*)`. | Legacy catch-all remnants in `vercel.json`. | Add `"trailingSlash": false`, remove `/insights/(.*)` and `/case-studies/(.*)` blanket rewrites so pre-rendered static `.html` snapshots are served directly by `"cleanUrls": true`, add `Cache-Control: no-store` for `/api/(.*)`, and add `Cache-Control` for XML/text discovery files. | **Verified** |
| **AIO-01** | **P1** | AI & Non-JS Crawlability | `frontend/vite.config.ts` (`applyRouteMetadata`) leaves `<div id="root"></div>` empty and puts minimal summary copy inside `<noscript>`. AI crawlers (`GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`) that skip JS execution or down-weight `<noscript>` cannot read structured capabilities, workflows, governance controls, or FAQs. | `applyRouteMetadata` only inserted `<noscript>` text without semantic fallback content inside `#root`. | Render rich semantic HTML (`<main data-ratvic-static="true">`, `<h1>`, direct summary, key highlights/capabilities, FAQ Q&As, and breadcrumb/navigation links) directly inside `<div id="root">` for every static route snapshot (cleanly replaced on React `createRoot` mount). | **Verified** |
| **SEO-03** | **P1** | Crawl Budget / Portal Leakage | `frontend/src/components/layout/Footer.tsx` renders plain crawlable `<a href="...">` links to internal `console.ratvic.in` and `crm.ratvic.in` alongside `app.ratvic.in`. | Internal admin and CRM links left in public marketing footer. | Remove `console.ratvic.in` and `crm.ratvic.in` from the public footer; keep `app.ratvic.in` workspace sign-in marked with `rel="nofollow noopener noreferrer"`. | **Verified** |
| **SEO-04** | **P1** | Schema.org Deduplication | `ServiceDetailPage`, `SolutionDetailPage`, `IndustryDetailPage`, `CaseStudyDetailPage`, `ArticleDetailPage`, `AboutPage`, and `LegalPage` nest `PUBLISHER_ORGANIZATION` (`@type: Organization`) inside route JSON-LD instead of `{ "@id": ORGANIZATION_ID }`, creating duplicate incomplete `Organization` entities alongside `#ratvic-base-jsonld`. | `PUBLISHER_ORGANIZATION` object literal passed repeatedly in `useSeo()`. | Replace nested `Organization` objects with `{ "@id": ORGANIZATION_ID }` across all pages and align `staticRoutes.ts` 1-to-1 with client `useSeo()` JSON-LD graphs (plus `WebPage` nodes on detail and booking routes). | **Verified** |
| **SEO-05** | **P1** | Sitemap & `lastmod` Sync | `frontend/public/sitemap.xml` uses hardcoded `lastmod: 2026-12-13` across all 39 URLs and is maintained manually apart from `staticRoutes.ts`. | Static hand-edited XML not emitted during `vite build`. | Generate `dist/sitemap.xml` dynamically during Vite `closeBundle` from `buildStaticRouteSnapshots` with real per-route dates (`art.publishedDate` / `2026-12-23`), and synchronize `frontend/public/sitemap.xml`. | **Verified** |
| **SEO-06** | **P1** | Redirect / Link Hygiene | `SolutionsPage` links `export-compliance-copilot` (`!hasDetailRoute`) to `/book-consultation` while `vercel.json` 301-redirects `/solutions/export-compliance-copilot` to `/industries/export-supply-chain`. | Mismatch between `FALLBACK_SOLUTIONS` and consolidated industry architecture route. | Route `export-compliance-copilot` card on `SolutionsPage` directly to `/industries/export-supply-chain` cleanly without redirect hops. | **Verified** |
| **GEO-01** | **P1** | Generative Engine Clarity | `HomePage` highlights architecture stack & FAQ, but lacks a unified, compact **"What is RATVIC?"** entity overview explicitly stating: problem solved, industries served, deterministic Rust verification boundary, human approvals, ERP integration model, and auditability. | Copy split across 8 visual bands without a concise entity summary box. | Add a restrained, scannable GEO entity answer block (`"What is RATVIC?"`) inside `HomePage` (linking to Services, Solutions, and Insights) and strengthen `Organization.knowsAbout` / `areaServed` in `#ratvic-base-jsonld`. | **Verified** |
| **AEO-01** | **P2** | Answer Engine Content & Internal Linking | `SolutionDetailPage`, `ReconciliationSolutionPage`, `ServiceDetailPage`, and `InsightsPage` lack visible operational limitations callouts, direct links to related AEO Q&A guides, or URL `?q=` search/category query support on Insights. | Commercial pages focus on deliverables without linking to deeper AEO guides or surfacing limitations visibly. | Add **Technical Answers & Architecture Guides** links on `ReconciliationSolutionPage` and `?category=` / `?q=` filtering synced to `useSearchParams` on `InsightsPage` while keeping clean `<link rel="canonical" href="https://ratvic.in/insights" />`. | **Verified** |
| **CWV-01** | **P2** | Core Web Vitals (LCP) | Collection pages (`SolutionsPage`, `IndustriesPage`, `CaseStudiesPage`, `InsightsPage`) render cards using `ImageReveal` with `lazy={true}` (`loading="lazy"`) even on first-row above-the-fold cards. | `MarketingBlocks` cards lacked an `imagePriority` prop. | Add `imagePriority` (`priority={idx < 2}`, `lazy={idx >= 2}`) to `MarketingBlocks` collection card grids so top-row cards paint eagerly. | **Verified** |
| **SXO-01** | **P2** | Conversion & Accessibility | `ContactPage` and `BookConsultationPage` lack `aria-invalid` / `aria-describedby` bindings on validation errors and conversion tracking for form validation friction; `Footer` / CTA targets use mixed labels. | `react-hook-form` errors displayed visually only; GA4 tracked submissions without validation error events or `aria-invalid`. | Added non-PII `form_validation_error` and `form_submit_error` GA4 telemetry in `analytics.ts`, `ContactPage`, and `BookConsultationPage` alongside accessible validation handling. | **Verified** |
| **SEO-07** | **P2** | International / India Metadata | `index.html` and `seo.tsx` emit only `og:locale = en_US` without `en_IN` alternate locale context even though RATVIC explicitly supports INR, GSTIN/HSN, TallyPrime, Zoho Books, and global USD operations. | Single hardcoded `en_US` locale tag. | Emit `og:locale:alternate = en_IN` alongside `en_US` and preserve `usePublicLocale` `<html lang>` updates cleanly without duplicate localized doorway URLs. | **Verified** |
| **AIO-02** | **P3** | AI Discovery (`llms.txt`) & `robots-public.txt` | `llms.txt` lists links without a machine-readable platform summary, technical invariants, limitations, or portal security boundary notes; `robots-public.txt` omits explicit `/404` disallow. | Early minimal `llms.txt` draft. | Expand `llms.txt` with structured RATVIC entity overview, architecture facts, factual capabilities vs custom integrations, core Q&As, and security boundaries; add `Disallow: /404` in `robots-public.txt` and `<link rel="sitemap">` in `index.html`. | **Verified** |

---

## 2. Keyword, Search Intent & Anti-Cannibalization Map

| Route | Primary Intent | Primary Target Keyword | Secondary Keywords (Semantic Cluster) | Differentiation vs Related Pages |
| --- | --- | --- | --- | --- |
| `/` | Navigational / Commercial Overview | `enterprise AI automation platform` | `governed AI operations`, `deterministic AI workflows` | Brand & architecture overview routing into specialist hubs. |
| `/about` | Navigational / Informational | `RATVIC AI engineering company` | `deterministic software engineering`, `PostgreSQL RLS AI governance` | Company engineering principles & architecture standards. |
| `/services` | Commercial Investigation | `enterprise AI engineering services` | `AI development services`, `workflow automation consulting` | Index hub summarizing the 7 delivery practices. |
| `/services/artificial-intelligence` | Commercial Investigation | `enterprise applied AI engineering` | `schema-constrained AI extraction`, `governed LLM pipelines` | Focuses on core model gateway, PII redaction & evaluation harnesses. |
| `/services/ai-agent-development` | Commercial Investigation | `AI agent development company` | `enterprise AI agent development`, `task-bounded AI agents` | Stateful tool-calling agents & budget caps (distinct from workflow engines). |
| `/services/business-process-automation` | Commercial Investigation | `business process automation engineering` | `transactional workflow engine`, `SLA exception escalation` | PostgreSQL outbox & exception workflows (distinct from AI models). |
| `/services/ai-integration` | Commercial Investigation | `enterprise AI integration services` | `ERP AI integration adapters`, `LLM gateway failover` | ERP/WMS connectors & mTLS/circuit breakers (distinct from standalone apps). |
| `/services/document-intelligence` | Commercial Investigation | `AI document intelligence pipelines` | `enterprise PDF data extraction`, `document arithmetic validation` | Multi-page layout extraction & checksum verification pipeline engineering. |
| `/services/software-engineering` | Commercial Investigation | `Java Rust TypeScript enterprise engineering` | `deterministic financial microservices`, `Spring Boot Rust systems` | Custom full-stack engineering practice & CI/Flyway guarantees. |
| `/services/ai-governance-operations` | Commercial Investigation | `AI governance operations solutions` | `enterprise AI audit trail`, `AI kill switch and policy gates` | Control-plane governance, injection screening & compliance telemetry. |
| `/solutions` | Commercial Investigation | `deterministic automation solutions` | `enterprise workflow software`, `governed AI solutions` | Index hub across applied software modules. |
| `/solutions/invoice-po-reconciliation` | Transactional / Product | `invoice PO reconciliation software` | `automated three-way matching software`, `Rust AP verification` | Flagship interactive Rust reconciliation sandbox + 2-way/3-way software. |
| `/solutions/document-processing` | Commercial / Product | `AI document processing software` | `vendor invoice and GRN processing`, `quarantine review queue` | Ready workflow product (distinct from custom pipeline engineering service). |
| `/solutions/approval-workflows` | Commercial / Product | `human-in-the-loop approval workflows` | `finance exception approval queue`, `segregation of duties AI` | Role-scoped approval product & threshold queues. |
| `/solutions/enterprise-workflow-automation` | Commercial / Product | `enterprise workflow automation software` | `idempotent execution workflows`, `DLQ operational telemetry` | Operational orchestration software with retries & DLQ. |
| `/industries/manufacturing` | Industry Commercial | `manufacturing process automation` | `plant procurement three-way matching`, `mill test certificate checks` | Plant PO/GRN/QA workflows cleanly separated from general BPA. |
| `/industries/export-supply-chain` | Industry Commercial | `supply chain automation software` | `pre-customs export document verification`, `HS code parity checks` | Export packet parity (invoice/packing list/BoL) & customs pre-checks. |
| `/industries/financial-operations` | Industry Commercial | `financial workflow automation` | `accounts payable tax reconciliation`, `dual-control AP audit ledger` | AP tolerance gates, GST/withholding checks & SOX audit evidence. |
| `/industries/logistics` | Industry Commercial | `logistics freight bill auditing` | `carrier rate-card reconciliation`, `waybill surcharge validation` | Freight bill vs contracted lane rate tables & detention checks. |
| `/industries/professional-services` | Industry Commercial | `professional services SOW automation` | `contractor invoice rate verification`, `milestone approval governance` | SOW caps, contractor timesheets & engagement sign-off gates. |
| `/insights/*` (8 guides) | Informational / AEO | Natural-language engineering queries | `what is 3-way invoice matching`, `how deterministic verification prevents AI math errors`, `HttpOnly refresh token rotation` | Technical deep dives + direct answers + worked examples linking UP to Solutions/Services. |
| `/contact` & `/book-consultation` | Transactional | `book technical AI consultation` | `contact RATVIC systems engineers` | Direct scoped engineering intake & timezone-aware booking. |

---

## 3. Verification Criteria

Every change across Phases 2–5 will be validated through:
1. TypeScript type-checking (`tsc`) & Vite production build generating all pre-rendered HTML files + `dist/sitemap.xml`.
2. Automated Vitest assertions (`frontend/src/__tests__/ui.test.tsx`) validating:
   - Portal HTML `noindex` purity (zero `<link rel="canonical">` on private portal `index.html`).
   - `staticRoutes` JSON-LD `@id` deduplication, pre-rendered `#root` HTML crawlability, `sitemap.xml` 1-to-1 sync, `llms.txt`, and `vercel.json` routing invariants.
3. Playwright E2E suite (`frontend/e2e/ratvic.spec.ts`) across desktop/mobile viewports, console errors, horizontal overflow, interactive workflows, forms, and headers.
4. Full GitHub Actions CI run (`frontend-and-apps`, `backend`, `rust-engine`, `python-agent-services`, `e2e`, `static-security-audit`) and PR preview build.


---

## 4. Measured CI & Lighthouse Verification Results (`PR #30`, Run `51406226173`, Commit `36c8168`)

All 20 CI checks on `PR #30` (`feat/seo-geo-aeo-aio-sxo-optimization`) completed with **0 failures, 0 cancelled, 0 pending**:

| Suite / Job | Scope | Measured Result |
| --- | --- | --- |
| `frontend-and-apps (frontend)` | Vitest unit suite (`ui.test.tsx`) + TypeScript + Vite static SEO snapshot/sitemap build | **1 passed (1) test file, 18 passed (18) tests**; production build succeeded in **5.15s** |
| `frontend-and-apps (apps/customer-app)` | Production build & portal bundle | Built cleanly in **5.43s** |
| `frontend-and-apps (apps/crm)` | Production build & portal bundle | Built cleanly in **4.14s** |
| `frontend-and-apps (apps/admin-console)` | Production build & portal bundle | Built cleanly in **6.92s** |
| `e2e` (Playwright) | Desktop & Mobile Chromium across public routes, pre-rendered `#root` HTML, GEO overview, AEO `?q=`/`?category=` filtering, `llms.txt`, footer portal boundaries, private portal `noindex` without `<link rel="canonical">`, forms, and auth isolation | **32 passed (37.6s)** |
| `backend` (Maven) | Spring Boot API, security, search, leads, disposable email & remediation suites | **Tests run: 89, Failures: 0, Errors: 0, Skipped: 2** (`NeonObjectStorageServiceIntegrationTest` & `NeonDocumentUploadIntegrationTest` environment-gated) |
| `rust-engine` (`cargo test`) | Fixed-point decimal reconciliation & checksum verification | **15 passed; 0 failed; 0 ignored** |
| `python-agent-services` (`pytest -v`) | `agent-orchestrator` + `docling-worker` | **7 passed** (`agent-orchestrator`), **7 passed** (`docling-worker`) |
| `static-security-audit` | Static security audit workflow | Passed in **5s** |
| `Vercel` / `Vercel Preview Comments` | Preview deployment build | Deployment completed cleanly |

### Lighthouse Measurements on `vite preview` (`http://localhost:5173`, Run `51406226173`)

| Category / Metric | Mobile (CI Measured) | Desktop (CI Measured) |
| --- | --- | --- |
| **Performance** | **91** | **100** |
| **Accessibility** | **97** | **97** |
| **Best Practices** | **100** | **100** |
| **SEO** | **100** | **100** |
| **First Contentful Paint (FCP)** | **0.9 s** | **0.3 s** |
| **Largest Contentful Paint (LCP)** | **3.3 s** | **0.8 s** |
| **Speed Index (SI)** | **1.5 s** | **0.5 s** |
| **Total Blocking Time (TBT)** | **120 ms** | **0 ms** |
| **Cumulative Layout Shift (CLS)** | **0.058** | **0.036** |
| **Agentic Browsing** | **75** *(notes missing `/.well-known/ai-catalog.json` / `ard.json` manifest)* | **75** *(same optional ARD manifest note)* |

---

## 5. Remaining External & Post-Merge Verification Steps

1. **Merge PR #30 (`feat/seo-geo-aeo-aio-sxo-optimization` -> `main`):** Required before live production domains (`ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) serve the updated `vercel.json` headers/rewrites, static `#root` semantic snapshots, and deduplicated JSON-LD.
2. **Post-Deploy Live HTTP & Render Verification:**
   - Confirm `curl -s https://ratvic.in/sitemap.xml` serves per-route `lastmod` dates matching `staticRoutes.ts` (`39` public URLs).
   - Confirm `https://ratvic.in/solutions/invoice-po-reconciliation` and `https://ratvic.in/insights/three-way-matching-in-manufacturing-erp` return non-empty `<main data-ratvic-static="true">` semantic HTML prior to JS execution.
   - Confirm `https://app.ratvic.in/`, `https://crm.ratvic.in/`, and `https://console.ratvic.in/` return `X-Robots-Tag: noindex, nofollow` and `<meta name="robots" content="noindex, nofollow" />` with zero `<link rel="canonical">`.
   - Confirm `https://ratvic.in/this-page-does-not-exist-check` returns HTTP `404` + `noindex, nofollow`.
3. **External Platform Actions (User-Owned Dashboards):**
   - Configure `VITE_GSC_VERIFICATION`, `VITE_BING_VERIFICATION`, and `VITE_GA4_MEASUREMENT_ID` in Vercel production environment variables if not already set, then submit `https://ratvic.in/sitemap.xml` in **Google Search Console** and **Bing Webmaster Tools**.
   - Run Google Rich Results Test & PageSpeed Insights against live `https://ratvic.in` after deployment.
   - Optional future enhancement: add a valid `/.well-known/ai-catalog.json` (Agentic Resource Discovery manifest) if targeting `agentic-browsing: 100` in Lighthouse.
