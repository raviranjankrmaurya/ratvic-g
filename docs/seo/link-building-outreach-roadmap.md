# RATVIC Authority, Link Building & Social Distribution Roadmap

**Objective:** Remediate SEOptimer `Links: F` safely through legitimate technical publications, B2B SaaS / ERP ecosystem directories, engineering communities, and transparent social distribution.  
**Policy:** Never purchase bulk/PBN links, never automate spam comments, and never claim unverified backlinks or client placements.

---

## 1. Core Linkable Assets Already Built on `ratvic.in`

Outreach pitches work only when linking to concrete, non-promotional engineering resources:
1. **Interactive PO-to-Invoice Verification Engine (`/solutions/invoice-po-reconciliation`)** — lets finance & ERP engineers test fixed-point `rust_decimal` tolerance evaluation live.
2. **RATVIC AgentOS Architecture Overview (`/services`)** — documents separation of AI parsing from deterministic financial calculation.
3. **Architecture & Security Engineering Guides (`/insights/*`)** — vendor-neutral technical deep dives (`three-way-matching-in-manufacturing-erp`, `why-ai-workflows-need-deterministic-verification`, `rotating-refresh-tokens-and-httponly-sessions`).

---

## 2. Backlink & Directory Tracking Ledger

> Note: All rows below represent planned outreach targets and verified directory categories (`Backlink Status: Not Live`, `Outreach Status: Planned`). Update statuses strictly when a live link or editorial approval is confirmed.

| Source | Category | Target Page on `ratvic.in` | Relevance | Link Status | Outreach Status | Notes |
|---|---|---|---|---|---|---|
| **G2 (RATVIC AgentOS Product Profile)** | B2B SaaS Directory | `https://ratvic.in/` | High (Enterprise AI & AP Automation) | Not Live | Planned | Create verified vendor listing for RATVIC AgentOS under AI Agent Platforms & Invoice Reconciliation. |
| **Capterra / Gartner Digital Markets** | B2B SaaS Directory | `https://ratvic.in/solutions/invoice-po-reconciliation` | High (AP & Procurement Software) | Not Live | Planned | Submit free vendor listing referencing Interactive 3-Way Match sandbox. |
| **Product Hunt** | Startup & Product Directory | `https://ratvic.in/` | High (RATVIC AgentOS launch) | Not Live | Planned | Launch interactive RATVIC AgentOS + Deterministic Reconciliation demo with engineering walkthrough. |
| **AlternativeTo** | Software Discovery Directory | `https://ratvic.in/solutions/invoice-po-reconciliation` | Medium-High | Not Live | Planned | List RATVIC as governed deterministic AP & AI workflow alternative. |
| **NASSCOM / Startup India Portal** | India Startup & Enterprise Ecosystem | `https://ratvic.in/about` | High (Greater Noida, UP, India) | Not Live | Planned | Register DPIIT/enterprise SaaS profile once incorporation documents are ready. |
| **SAP Community Technical Blogs** | ERP Ecosystem Community | `https://ratvic.in/insights/three-way-matching-in-manufacturing-erp` | High (SAP S/4HANA integration) | Not Live | Planned | Publish technical tutorial on decoupling SAP PO/GRN matching via Rust decimals. |
| **Oracle NetSuite / Tally Partner Ecosystem** | ERP Ecosystem Directory | `https://ratvic.in/services/ai-integration` | High (India & global ERP stack) | Not Live | Planned | Apply once customer pilot case studies transition from Concept Projects to verified production deployments. |
| **Dev.to & Hashnode (Engineering)** | Technical Community | `https://ratvic.in/insights/why-ai-workflows-need-deterministic-verification` | High (Java 21 / Rust / PostgreSQL RLS) | Not Live | Planned | Publish canonical engineering write-ups with `rel="canonical"` pointing to `https://ratvic.in/insights/...`. |
| **Hacker News (`Show HN` / Tech Posts)** | Technical Community | `https://ratvic.in/solutions/invoice-po-reconciliation` | High | Not Live | Planned | Submit technical write-up on fixed-point Rust verification for AI-extracted invoices (`rust_decimal`). |
| **GitHub Open-Source Spec Repo** | Developer Ecosystem | `https://ratvic.in/services` | High | Not Live | Planned | Publish reference schema contracts or open fixed-point invoice validator examples linking back to docs. |
| **Manufacturing Today India / Industrial Automation India** | Manufacturing Tech Publication | `https://ratvic.in/industries/manufacturing` | High | Not Live | Planned | Pitch contributed article on supplier quality certificates & 3-way PO matching in discrete manufacturing. |
| **ITLN (Indian Transport & Logistics News) / Logistics Insider** | Supply Chain & Logistics Publication | `https://ratvic.in/industries/export-supply-chain` | High | Not Live | Planned | Pitch contributed piece on pre-customs commercial invoice & HS-code parity verification before port filing. |
| **SupplyChainBrain / Automation World** | Global Supply Chain & Tech Publication | `https://ratvic.in/insights/export-and-supply-chain-documentation-automation` | Medium-High | Not Live | Planned | Pitch deterministic human-in-the-loop oversight in export & procurement automation. |

---

## 3. Social Profile Configuration & Sharing Strategy

### Verified Company Social Profiles (`sameAs`)
1. No unverified social handles are hardcoded into `index.html` or `Footer.tsx`.
2. Once official RATVIC LinkedIn, X, and GitHub organization pages exist, configure `VITE_ORGANIZATION_SAME_AS` cleanly in Vercel environment variables (comma-separated HTTPS URLs, e.g., `https://www.linkedin.com/company/...,https://x.com/...,https://github.com/...`).
3. Both `vite.config.ts` (`Organization` JSON-LD `sameAs` in static HTML) and `Footer.tsx` automatically surface those verified profiles sitewide without code edits.

### Editorial Distribution Cadence
- **Technical Breakdowns (Weekly / Bi-weekly):** Publish concise architecture posts on LinkedIn and X summarizing a single engineering problem (e.g., floating-point drift in GST invoices, HttpOnly cookie family rotation, or PostgreSQL RLS tenant isolation), linking back to `/insights/*` or `/solutions/invoice-po-reconciliation`.
- **On-Page Frictionless Sharing:** Every `/insights/*` guide and `/case-studies/*` page includes lightweight zero-tracker native LinkedIn, X, and Copy-Link actions (`SocialShareBar.tsx`) tracked via consent-gated GA4 `share_click` events.
- **Open Graph Consistency:** Every public page ships a route-matched `1200×630` JPEG OG card (`/og/*.jpg`), `summary_large_image` Twitter/X card, and `en_IN` locale metadata.
