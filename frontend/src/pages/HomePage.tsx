// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { ArrowRightIcon, CheckCircleIcon, ShieldCheckIcon } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { trackPublicEvent } from "../lib/analytics";
import { usePublicLocale } from "../lib/i18n";
import { ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Upload business documents",
    detail:
      "Submit supplier invoices, purchase orders, and receiving records through the RATVIC workspace or REST API.",
  },
  {
    step: "02",
    title: "Extract structured information",
    detail:
      "Parse unstructured PDFs and line tables into canonical JSON fields checked for arithmetic parity.",
  },
  {
    step: "03",
    title: "Match and validate records",
    detail:
      "Run deterministic two-way (PO and invoice) and three-way (with goods receipt) matching in isolated Rust fixed-point code.",
  },
  {
    step: "04",
    title: "Identify discrepancies",
    detail:
      "Flag unit-price variances, quantity mismatches, unapproved surcharge lines, and tax differences against configured tolerances.",
  },
  {
    step: "05",
    title: "Route exceptions for human review",
    detail:
      "Hold flagged exceptions in an approval queue so authorized finance reviewers approve or reject changes with an audit digest.",
  },
];

const CAPABILITY_GROUPS = [
  {
    title: "AI & Agent Engineering",
    summary:
      "Task-bounded enterprise agents, schema-constrained extraction, and policy guardrails with spend limits and audit logs.",
    links: [
      { label: "Artificial Intelligence", to: "/services/artificial-intelligence" },
      { label: "AI Agent Development", to: "/services/ai-agent-development" },
      { label: "AI Governance & Operations", to: "/services/ai-governance-operations" },
    ],
  },
  {
    title: "Document Intelligence & Reconciliation",
    summary:
      "Layout-aware PDF parsing, header-to-line checksum gates, and deterministic Rust matching for procurement and payables.",
    links: [
      { label: "Document Intelligence", to: "/services/document-intelligence" },
      { label: "Document Processing", to: "/solutions/document-processing" },
      { label: "Invoice & PO Reconciliation", to: "/solutions/invoice-po-reconciliation" },
    ],
  },
  {
    title: "Workflow Automation & Software Engineering",
    summary:
      "Transactional Java 21, Rust, and TypeScript platforms featuring approval queues, retry handling, and tenant data isolation.",
    links: [
      { label: "Business Process Automation", to: "/services/business-process-automation" },
      { label: "Software Engineering", to: "/services/software-engineering" },
      { label: "Approval Workflows", to: "/solutions/approval-workflows" },
    ],
  },
];

const INDUSTRIES = [
  {
    slug: "manufacturing",
    title: "Manufacturing",
    summary: "Three-way procurement matching against purchase orders, goods receipts, and supplier invoices.",
    image: "/assets/images/industry-manufacturing-photo.webp",
    image400: "/assets/images/industry-manufacturing-photo-400.webp",
    alt: "Industrial manufacturing facility representing procurement and invoice automation",
  },
  {
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    summary: "Document normalization and cross-verification architectures for commercial invoices and packing records.",
    image: "/assets/images/industry-supply-chain-photo.webp",
    image400: "/assets/images/industry-supply-chain-photo-400.webp",
    alt: "Maritime container terminal representing export and supply chain document verification",
  },
  {
    slug: "financial-operations",
    title: "Financial Operations",
    summary: "Fixed-point decimal invoice checks, tax variance flags, and role-scoped approval workflows.",
    image: "/assets/images/industry-financial-operations-photo.webp",
    image400: "/assets/images/industry-financial-operations-photo-400.webp",
    alt: "Financial operations office building representing accounts payable verification",
  },
  {
    slug: "logistics",
    title: "Logistics",
    summary: "Structured extraction and variance review for carrier bills and contracted rate schedules.",
    image: "/assets/images/industry-logistics-photo.webp",
    image400: "/assets/images/industry-logistics-photo-400.webp",
    alt: "Freight logistics facility representing billing and rate audit workflows",
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    summary: "Vendor billing verification, milestone review queues, and tenant-isolated audit trails.",
    image: "/assets/images/industry-professional-services-photo.webp",
    image400: "/assets/images/industry-professional-services-photo-400.webp",
    alt: "Professional services office representing milestone and vendor invoice approval",
  },
];

