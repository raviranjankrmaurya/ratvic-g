// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { Cpu, GitBranch, LockKeyhole, Sparkles } from "lucide-react";
import { ArrowRightIcon, CheckCircleIcon, ShieldCheckIcon } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { AnimatedHowItWorks } from "../components/interactive/AnimatedHowItWorks";
import { AnnouncementBar } from "../components/interactive/AnnouncementBar";
import { CapabilityFlipCards } from "../components/interactive/CapabilityFlipCards";
import { DocumentWorkflowStage } from "../components/interactive/DocumentWorkflowStage";
import { FeatureCarouselSection } from "../components/interactive/FeatureCarouselSection";
import { HeroWorkflowStage } from "../components/interactive/HeroWorkflowStage";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { RevealSection } from "../components/interactive/RevealSection";
import { SectorShowcaseCarousel } from "../components/interactive/SectorShowcaseCarousel";
import { TrustArchitectureSection } from "../components/interactive/TrustArchitectureSection";
import { trackPublicEvent } from "../lib/analytics";
import { usePublicLocale } from "../lib/i18n";
import { ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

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
      {/* 1. Dismissible Platform Announcement Strip */}
      <AnnouncementBar />

      {/* 2. Centered Enterprise Hero + 3-Column Visual Product Bento */}
      <section className="bg-[#0B0F14] pb-16 pt-12 sm:pb-20 sm:pt-16 lg:pb-24 lg:pt-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-4xl text-center">
            <p className="ratvic-hero-enter font-mono text-xs font-semibold uppercase tracking-wider text-[#007A74]">
              RATVIC · Enterprise AI &amp; Automation Platform
            </p>
            <h1 className="ratvic-hero-enter mt-4 text-3xl font-semibold leading-[1.08] text-[#E8EDF2] sm:text-5xl lg:text-[54px]">
              <span className="text-[#007A74]">Meet RATVIC.</span> {copy.hero.title}
            </h1>
            <p className="ratvic-hero-enter-delay mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              {copy.hero.subtitle}
            </p>

            <div className="ratvic-hero-enter-cta mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to="/book-consultation"
                onClick={() =>
                  trackPublicEvent("book_consultation_click", {
                    cta_location: "hero_primary",
                    target: "/book-consultation",
                  })
                }
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#007A74] px-7 py-3 text-sm font-semibold text-white transition-all hover:bg-[#006863] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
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
                className="inline-flex min-h-[48px] items-center rounded-full border border-[#26313B] bg-[#141A20] px-7 py-3 text-sm font-medium text-[#E8EDF2] transition-all hover:bg-[#1B232B] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                {copy.hero.secondaryCta}
              </Link>
            </div>

            <div className="ratvic-hero-enter-cta mt-5">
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

          <div className="ratvic-hero-enter-visual mt-12">
            <HeroWorkflowStage />
          </div>
        </div>
      </section>

      {/* 3. BILL-Style Horizontal Features Carousel */}
      <FeatureCarouselSection />

      {/* 4. Split Section 1: Animated Document Capture Stage */}
      <section className="bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RevealSection>
            <DocumentWorkflowStage />
          </RevealSection>
        </div>
      </section>

      {/* 5. Split Section 2: Flagship Reconciliation Validate Stage + 3D Flip Cards */}
      <section className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RevealSection>
            <div className="grid items-center gap-10 lg:grid-cols-12">
              {/* Left Soft Tinted Validation Stage */}
              <div className="min-w-0 lg:col-span-6">
                <div className="ratvic-stage-cool overflow-hidden rounded-2xl border border-[#26313B] p-5 sm:p-8">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1 text-xs font-semibold text-[#E8EDF2] shadow-sm">
                      <ShieldCheckIcon size={14} weight="duotone" className="text-[#007A74]" />
                      Validate
                    </span>
                    <span className="ratvic-pill-ok rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold">
                      RUST_VERIFIED
                    </span>
                  </div>

                  <div className="mt-5 overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14] shadow-lg">
                    <img
                      src="/assets/images/solution-reconciliation-photo.webp"
                      srcSet="/assets/images/solution-reconciliation-photo-400.webp 400w, /assets/images/solution-reconciliation-photo.webp 800w"
                      sizes="(max-width: 1023px) 92vw, 44vw"
                      alt="Invoice and purchase order reconciliation desk and deterministic audit flow"
                      width={800}
                      height={450}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[16/9] h-auto w-full object-cover"
                    />
                    <div className="border-t border-[#26313B] bg-[#141A20] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#E8EDF2]">
                          PO-2026-1042 ↔ INV-99813
                        </span>
                        <span className="font-mono font-semibold text-[#007A74]">0.50% Tolerance</span>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 text-xs tabular-nums">
                        <div>
                          <p className="text-[11px] text-[#94A3B8]">PO Grand Total</p>
                          <p className="font-mono font-semibold text-[#E8EDF2]">INR 148,798.00</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[#94A3B8]">Invoice Grand Total</p>
                          <p className="font-mono font-semibold text-[#E8EDF2]">INR 154,403.00</p>
                        </div>
                      </div>
                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#0B0F14]" aria-hidden="true">
                        <div className="h-full w-4/5 rounded-full bg-[#007A74]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Reconciliation Narrative */}
              <div className="min-w-0 lg:col-span-6">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#007A74]">
                  Flagship Offering · RATVIC AgentOS
                </p>
                <h2 className="mt-2.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                  {copy.sections.workbenchTitle}
                </h2>
                <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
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
            </div>

            <CapabilityFlipCards />
          </RevealSection>
        </div>
      </section>

      {/* 6. BILL-Style Dual 2-Column Platform & Integration Feature Cards */}
      <section className="bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RevealSection>
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Dual Card 1: AgentOS Platform with Orbit Overlay */}
              <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-6 sm:p-8">
                <div>
                  <div className="ratvic-media-surface relative aspect-[16/9] overflow-hidden rounded-xl border border-[#26313B]">
                    <img
                      src="/assets/images/service-agents-photo.webp"
                      srcSet="/assets/images/service-agents-photo-400.webp 400w, /assets/images/service-agents-photo.webp 800w"
                      sizes="(max-width: 1023px) 92vw, 44vw"
                      alt="Optical verification nodes representing RATVIC AgentOS multi-stage pipeline"
                      width={800}
                      height={450}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover opacity-80"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                      <svg viewBox="0 0 240 240" className="ratvic-orbit-spin h-52 w-52 opacity-75">
                        <circle
                          cx="120"
                          cy="120"
                          r="70"
                          fill="none"
                          stroke="#8AB4F8"
                          strokeWidth="1"
                          strokeDasharray="6 6"
                        />
                        <circle
                          cx="120"
                          cy="120"
                          r="102"
                          fill="none"
                          stroke="#007A74"
                          strokeWidth="1"
                          strokeOpacity="0.8"
                        />
                      </svg>
                    </div>
                    <div className="pointer-events-none absolute inset-4 flex items-end justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0B0F14]/80 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                        <Cpu className="h-3.5 w-3.5 text-[#8AB4F8]" aria-hidden="true" />
                        Deterministic Guardrails
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0B0F14]/80 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                        <Sparkles className="h-3.5 w-3.5 text-[#8AB4F8]" aria-hidden="true" />
                        Schema Bounded
                      </span>
                    </div>
                  </div>

                  <p className="mt-6 font-mono text-xs font-semibold uppercase tracking-wider text-[#007A74]">
                    RATVIC AgentOS Platform
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2]">
                    Unify document intelligence, rule verification, and human sign-off
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                    Separate probabilistic parsing from deterministic arithmetic. RATVIC runs Java 21 orchestration alongside isolated Rust fixed-point verifiers and role-scoped review queues.
                  </p>
                </div>

                <div className="mt-6">
                  <Link
                    to="/services"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <span>Explore RATVIC Platform Services</span>
                    <ArrowRightIcon size={15} />
                  </Link>
                </div>
              </article>

              {/* Dual Card 2: Enterprise REST & Scoped ERP Integrations */}
              <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-6 sm:p-8">
                <div>
                  <div className="ratvic-media-surface relative aspect-[16/9] overflow-hidden rounded-xl border border-[#26313B]">
                    <img
                      src="/assets/images/service-integration-photo.webp"
                      srcSet="/assets/images/service-integration-photo-400.webp 400w, /assets/images/service-integration-photo.webp 800w"
                      sizes="(max-width: 1023px) 92vw, 44vw"
                      alt="Enterprise server and API integration architecture corridor"
                      width={800}
                      height={450}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover opacity-85"
                    />
                    <div className="pointer-events-none absolute inset-4 flex items-end justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0B0F14]/80 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                        <GitBranch className="h-3.5 w-3.5 text-[#8AB4F8]" aria-hidden="true" />
                        REST JSON &amp; Webhooks
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0B0F14]/80 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                        <LockKeyhole className="h-3.5 w-3.5 text-[#8AB4F8]" aria-hidden="true" />
                        PostgreSQL RLS
                      </span>
                    </div>
                  </div>

                  <p className="mt-6 font-mono text-xs font-semibold uppercase tracking-wider text-[#007A74]">
                    Integration Architecture
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2]">
                    {copy.sections.architectureTitle}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                    RATVIC supports document upload and REST JSON ingestion out of the box through the customer workspace. Custom integrations available based on project requirements for enterprise ERPs, accounting suites, webhooks, and internal databases.
                  </p>
                </div>

                <div className="mt-6">
                  <Link
                    to="/services/ai-integration"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <span>Inspect custom API &amp; ERP integration scope</span>
                    <ArrowRightIcon size={15} />
                  </Link>
                </div>
              </article>
            </div>
          </RevealSection>
        </div>
      </section>

      {/* 7. Interactive Deterministic Evaluator */}
      <section id="reconciliation-sandbox" className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RevealSection>
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#0B0F14]">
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
          </RevealSection>
        </div>
      </section>

      {/* 8. How it works — Animated Five-Stage Workflow */}
      <section className="bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RevealSection>
            <AnimatedHowItWorks />
          </RevealSection>
        </div>
      </section>

      {/* 9. Core Capabilities Directory */}
      <section className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RevealSection>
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
                  className="flex flex-col justify-between rounded-2xl border border-[#26313B] bg-[#0B0F14] p-6 transition-transform duration-300 hover:-translate-y-0.5 motion-reduce:transform-none"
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
          </RevealSection>
        </div>
      </section>

      {/* 10. BILL-Style Peeking Sector Architecture Carousel */}
      <SectorShowcaseCarousel
        title={copy.sections.industriesTitle}
        allIndustriesLabel={copy.sections.allIndustries}
      />

      {/* 11. BILL-Style Capability Marquee & Asymmetric Architectural Guarantees */}
      <TrustArchitectureSection />

      {/* 12. BILL-Style 60/40 Image + Closing Consultation CTA */}
      <section className="bg-[#0B0F14] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <RevealSection>
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-6">
                <div className="ratvic-media-surface relative overflow-hidden rounded-2xl border border-[#26313B] shadow-md">
                  <img
                    src="/assets/images/service-governance-photo.webp"
                    srcSet="/assets/images/service-governance-photo-400.webp 400w, /assets/images/service-governance-photo.webp 800w"
                    sizes="(max-width: 1023px) 92vw, 48vw"
                    alt="Precision mechanical governance assembly representing deterministic RATVIC verification controls"
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/10] h-auto w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full border border-white/25 bg-[#0B0F14]/80 px-3 py-1 font-mono text-[11px] font-medium text-white backdrop-blur-md">
                      SHA-256 Digest · PostgreSQL RLS
                    </span>
                    <span className="rounded-full border border-white/25 bg-[#0B0F14]/80 px-3 py-1 font-mono text-[11px] font-medium text-[#8AB4F8] backdrop-blur-md">
                      Human Approval Enforced
                    </span>
                  </div>
                </div>
              </div>

              <div className="min-w-0 lg:col-span-6">
                <h2 className="text-3xl font-semibold leading-tight text-[#E8EDF2] sm:text-4xl">
                  {copy.sections.closingTitle}
                </h2>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#94A3B8]">
                  {copy.sections.closingSubtitle}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to="/book-consultation"
                    onClick={() =>
                      trackPublicEvent("book_consultation_click", {
                        cta_location: "final_cta",
                        target: "/book-consultation",
                      })
                    }
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#007A74] px-7 py-3 text-sm font-semibold text-white transition-all hover:bg-[#006863] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <span>{copy.sections.closingPrimaryCta}</span>
                    <ArrowRightIcon size={16} />
                  </Link>
                  <Link
                    to="/contact"
                    className="inline-flex min-h-[48px] items-center rounded-full border border-[#26313B] bg-[#141A20] px-7 py-3 text-sm font-medium text-[#E8EDF2] transition-all hover:bg-[#1B232B] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    {copy.sections.closingSecondaryCta}
                  </Link>
                </div>
              </div>
            </div>
          </RevealSection>
        </div>
      </section>
    </PublicLayout>
  );
}
