// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring, useTransform } from "framer-motion";
import { Accordion } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { AntigravityFieldCanvas } from "../components/interactive/AntigravityFieldCanvas";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { trackPublicEvent } from "../lib/analytics";
import { ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface ServiceVisualCard {
  title: string;
  summary: string;
  to: string;
  image: string;
  image400: string;
  alt: string;
}

const VISUAL_SERVICES: ServiceVisualCard[] = [
  {
    title: "AI Agent Development",
    summary: "Task-bounded agents operating within typed tool schemas, spend caps, and human sign-off gates.",
    to: "/services/ai-agent-development",
    image: "/assets/images/service-agents-photo.webp",
    image400: "/assets/images/service-agents-photo-400.webp",
    alt: "Optical prism and converging beams representing deterministic AI agent orchestration",
  },
  {
    title: "Business Process Automation",
    summary: "Transactional state machines replacing fragile spreadsheets across finance and procurement.",
    to: "/services/business-process-automation",
    image: "/assets/images/service-bpa-photo.webp",
    image400: "/assets/images/service-bpa-photo-400.webp",
    alt: "Precision-machined stainless steel conveyor rollers representing industrial process automation",
  },
  {
    title: "AI Integration",
    summary: "Resilient adapters connecting model inference directly into SAP, NetSuite, and core ledgers.",
    to: "/services/ai-integration",
    image: "/assets/images/service-integration-photo.webp",
    image400: "/assets/images/service-integration-photo-400.webp",
    alt: "Minimalist dark enterprise server corridor and steel fiber conduits representing AI integration",
  },
  {
    title: "Document Intelligence",
    summary: "Layout-aware parsing and line-item verification for commercial invoices, POs, and manifests.",
    to: "/services/document-intelligence",
    image: "/assets/images/service-documents-photo.webp",
    image400: "/assets/images/service-documents-photo-400.webp",
    alt: "Precision caliper and laser verification line over dark technical grid for document intelligence",
  },
  {
    title: "Enterprise Software Engineering",
    summary: "High-reliability APIs and operational portals engineered in Java 21, Rust, and TypeScript.",
    to: "/services/software-engineering",
    image: "/assets/images/service-engineering-photo.webp",
    image400: "/assets/images/service-engineering-photo-400.webp",
    alt: "Dark architectural concrete and glass software engineering studio",
  },
  {
    title: "AI Governance & Operations",
    summary: "Policy enforcement, SHA-256 execution digests, tenant RLS, and continuous accuracy telemetry.",
    to: "/services/ai-governance-operations",
    image: "/assets/images/service-governance-photo.webp",
    image400: "/assets/images/service-governance-photo-400.webp",
    alt: "Milled matte titanium lock mechanism and inspection prism symbolizing AI governance",
  },
];

const RECONCILIATION_STAGES = [
  {
    id: "extract",
    title: "Document Extraction",
    detail: "Normalize vendor invoices and packing lists into typed JSON.",
    runtime: "Spring AI + PDFBox Parser",
    guarantee: "Every extracted total and line item requires explicit source evidence before leaving quarantine.",
  },
  {
    id: "match",
    title: "Deterministic Matching",
    detail: "Fixed-point decimal checks in Rust eliminate rounding drift.",
    runtime: "Rust Axum + rust_decimal",
    guarantee: "Evaluates 2-way (PO vs Invoice) and 3-way (PO vs GRN vs Invoice) arithmetic without floating-point error.",
  },
  {
    id: "exception",
    title: "Exception Detection",
    detail: "Surface SKU, unit-price, quantity, and tax deltas instantly.",
    runtime: "Configurable Policy Thresholds",
    guarantee: "Detects unapproved surcharges, missing PO references, and tax variances above configured organization limits.",
  },
  {
    id: "approval",
    title: "Human Approval",
    detail: "Variances route exclusively to authorized controllers.",
    runtime: "PostgreSQL RLS + RBAC Queue",
    guarantee: "No discrepancy or held invoice can release to ERP posting without an authenticated operator review.",
  },
  {
    id: "audit",
    title: "Audit Trail",
    detail: "Every verdict carries an immutable SHA-256 digest.",
    runtime: "Chained SHA-256 Digest Ledger",
    guarantee: "Records normalized line comparisons, runtime version, actor identity, and canonical digest in PostgreSQL.",
  },
];

const VISUAL_INDUSTRIES = [
  {
    slug: "manufacturing",
    title: "Manufacturing",
    summary: "Automated three-way procurement matching, supplier test certificates, and plant QA visibility.",
    image: "/assets/images/industry-manufacturing-photo.webp",
    image400: "/assets/images/industry-manufacturing-photo-400.webp",
    alt: "5-axis CNC heavy precision manufacturing plant floor at twilight",
  },
  {
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    summary: "Pre-customs commercial invoice parity and cross-document weight checks before port filing.",
    image: "/assets/images/industry-supply-chain-photo.webp",
    image400: "/assets/images/industry-supply-chain-photo-400.webp",
    alt: "Twilight maritime container port terminal representing export and supply chain operations",
  },
  {
    slug: "financial-operations",
    title: "Financial Operations",
    summary: "Accounts payable tolerance gates, GST checks, and dual-control release ledgers.",
    image: "/assets/images/industry-financial-operations-photo.webp",
    image400: "/assets/images/industry-financial-operations-photo-400.webp",
    alt: "Dark architectural financial tower exterior at dusk",
  },
  {
    slug: "logistics",
    title: "Logistics",
    summary: "Automated freight bill auditing against contracted lane rate tables and accessorial rules.",
    image: "/assets/images/industry-logistics-photo.webp",
    image400: "/assets/images/industry-logistics-photo-400.webp",
    alt: "Modern concrete freight logistics loading bay at night with subtle light trails",
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    summary: "Vendor SOW rate verification, milestone sign-offs, and audit-ready delivery governance.",
    image: "/assets/images/industry-professional-services-photo.webp",
    image400: "/assets/images/industry-professional-services-photo-400.webp",
    alt: "Minimalist dark concrete and glass advisory boardroom",
  },
];

const ARCHITECTURE_PILLARS = [
  "Fixed-point financial verification executed in Rust",
  "Organization-scoped PostgreSQL Row-Level Security",
  "Zero localStorage tokens — HttpOnly rotating cookies",
  "Mandatory human sign-off on tolerance exceptions",
];

const RUNTIME_STACK = [
  { name: "Java 21 / Spring Boot", role: "Transactional Core" },
  { name: "Rust / Axum", role: "Decimal Verification" },
  { name: "PostgreSQL + RLS", role: "Tenant Isolation" },
  { name: "React / TypeScript", role: "Operations Control UI" },
  { name: "ERP & API Adapters", role: "SAP · NetSuite · REST" },
  { name: "Resend API", role: "Verified Notifications" },
];

const GOVERNANCE_FAQ = [
  {
    id: "g1",
    title: "How does RATVIC prevent LLM hallucination in financial calculations?",
    content:
      "AI models only normalize unstructured invoice text into JSON. All line-item multiplication, tax checks, and tolerance decisions execute inside our Rust fixed-point decimal engine using rust_decimal.",
  },
  {
    id: "g2",
    title: "Are customer workspaces isolated in PostgreSQL?",
    content:
      "Yes. Every customer query resolves the authenticated user's organization membership and binds app.current_org_id on PostgreSQL transactions enforced by Row-Level Security policies.",
  },
  {
    id: "g3",
    title: "Can automated workflows release vendor payments autonomously?",
    content:
      "Never. Variance exceptions route to HOLD_FOR_HUMAN_APPROVAL, and even exact matches are recorded with SHA-256 audit digests requiring authorized human sign-off before ERP posting.",
  },
];

export default function HomePage() {
  useSeo({
    title: "RATVIC — Intelligence Engineered for Operations",
    description:
      "We design, integrate, and operate deterministic AI systems that connect enterprise workflows—verified at every step.",
    path: "/",
    image: "/assets/images/hero-operations-facility.webp",
    imageAlt: "RATVIC governed AI operations control plane and robotics facility",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        name: "RATVIC — Intelligence Engineered for Operations",
        description:
          "We design, integrate, and operate deterministic AI systems that connect enterprise workflows—verified at every step.",
        url: `${SITE_URL}/`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "FAQPage",
        mainEntity: GOVERNANCE_FAQ.map((faq) => ({
          "@type": "Question",
          name: faq.title,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.content,
          },
        })),
      },
    ],
  });

  const [activeStageId, setActiveStageId] = useState<string>(RECONCILIATION_STAGES[1].id);
  const activeStage = RECONCILIATION_STAGES.find((s) => s.id === activeStageId) || RECONCILIATION_STAGES[0];

  const heroShowcaseRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });

  const { scrollYProgress: showcaseProgress } = useScroll({
    target: heroShowcaseRef,
    offset: ["start end", "end start"],
  });
  const showcaseScale = useTransform(showcaseProgress, [0, 0.45], [0.95, 1]);
  const showcaseY = useTransform(showcaseProgress, [0, 1], [16, -20]);

  return (
    <MotionConfig reducedMotion="user">
      <PublicLayout>
        {/* Scroll Progress Hairline */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothProgress }}
          className="fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-[#007A74]"
        />

        {/* 1. Google-Product / Antigravity Theme-Native Interactive Hero */}
        <section className="relative overflow-hidden bg-[#0B0F14] pb-16 pt-14 sm:pb-24 sm:pt-24">
          <AntigravityFieldCanvas />

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
            <motion.div
              initial={{ y: 14 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
              className="mx-auto max-w-3xl text-center"
            >
              <h1 className="text-[2.25rem] font-semibold leading-[1.08] text-[#E8EDF2] sm:text-[3.35rem] lg:text-[4.25rem]">
                Intelligence engineered for operations
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[#94A3B8] sm:text-xl">
                AI systems that make complex operations more reliable, connected, and verifiable.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                <Link
                  to="/solutions"
                  className="group inline-flex min-h-[48px] items-center gap-2.5 rounded bg-[#007A74] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Explore Platform
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/book-consultation"
                  onClick={() => trackPublicEvent("book_consultation_click", { cta_location: "hero" })}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded bg-[#141A20] px-6 py-3 text-sm font-medium text-[#E8EDF2] shadow-sm transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Book a Demo
                </Link>
              </div>
            </motion.div>

            {/* Scroll-choreographed Product Visual */}
            <div ref={heroShowcaseRef} className="mx-auto mt-14 max-w-5xl sm:mt-20">
              <motion.div
                style={{ scale: showcaseScale, y: showcaseY }}
                className="overflow-hidden rounded-md bg-[#141A20] shadow-lg will-change-transform"
              >
                <img
                  src="/assets/images/hero-operations-facility.webp"
                  srcSet="/assets/images/hero-operations-facility-400.webp 400w, /assets/images/hero-operations-facility-800.webp 800w, /assets/images/hero-operations-facility.webp 1440w"
                  sizes="(max-width: 1024px) 94vw, 1024px"
                  alt="Architectural industrial robotics and logistics operations gallery with slate steelwork and overhead skylights"
                  width={1440}
                  height={810}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  className="aspect-[16/9] h-auto max-h-[520px] w-full object-cover"
                />
              </motion.div>
            </div>
          </div>
        </section>

        {/* 2. Core Services — Staggered Motion Cards */}
        <section id="services-showcase" className="bg-[#0B0F14] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <motion.div
              initial={{ opacity: 0.01, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
              className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
            >
              <div className="max-w-2xl">
                <h2 className="text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
                  Six engineering practices built for production reliability
                </h2>
              </div>
              <Link
                to="/services"
                className="group inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline"
              >
                All Practices &amp; Architectures
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </motion.div>

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {VISUAL_SERVICES.map((svc, idx) => (
                <motion.div
                  key={svc.title}
                  initial={{ opacity: 0.01, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -4 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.42, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
                >
                  <Link
                    to={svc.to}
                    className="group flex h-full flex-col overflow-hidden rounded-md bg-[#141A20] transition-colors duration-200 hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#141A20]">
                      <img
                        src={svc.image}
                        srcSet={`${svc.image400} 400w, ${svc.image} 800w`}
                        sizes="(max-width: 767px) 92vw, (max-width: 1023px) 46vw, 31vw"
                        alt={svc.alt}
                        width={800}
                        height={450}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <h3 className="text-xl font-semibold text-[#E8EDF2] transition-colors group-hover:text-[#007A74]">
                          {svc.title}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">{svc.summary}</p>
                      </div>
                      <div className="mt-6 flex items-center justify-between pt-2 text-xs font-semibold text-[#007A74]">
                        <span>Inspect Practice</span>
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transform-none" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Featured Solution — Interactive Architecture Switcher + Live Rust Evaluator */}
        <section className="bg-[#141A20] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0.01, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.48, ease: EASE_OUT_EXPO }}
                className="min-w-0 lg:col-span-6"
              >
                <div className="overflow-hidden rounded-md bg-[#0B0F14]">
                  <img
                    src="/assets/images/solution-reconciliation-photo.webp"
                    srcSet="/assets/images/solution-reconciliation-photo-400.webp 400w, /assets/images/solution-reconciliation-photo-800.webp 800w, /assets/images/solution-reconciliation-photo.webp 1200w"
                    sizes="(max-width: 1023px) 92vw, 48vw"
                    alt="Dark marble financial reconciliation desk with indexed purchase order and invoice ledgers"
                    width={1200}
                    height={675}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/10] h-auto w-full object-cover"
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0.01, x: 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.48, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6"
              >
                <h2 className="text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
                  Invoice &amp; Purchase Order Reconciliation
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                  Probabilistic models normalize unstructured vendor documents into schemas. Every
                  line check, tax verification, and tolerance rule runs deterministically before human
                  approval.
                </p>

                {/* Interactive Stage Selector with Shared Layout Motion Indicator */}
                <div className="mt-8 space-y-2.5" role="tablist" aria-label="Reconciliation Execution Stages">
                  {RECONCILIATION_STAGES.map((stage) => {
                    const active = stage.id === activeStageId;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveStageId(stage.id)}
                        className="relative flex w-full flex-col justify-between gap-1 overflow-hidden rounded-md bg-[#0B0F14] px-4 py-3.5 text-left transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] sm:flex-row sm:items-center sm:gap-4"
                      >
                        {active && (
                          <motion.span
                            layoutId="active-stage-indicator"
                            transition={{ type: "spring", stiffness: 380, damping: 32 }}
                            className="absolute bottom-0 left-0 top-0 w-1 bg-[#007A74]"
                            aria-hidden="true"
                          />
                        )}
                        <span className={`pl-1.5 text-sm font-semibold ${active ? "text-[#007A74]" : "text-[#E8EDF2]"}`}>
                          {stage.title}
                        </span>
                        <span className="pl-1.5 text-xs text-[#94A3B8] sm:pl-0 sm:text-right">
                          {stage.detail}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStage.id}
                    initial={{ opacity: 0.01, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                    className="mt-4 rounded-md bg-[#0B0F14] p-4"
                  >
                    <p className="text-xs font-semibold text-[#007A74]">{activeStage.runtime}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#E8EDF2]">{activeStage.guarantee}</p>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <Link
                    to="/solutions/invoice-po-reconciliation"
                    className="group inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline"
                  >
                    Inspect Full Architecture
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0.01, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.08 }}
              transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
              className="mt-14"
            >
              <ReconciliationPreview />
            </motion.div>
          </div>
        </section>

        {/* 4. Industries — Staggered Photographic Grid */}
        <section className="bg-[#0B0F14] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <motion.div
              initial={{ opacity: 0.01, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
              className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
            >
              <div className="max-w-2xl">
                <h2 className="text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
                  Designed for physical supply chains and financial control
                </h2>
              </div>
              <Link
                to="/industries"
                className="group inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline"
              >
                All Industry Blueprints
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </motion.div>

            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {VISUAL_INDUSTRIES.map((ind, idx) => (
                <motion.div
                  key={ind.slug}
                  initial={{ opacity: 0.01, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -4 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.42, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
                >
                  <Link
                    to={`/industries/${ind.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-md bg-[#141A20] transition-colors duration-200 hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#141A20]">
                      <img
                        src={ind.image}
                        srcSet={`${ind.image400} 400w, ${ind.image} 800w`}
                        sizes="(max-width: 767px) 92vw, (max-width: 1023px) 46vw, 31vw"
                        alt={ind.alt}
                        width={800}
                        height={450}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <h3 className="text-xl font-semibold text-[#E8EDF2] transition-colors group-hover:text-[#007A74]">
                          {ind.title}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">
                          {ind.summary}
                        </p>
                      </div>
                      <div className="mt-6 flex items-center justify-between pt-2 text-xs font-semibold text-[#007A74]">
                        <span>Explore Sector Architecture</span>
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transform-none" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Technology, Architectural Trust & Verification FAQ */}
        <section className="bg-[#141A20] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0.01, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                className="lg:col-span-5"
              >
                <h2 className="text-3xl font-semibold text-[#E8EDF2]">
                  Disciplined systems engineering without shortcuts
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#94A3B8]">
                  Built for controllers and engineering leaders who require mathematical precision,
                  strict tenant isolation, and complete auditability.
                </p>

                <ul className="mt-6 space-y-2.5">
                  {ARCHITECTURE_PILLARS.map((pillar) => (
                    <li key={pillar} className="flex items-center gap-2.5 text-sm text-[#E8EDF2]">
                      <Check className="h-4 w-4 shrink-0 text-[#007A74]" />
                      <span>{pillar}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {RUNTIME_STACK.map((item) => (
                    <div key={item.name} className="rounded bg-[#0B0F14] p-3.5 transition-transform duration-200 hover:-translate-y-0.5">
                      <p className="text-xs font-semibold text-[#E8EDF2]">{item.name}</p>
                      <p className="mt-1 text-xs text-[#94A3B8]">{item.role}</p>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0.01, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT_EXPO }}
                className="lg:col-span-7"
              >
                <h3 className="mb-4 text-base font-semibold text-[#E8EDF2]">
                  Verification and security architecture
                </h3>
                <Accordion items={GOVERNANCE_FAQ} />

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <Link
                    to="/case-studies"
                    className="group flex items-center justify-between rounded-md bg-[#0B0F14] p-5 transition-colors hover:bg-[#1B232B]"
                  >
                    <span className="text-sm font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                      View Case Studies
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#007A74] transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                  <Link
                    to="/insights"
                    className="group flex items-center justify-between rounded-md bg-[#0B0F14] p-5 transition-colors hover:bg-[#1B232B]"
                  >
                    <span className="text-sm font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                      Read Engineering Insights
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#007A74] transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 6. Final Minimal CTA */}
        <section className="bg-[#0B0F14] py-20 sm:py-28">
          <motion.div
            initial={{ opacity: 0.01, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="mx-auto max-w-4xl px-4 text-center sm:px-6"
          >
            <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-4xl">
              Build intelligence your operations can verify
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#94A3B8]">
              Partner with RATVIC engineers to deploy task-bounded AI agents, ERP integrations, or
              deterministic financial workflows.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/book-consultation"
                onClick={() => trackPublicEvent("book_consultation_click", { cta_location: "final_cta" })}
                className="group inline-flex min-h-[48px] items-center gap-2 rounded bg-[#007A74] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                Book a Demo
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex min-h-[48px] items-center rounded bg-[#141A20] px-6 py-3 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                Start a Conversation
              </Link>
            </div>
          </motion.div>
        </section>
      </PublicLayout>
    </MotionConfig>
  );
}