export default function HomePage() {
  const { copy } = usePublicLocale();

  useSeo({
    title: "Enterprise AI & Automation | RATVIC",
    description:
      "RATVIC builds governed AI agents, document intelligence systems and enterprise workflow automation for finance, procurement and operations.",
    path: "/",
    image: "/assets/images/hero-operations-facility.webp",
    imageAlt: "RATVIC AgentOS enterprise AI and workflow automation platform",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        name: "Enterprise AI & Automation | RATVIC",
        description:
          "RATVIC builds governed AI agents, document intelligence systems and enterprise workflow automation for finance, procurement and operations.",
        url: `${SITE_URL}/`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#agentos`,
        name: "RATVIC AgentOS",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: `${SITE_URL}/`,
        provider: { "@id": ORGANIZATION_ID },
        featureList: [
          "Invoice & Purchase Order Document Processing",
          "Deterministic Fixed-Point Matching in Rust",
          "Price, Quantity & Tax Variance Detection",
          "Role-Scoped Human Approval Workflows",
          "PostgreSQL Tenant Row-Level Security & SHA-256 Digests",
        ],
        description:
          "Enterprise AI and workflow automation platform by RATVIC featuring Invoice & PO Reconciliation, document intelligence, and human approval governance.",
      },
    ],
  });

  return (
    <PublicLayout>
      {/* Section 1 — Hero */}
      <section className="bg-[#0B0F14] py-14 sm:py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-6">
            <p className="text-xs font-medium text-[#007A74]">
              RATVIC · Enterprise AI &amp; Automation Company
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-[1.1] text-[#E8EDF2] sm:text-5xl">
              {copy.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              {copy.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/book-consultation"
                onClick={() =>
                  trackPublicEvent("book_consultation_click", {
                    cta_location: "hero_primary",
                    target: "/book-consultation",
                  })
                }
                className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#007A74] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                <span>{copy.hero.primaryCta}</span>
                <ArrowRightIcon size={16} />
              </Link>
              <Link
                to="/solutions"
                onClick={() =>
                  trackPublicEvent("solution_cta_click", {
                    cta_location: "hero_secondary",
                    target: "/solutions",
                  })
                }
                className="inline-flex min-h-[46px] items-center rounded-lg border border-[#26313B] bg-[#141A20] px-6 py-2.5 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                {copy.hero.secondaryCta}
              </Link>
            </div>

            <div className="mt-7">
              <Link
                to="/solutions/invoice-po-reconciliation"
                className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#E8EDF2]"
              >
                <span>{copy.hero.bannerText}</span>
                <span className="font-semibold text-[#007A74]">{copy.hero.bannerAction}</span>
                <ArrowRightIcon size={13} className="text-[#007A74]" />
              </Link>
            </div>
          </div>

          {/* Meaningful Product / Operations Visual */}
          <div className="min-w-0 lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-[#26313B] bg-[#141A20]">
              <img
                src="/assets/images/hero-operations-facility.webp"
                srcSet="/assets/images/hero-operations-facility-400.webp 400w, /assets/images/hero-operations-facility-800.webp 800w, /assets/images/hero-operations-facility.webp 1440w"
                sizes="(max-width: 1023px) 92vw, 46vw"
                alt="Enterprise operations environment supported by RATVIC AgentOS document and reconciliation workflows"
                width={1440}
                height={810}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className="aspect-[16/10] h-auto w-full object-cover"
              />
              <div className="grid gap-4 border-t border-[#26313B] p-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-semibold text-[#E8EDF2]">Document Intake</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                    Invoices &amp; POs parsed into typed JSON schemas.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#E8EDF2]">Rust Verification</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                    Fixed-point math verifies line prices, quantities &amp; tax.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#E8EDF2]">Human Review</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                    Exceptions pause for role-authorized sign-off.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2 — Flagship Solution: Invoice & PO Reconciliation */}
      <section className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <p className="text-xs font-medium text-[#007A74]">Flagship Offering · RATVIC AgentOS</p>
              <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                {copy.sections.workbenchTitle}
              </h2>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
                {copy.sections.workbenchSubtitle}
              </p>

              <ul className="mt-6 space-y-3 text-sm text-[#E8EDF2]">
                {[
                  "Invoice and purchase-order PDF extraction into structured line items",
                  "Two-way (PO and invoice) and three-way matching (with goods receipts where supported)",
                  "Unit-price, quantity, surcharge, and tax variance detection",
                  "Deterministic fixed-point calculation inside the Rust verification service",
                  "Role-based human approval queues for flagged discrepancies",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckCircleIcon size={17} weight="duotone" className="mt-0.5 shrink-0 text-[#007A74]" />
                    <span className="leading-relaxed text-[#94A3B8]">{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-7">
                <Link
                  to="/solutions/invoice-po-reconciliation"
                  onClick={() =>
                    trackPublicEvent("solution_cta_click", {
                      cta_location: "flagship_section",
                      target: "/solutions/invoice-po-reconciliation",
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <span>Explore Invoice &amp; PO Reconciliation</span>
                  <ArrowRightIcon size={15} />
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14]">
                <img
                  src="/assets/images/solution-reconciliation-photo.webp"
                  srcSet="/assets/images/solution-reconciliation-photo-400.webp 400w, /assets/images/solution-reconciliation-photo.webp 800w"
                  sizes="(max-width: 1023px) 92vw, 38vw"
                  alt="Invoice and purchase order reconciliation desk and deterministic audit flow"
                  width={800}
                  height={450}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] h-auto w-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="mt-10 overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] px-5 py-3">
              <span className="text-xs font-semibold text-[#E8EDF2]">
                Interactive Demo — Sandbox Sample Data
              </span>
              <span className="text-xs text-[#94A3B8]">
                Uses synthetic fixtures (PO-2026-1041 / 1042 / 1043), not live customer data
              </span>
            </div>
            <ReconciliationPreview />
          </div>
        </div>
      </section>

      {/* Section 3 — How It Works */}
      <section className="bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
              How it works
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
              Every verification follows a structured five-stage pipeline separating document parsing from financial calculations and human review.
            </p>
          </div>

          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <li
                key={item.step}
                className="flex min-w-0 flex-col rounded-xl border border-[#26313B] bg-[#141A20] p-5"
              >
                <span className="font-mono text-xs font-semibold text-[#007A74]">{item.step}</span>
                <h3 className="mt-2.5 text-base font-semibold text-[#E8EDF2]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{item.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Section 4 — Other Capabilities (3 Consolidated Groups) */}
      <section className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                {copy.sections.solutionsTitle}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                {copy.sections.solutionsSubtitle}
              </p>
            </div>
            <Link
              to="/services"
              className="text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              View all services &rarr;
            </Link>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {CAPABILITY_GROUPS.map((group) => (
              <div
                key={group.title}
                className="flex flex-col justify-between rounded-xl border border-[#26313B] bg-[#0B0F14] p-6"
              >
                <div>
                  <h3 className="text-lg font-semibold text-[#E8EDF2]">{group.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">{group.summary}</p>
                </div>
                <ul className="mt-6 space-y-2 border-t border-[#26313B] pt-4 text-xs">
                  {group.links.map((lnk) => (
                    <li key={lnk.to}>
                      <Link
                        to={lnk.to}
                        className="inline-flex items-center gap-1.5 font-medium text-[#007A74] hover:underline"
                      >
                        <span>{lnk.label}</span>
                        <ArrowRightIcon size={12} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 5 — Industries */}
      <section className="bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                {copy.sections.industriesTitle}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                Applied document extraction, invoice matching, and workflow governance across five target operating sectors.
              </p>
            </div>
            <Link
              to="/industries"
              className="text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              {copy.sections.allIndustries} &rarr;
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {INDUSTRIES.map((ind) => (
              <Link
                key={ind.slug}
                to={`/industries/${ind.slug}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#26313B] bg-[#141A20] transition-colors hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#0B0F14]">
                  <img
                    src={ind.image}
                    srcSet={`${ind.image400} 400w, ${ind.image} 800w`}
                    sizes="(max-width: 767px) 92vw, (max-width: 1023px) 46vw, 31vw"
                    alt={ind.alt}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transform-none"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                    {ind.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">{ind.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Section 6 — Enterprise Integration */}
      <section className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-10 rounded-xl border border-[#26313B] bg-[#0B0F14] p-7 sm:p-10 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <div className="flex items-center gap-2 text-xs font-medium text-[#007A74]">
                <ShieldCheckIcon size={16} weight="duotone" />
                <span>Integration Architecture</span>
              </div>
              <h2 className="mt-2.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                {copy.sections.architectureTitle}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                RATVIC supports document upload and REST JSON ingestion out of the box through the customer workspace. Custom integrations available based on project requirements for enterprise ERPs, accounting suites, webhooks, and internal databases.
              </p>
              <div className="mt-6">
                <Link
                  to="/services/ai-integration"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <span>Inspect custom API &amp; ERP integration scope</span>
                  <ArrowRightIcon size={15} />
                </Link>
              </div>
            </div>

            <div className="space-y-3 border-t border-[#26313B] pt-6 text-sm lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div>
                <p className="font-semibold text-[#E8EDF2]">Available Today</p>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                  REST APIs, document upload, PostgreSQL tenant RLS isolation, and human review portals.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#E8EDF2]">Scoped Per Project</p>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                  Custom integration adapters engineered around SAP S/4HANA, Oracle NetSuite, Zoho Books, TallyPrime, or internal SQL/REST ledgers.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 7 — Final CTA */}
      <section className="bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
            {copy.sections.closingTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            {copy.sections.closingSubtitle}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/book-consultation"
              onClick={() =>
                trackPublicEvent("book_consultation_click", {
                  cta_location: "final_cta",
                  target: "/book-consultation",
                })
              }
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#007A74] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <span>{copy.sections.closingPrimaryCta}</span>
              <ArrowRightIcon size={16} />
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-[46px] items-center rounded-lg border border-[#26313B] bg-[#141A20] px-6 py-2.5 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              {copy.sections.closingSecondaryCta}
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
