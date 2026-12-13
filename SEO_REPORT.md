# RATVIC Technical SEO & Indexing Report

**Baseline Lighthouse SEO:** `100` (Mobile & Desktop)  
**Post-Upgrade Lighthouse SEO:** **`100`** (Mobile & Desktop, verified in CI `#49088515814`)

---

## 1. Metadata & Canonicals (`frontend/src/lib/seo.tsx` + `frontend/index.html`)

| Page | `<title>` | Meta Description | Canonical / Robots |
| :--- | :--- | :--- | :--- |
| **Home** (`/`) | `RATVIC — Intelligence that moves business forward` | `We design, integrate, and operate intelligent systems that help businesses automate operations, connect workflows, and scale with confidence.` | `https://ratvic.in/` / `index,follow` |
| **Services** (`/services`) | `Services \| RATVIC` | `Seven enterprise engineering practices across Artificial Intelligence, AI agents, process automation, integration, software engineering, document intelligence, and governance.` | `https://ratvic.in/services` / `index,follow` |
| **Solutions** (`/solutions`) | `Solutions \| RATVIC` | `Applied enterprise automation solutions including deterministic Invoice & PO Reconciliation, Document Processing, Approval Workflows, and Enterprise Workflow Automation.` | `https://ratvic.in/solutions` / `index,follow` |
| **Reconciliation** (`/solutions/invoice-po-reconciliation`) | `Invoice & PO Reconciliation \| RATVIC` | `Deterministic 2-way and 3-way matching across purchase orders, goods receipts, and vendor invoices powered by a Rust decimal verification engine.` | `https://ratvic.in/solutions/invoice-po-reconciliation` / `index,follow` |
| **Industries** (`/industries`) | `Industries \| RATVIC` | `Automation architectures engineered for Manufacturing, Export & Supply Chain, Financial Operations, Logistics, and Professional Services.` | `https://ratvic.in/industries` / `index,follow` |
| **Case Studies** (`/case-studies`) | `Case Studies & Demonstrations \| RATVIC` | `Transparent RATVIC Concept Projects and Product Demonstrations across reconciliation, customs parity, and governed procurement.` | `https://ratvic.in/case-studies` / `index,follow` |
| **Insights** (`/insights`) | `Insights & Engineering Blog \| RATVIC` | `Technical architecture notes on deterministic AI verification, HttpOnly security, and manufacturing ERP automation.` | `https://ratvic.in/insights` / `index,follow` |
| **About** (`/about`) | `About RATVIC` | `RATVIC builds governed AI operations infrastructure with deterministic verification and enterprise software engineering.` | `https://ratvic.in/about` / `index,follow` |
| **Contact** (`/contact`) | `Contact Us \| RATVIC` | `Reach RATVIC engineering for AI agent systems, ERP integrations, and deterministic workflow automation.` | `https://ratvic.in/contact` / `index,follow` |
| **Auth / Onboarding / Portals / 404** | Portal/page-specific titles | Context-specific descriptions | `noindex,nofollow` |

- Open Graph and Twitter Card tags are injected per route via `useSeo`. Canonical URLs normalize to `https://ratvic.in{cleanPath}` without `www.` or trailing-slash duplicates.

---

## 2. Structured Data (JSON-LD)

- `frontend/index.html`: Global `Organization` and `WebSite`.
- `HomePage.tsx`: `FAQPage` (`GOVERNANCE_FAQ`, 3 visible entries).
- `ReconciliationSolutionPage.tsx`: `SoftwareApplication` (`BusinessApplication` / `Web`, no fabricated ratings/reviews) + `BreadcrumbList`.
- `ServiceDetailPage.tsx`: `Service` + `BreadcrumbList`.
- `ArticleDetailPage.tsx`: `Article` + `BreadcrumbList`.
- `SolutionDetailPage.tsx`, `IndustryDetailPage.tsx`, `CaseStudyDetailPage.tsx`: `BreadcrumbList`.

---

## 3. Sitemap, Robots & Indexing Isolation (Verified Live)

- **`https://ratvic.in/sitemap.xml`**: Live verified **`34`** canonical public URLs (`lastmod: 2026-12-05`); excludes auth routes and private portals.
- **`https://ratvic.in/llms.txt`** (`frontend/public/llms.txt`): Live verified `200 OK` concise machine-readable summary covering verified RATVIC services, solutions, industries, human-approval governance model, and canonical public URLs (optional AI crawler discovery helper; never a ranking guarantee).
- **`POST https://ratvic.in/api/v1/public/search`** (`PublicSearchService.java`): Public grounded search index backed strictly by published CMS entities with citation links to public pages and zero private tenant exposure.
- **`https://ratvic.in/robots.txt`** (`robots-public.txt` via `frontend/vercel.json`): Live verified `Allow: /`, private auth/onboarding/dashboard disallows, and `Sitemap: https://ratvic.in/sitemap.xml`.
- **Private Portals (`https://app.ratvic.in`, `https://crm.ratvic.in`, `https://console.ratvic.in`)**: Live verified `X-Robots-Tag: noindex, nofollow` HTTP headers AND live `robots.txt` returning `User-agent: *` + `Disallow: /`, backed by server-side `401`/`403` authentication on all portal APIs.

---

## 4. Google Search Console Checklist (Manual Operator Steps)

1. Verify `ratvic.in` domain ownership via DNS TXT record in Google Search Console.
2. Confirm `www.ratvic.in` -> `ratvic.in` canonical redirect on Vercel.
3. Submit `https://ratvic.in/sitemap.xml` (`34` URLs) under **Indexing -> Sitemaps**.
4. Run **URL Inspection** & **Request Indexing** for `/`, `/services/ai-agent-development`, `/solutions/invoice-po-reconciliation`, and `/contact`.
5. Monitor indexing coverage and CrUX field Core Web Vitals once field traffic accumulates.
