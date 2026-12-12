# RATVIC Technical SEO & Indexing Report

**Baseline Lighthouse SEO:** `100` (Mobile & Desktop)  
**Post-Remediation Lighthouse SEO:** **`100`** (Mobile & Desktop, verified in CI `#48996448058`)

---

## 1. Metadata Coverage (`frontend/src/lib/seo.tsx` + `frontend/index.html`)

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
| **Auth / Onboarding / 404** | Page-specific titles | Context-specific descriptions | `noindex,nofollow` |

- Open Graph (`og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image`) and Twitter Card (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`) tags are emitted on every public route.
- Canonical links resolve deterministically to `https://ratvic.in{cleanPath}` with no trailing-slash duplicates or `www.` variance.

---

## 2. Structured Data (JSON-LD)

- `frontend/index.html`: Global `Organization` (`name: "RATVIC"`, `url: "https://ratvic.in"`, `email: "operations@ratvic.in"`, `logo: "https://ratvic.in/ratvic-logo.png"`) and `WebSite`.
- `HomePage.tsx`: `FAQPage` (`@type: "FAQPage"`) strictly matching the 3 visible `GOVERNANCE_FAQ` entries.
- `ReconciliationSolutionPage.tsx`: `SoftwareApplication` (`applicationCategory: "BusinessApplication"`, `operatingSystem: "Web"`) + `BreadcrumbList` (zero fabricated ratings or prices).
- `ServiceDetailPage.tsx`: `Service` + `BreadcrumbList`.
- `ArticleDetailPage.tsx`: `Article` + `BreadcrumbList`.
- `SolutionDetailPage.tsx`, `IndustryDetailPage.tsx`, `CaseStudyDetailPage.tsx`: `BreadcrumbList`.

---

## 3. Sitemap & Robots Configuration

- **`frontend/public/sitemap.xml`**: Contains `34` canonical, indexable URLs on `https://ratvic.in` with `<lastmod>2026-12-05</lastmod>`. Excludes auth, onboarding, 404, and private portal URLs.
- **`frontend/public/robots-public.txt`** (`ratvic.in/robots.txt` via `frontend/vercel.json` rewrite): Allows `/` while disallowing `/login`, `/signup`, `/forgot-password`, `/onboarding`, `/reset-password`, `/verify-email`, `/verification-success`, `/account-pending`, `/auth-error`, `/dashboard`, and pointing to `Sitemap: https://ratvic.in/sitemap.xml`.
- **Private Portals (`app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`)**:
  - `frontend/vercel.json` emits `X-Robots-Tag: noindex, nofollow` HTTP response headers and rewrites `/robots.txt` -> `/robots-private.txt` (`User-agent: *\nDisallow: /`) whenever `host` matches `(app|crm|console)\.ratvic\.in` (while `ratvic.in/robots.txt` rewrites to `/robots-public.txt`).
  - `frontend/src/App.tsx` (`PortalNoIndexEffect`) enforces `noindex, nofollow` and strips `<link rel="canonical">` when rendering portal sub-apps.
  - Standalone `apps/*/index.html` and `apps/*/public/robots.txt` also enforce `noindex, nofollow` and `Disallow: /`.

---

## 4. Google Search Console Checklist (Manual Operator Steps)

1. Verify domain ownership for `ratvic.in` in Google Search Console via DNS TXT record (or URL prefix `https://ratvic.in/`).
2. Confirm Vercel primary domain redirects `https://www.ratvic.in/*` -> `https://ratvic.in/*` cleanly (301/308).
3. Submit `https://ratvic.in/sitemap.xml` under **Indexing -> Sitemaps** (`34` URLs).
4. Inspect `/`, `/services/ai-agent-development`, `/solutions/invoice-po-reconciliation`, and `/contact` via **URL Inspection** and click **Request Indexing**.
5. Monitor **Pages / Indexing** coverage to verify zero auth/portal URLs appear in the index.
6. Review **Core Web Vitals** (Mobile & Desktop) and **Mobile Usability** once field CrUX data accumulates.
7. Monitor **Search Results / Performance** queries and CTR.
