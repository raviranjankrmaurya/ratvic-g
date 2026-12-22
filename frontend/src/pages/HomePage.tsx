// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { Accordion } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { AntigravityFieldCanvas } from "../components/interactive/AntigravityFieldCanvas";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { trackPublicEvent } from "../lib/analytics";
import { ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const HERO_PIPELINE_SUMMARY = [
  { stage: "Extraction", detail: "Schema-bounded JSON from vendor PDFs" },
  { stage: "Verification", detail: "Fixed-point decimal rules in Rust" },
  { stage: "Approval Gate", detail: "Controller sign-off with SHA-256 digest" },
];

const OPERATIONAL_PROBLEMS = [
  {
    problem: "Invoice reconciliation errors",
    impact: "Silent floating-point rounding drift and unflagged line-total mismatches slip past manual spreadsheet review.",
    resolution: "Fixed-point rust_decimal arithmetic evaluates every SKU quantity, unit price, and tax total deterministically.",
  },
  {
    problem: "Manual document verification",
    impact: "Operations analysts re-key multi-page vendor invoices, packing lists, and goods receipts into ERP screens.",
    resolution: "Layout-aware parsing normalizes commercial documents into canonical JSON validated by header-to-line checksums.",
  },
  {
    problem: "Procurement discrepancies",
    impact: "Unapproved freight surcharges, missing PO references, and duplicate billing surface after supplier settlement.",
    resolution: "Two-way and three-way matching flags MISSING_PO_LINE and price breaches automatically prior to posting.",
  },
  {
    problem: "Financial approval bottlenecks",
    impact: "Controllers review clean invoices alongside complex exceptions without normalized line variance context.",
    resolution: "Exact matches yield traceable candidates while policy breaches isolate cleanly in HOLD_FOR_HUMAN_APPROVAL queues.",
  },
  {
    problem: "Fragmented enterprise workflows",
    impact: "Critical procurement, compliance, and dispatch approvals scatter across email threads and static spreadsheets.",
    resolution: "Transactional PostgreSQL state machines coordinate ERP, warehouse receipts, and review steps with idempotency.",
  },
  {
    problem: "Lack of operational auditability",
    impact: "Teams cannot reconstruct which rule fired, which data entered a check, or who approved a threshold override.",
    resolution: "Every decision persists normalized inputs, rule parameters, actor identity, and a SHA-256 digest in PostgreSQL.",
  },
];

interface ReconciliationStageItem {
  id: string;
  label: string;
  runtime: string;
  summary: string;
  sampleFields: Array<{ key: string; value: string; highlight?: "positive" | "warning" | "neutral" }>;
}

const RECONCILIATION_WORKFLOW_STAGES: ReconciliationStageItem[] = [
  {
    id: "ingest",
    label: "1. Invoice & PO Ingestion",
    runtime: "Spring Boot REST + Org Tenant Scope",
    summary:
      "Ingests supplier invoice PDFs alongside purchase order and goods receipt baselines under organization-scoped PostgreSQL storage.",
    sampleFields: [
      { key: "Sample Invoice", value: "INV-99813" },
      { key: "Sample PO", value: "PO-2026-1042" },
      { key: "Vendor", value: "Apex Industrial Components" },
      { key: "Scope", value: "org_id bound via PostgreSQL RLS" },
    ],
  },
  {
    id: "extract",
    label: "2. Structured Document Extraction",
    runtime: "PDFBox + Schema-Bounded Contract",
    summary:
      "Converts unstructured tables into typed SKU lines, unit prices, quantities, and HSN/GST tax fields checked for internal arithmetic parity.",
    sampleFields: [
      { key: "SKU Line 01", value: "CABLE-SHLD · qty 300 @ 112.00 INR" },
      { key: "SKU Line 02", value: "SENSOR-TX9 · qty 50 @ 1,945.00 INR" },
      { key: "Extracted Invoice Tax", value: "23,553.00 INR" },
      { key: "Schema Validation", value: "Canonical JSON verified" },
    ],
  },
  {
    id: "match",
    label: "3. Deterministic Financial Matching",
    runtime: "Rust Axum + rust_decimal",
    summary:
      "Compares normalized invoice lines against purchase order baselines and receipts using exact fixed-point decimal math with zero LLM calculation.",
    sampleFields: [
      { key: "PO Grand Total", value: "148,798.00 INR" },
      { key: "Invoice Grand Total", value: "154,403.00 INR" },
      { key: "Net Variance", value: "+5,605.00 INR", highlight: "warning" },
      { key: "Price Tolerance", value: "0.50% configured threshold" },
    ],
  },
  {
    id: "exception",
    label: "4. Exception & Variance Detection",
    runtime: "Policy & Tax Rule Evaluator",
    summary:
      "Evaluates unit price deltas, quantity over-billing, missing PO references, and tax variances against tenant policy thresholds.",
    sampleFields: [
      { key: "CABLE-SHLD", value: "MATCHED (0.00 variance)", highlight: "positive" },
      { key: "SENSOR-TX9", value: "PRICE_VARIANCE_EXCEEDED (+5.14%)", highlight: "warning" },
      { key: "Tax Validation", value: "Tax delta +855.00 INR exceeds 1.00 INR", highlight: "warning" },
      { key: "Decision", value: "HOLD_FOR_HUMAN_APPROVAL", highlight: "warning" },
    ],
  },
  {
    id: "approve",
    label: "5. Human Approval Queue",
    runtime: "Role-Based Controller Gate",
    summary:
      "Blocks autonomous ERP posting whenever exceptions occur, routing exact line variances and source documents to authorized finance approvers.",
    sampleFields: [
      { key: "Approval Status", value: "HOLD_FOR_HUMAN_APPROVAL", highlight: "warning" },
      { key: "Required Role", value: "Authenticated Org Owner / Approver" },
      { key: "Action Options", value: "Approve with Reason · Reject Variance" },
      { key: "Autonomous Payment", value: "Blocked by policy gate" },
    ],
  },
  {
    id: "audit",
    label: "6. Audit Trail Generation",
    runtime: "Chained SHA-256 Digest Ledger",
    summary:
      "Commits canonical line comparisons, verdict code, engine version, timestamp, and operator identity alongside an immutable SHA-256 digest.",
    sampleFields: [
      { key: "Status", value: "Verdict Persisted to PostgreSQL" },
      { key: "Engine Runtime", value: "Rust Engine v1.0.0" },
      { key: "Sample Digest", value: "sha256: illustrative-run-evaluator-below" },
      { key: "Integrity Record", value: "Immutable audit entry" },
    ],
  },
];

interface AppliedSolutionRow {
  title: string;
  problem: string;
  approach: string;
  capability: string;
  ctaLabel: string;
  to: string;
}

const CORE_SOLUTIONS: AppliedSolutionRow[] = [
  {
    title: "Invoice and PO Reconciliation",
    problem: "Multi-line supplier bills fail silent rounding, tax, and price-variance checks before AP settlement.",
    approach: "Separates document normalization from exact fixed-point matching inside our Rust Axum verification engine.",
    capability: "2-way and 3-way SKU matching, tax tolerance gates, and SHA-256 verdicts",
    ctaLabel: "Inspect Reconciliation Architecture",
    to: "/solutions/invoice-po-reconciliation",
  },
  {
    title: "Document Intelligence",
    problem: "Scanned PDFs, packing lists, and quality certificates break brittle template parsers across vendors.",
    approach: "Combines schema-bounded AI extraction with arithmetic checksum cross-checks and quarantine queues.",
    capability: "Canonical JSON contracts with line-sum and subtotal invariants",
    ctaLabel: "Explore Document Intelligence",
    to: "/services/document-intelligence",
  },
  {
    title: "Approval Workflows",
    problem: "Exception approvals sit in unindexed email threads without segregation of duties or decision history.",
    approach: "Routes threshold breaches through role-scoped review queues requiring explicit operator sign-off.",
    capability: "HOLD_FOR_HUMAN_APPROVAL queues backed by PostgreSQL audit logs",
    ctaLabel: "View Approval Controls",
    to: "/solutions/approval-workflows",
  },
  {
    title: "Enterprise Workflow Automation",
    problem: "Fragile spreadsheets and manual webhooks drop state between ERP, warehouse, and finance teams.",
    approach: "Executes durable PostgreSQL state machines with idempotency keys, retries, and dead-letter recovery.",
    capability: "Transactional outbox coordination via Java 21 Spring Boot",
    ctaLabel: "Review Workflow Automation",
    to: "/solutions/enterprise-workflow-automation",
  },
  {
    title: "AI Agent Development",
    problem: "Unconstrained model tool-calling risks unauthorized ERP edits and unpredictable downstream behavior.",
    approach: "Bounds agents inside explicit state machines with typed schemas, spend limits, and policy validation.",
    capability: "Action transcripts and mandatory human gates on state mutations",
    ctaLabel: "Explore Agent Systems",
    to: "/services/ai-agent-development",
  },
  {
    title: "AI Governance and Operations",
    problem: "Operations teams need tenant isolation, predictable fail-closed defaults, and verifiable review records.",
    approach: "Enforces PostgreSQL Row-Level Security, HttpOnly rotating sessions, and policy rule telemetry.",
    capability: "Organization-isolated execution logs and regression policy gates",
    ctaLabel: "Inspect Governance Controls",
    to: "/services/ai-governance-operations",
  },
];

const DELIVERY_PHASES = [
  {
    id: "discover",
    name: "Discover",
    title: "Map operational bottlenecks and document flows",
    description:
      "Engineers review current vendor invoice volumes, ERP object schemas, approval authority matrices, and exception failure modes.",
    checkpoint: "Identify where manual re-keying or spreadsheet tolerances expose financial risk.",
    output: "System Boundary & Workflow Inventory",
  },
  {
    id: "design",
    name: "Design",
    title: "Define canonical schemas and deterministic rules",
    description:
      "Establish strict JSON extraction contracts alongside explicit decimal tolerance rules, quarantine conditions, and human escalation routes.",
    checkpoint: "Separate probabilistic parsing cleanly from deterministic arithmetic evaluation.",
    output: "Schema Contract & Policy Matrix",
  },
  {
    id: "pilot",
    name: "Pilot",
    title: "Verify live fixtures against sample ERP packets",
    description:
      "Run historical or synthetic PO, GRN, and invoice packets through the verification engine to inspect flagged exceptions side-by-side.",
    checkpoint: "Controllers review real variance explanations and audit digests before production wiring.",
    output: "Verified Pilot Evaluation Report",
  },
  {
    id: "integrate",
    name: "Integrate",
    title: "Connect ERP adapters, auth, and review queues",
    description:
      "Deploy resilient SAP, NetSuite, or REST adapters backed by transactional state machines, idempotency keys, and tenant isolation.",
    checkpoint: "Unverified records remain quarantined; exceptions hold cleanly for operator approval.",
    output: "Production Integration & Approval Portal",
  },
  {
    id: "govern",
    name: "Govern",
    title: "Operate with audit trails and policy visibility",
    description:
      "Monitor extraction quarantine rates, exception queue SLAs, engine health, and SHA-256 verification records across billing cycles.",
    checkpoint: "Every policy override and release maintains role attribution and replayable state.",
    output: "Continuous Operational Audit Ledger",
  },
];

const INDUSTRY_SOLUTIONS = [
  {
    slug: "manufacturing",
    title: "Manufacturing",
    summary: "Three-way procurement matching across plant purchase orders, goods receipts, and supplier mill certificates.",
    image: "/assets/images/industry-manufacturing-photo.webp",
    image400: "/assets/images/industry-manufacturing-photo-400.webp",
    alt: "5-axis CNC heavy precision manufacturing plant floor at twilight",
  },
  {
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    summary: "Pre-customs commercial invoice parity, packing list net-weight verification, and HS code consistency gates.",
    image: "/assets/images/industry-supply-chain-photo.webp",
    image400: "/assets/images/industry-supply-chain-photo-400.webp",
    alt: "Twilight maritime container port terminal representing export and supply chain operations",
  },
  {
    slug: "financial-operations",
    title: "Financial Operations",
    summary: "Accounts payable tolerance enforcement, tax variance detection, and dual-control approval ledgers.",
    image: "/assets/images/industry-financial-operations-photo.webp",
    image400: "/assets/images/industry-financial-operations-photo-400.webp",
    alt: "Dark architectural financial tower exterior at dusk",
  },
  {
    slug: "logistics",
    title: "Logistics",
    summary: "Carrier freight invoice auditing against contracted lane rate tables, duplicate waybills, and surcharge rules.",
    image: "/assets/images/industry-logistics-photo.webp",
    image400: "/assets/images/industry-logistics-photo-400.webp",
    alt: "Modern concrete freight logistics loading bay at night with subtle light trails",
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    summary: "Vendor SOW rate-card verification, milestone deliverable sign-offs, and engagement governance trails.",
    image: "/assets/images/industry-professional-services-photo.webp",
    image400: "/assets/images/industry-professional-services-photo-400.webp",
    alt: "Minimalist dark concrete and glass advisory boardroom",
  },
];

const ENGINEERING_CAPABILITIES = [
  {
    component: "Java 21 & Spring Boot",
    role: "Transactional Core",
    detail: "Orchestrates document ingestion, RBAC authorization, transactional workflows, and Spring Security API boundaries.",
  },
  {
    component: "Rust & Axum",
    role: "Deterministic Verification",
    detail: "Executes fixed-point rust_decimal line arithmetic, batch policy evaluations, and SHA-256 digest generation.",
  },
  {
    component: "PostgreSQL & RLS",
    role: "Tenant Isolation",
    detail: "Enforces organization-scoped data isolation via app.current_org_id Row-Level Security policies and durable audit logs.",
  },
  {
    component: "React & TypeScript",
    role: "Operational Control UI",
    detail: "Delivers accessible approval queues, reconciliation inspection views, and strict TypeScript schema validation.",
  },
  {
    component: "ERP & API Adapters",
    role: "External Integration",
    detail: "Custom-engineered REST, SAP S/4HANA, NetSuite, and accounting system connectors with circuit breakers and retries.",
  },
  {
    component: "Human-in-the-Loop Controls",
    role: "Operational Safeguards",
    detail: "Combines HttpOnly rotating cookie sessions with mandatory human sign-off on variance holds before posting.",
  },
];

const TRUST_EVIDENCE_ITEMS = [
  {
    classification: "Product Demonstration",
    title: "Three-Way PO & Invoice Reconciliation Sandbox",
    summary:
      "Runnable browser and Rust-engine demonstration evaluating exact matches, unit-price breaches, tax deltas, and unapproved surcharges.",
    to: "/case-studies/deterministic-three-way-invoice-reconciliation",
    cta: "Inspect Product Demonstration",
  },
  {
    classification: "Reference Architecture",
    title: "Separating AI Extraction from Deterministic Financial Math",
    summary:
      "Engineering blueprint detailing how typed extraction contracts prevent probabilistic models from making monetary decisions.",
    to: "/insights/why-ai-workflows-need-deterministic-verification",
    cta: "Read Reference Architecture",
  },
  {
    classification: "Concept Blueprint",
    title: "Pre-Customs Export Document Parity & Compliance Gate",
    summary:
      "Proposed cross-document validation pipeline comparing commercial invoices, packing lists, weights, and HS codes prior to EDI handoff.",
    to: "/case-studies/export-shipment-packet-verification",
    cta: "View Concept Blueprint",
  },
  {
    classification: "Technical Documentation",
    title: "Rotating HttpOnly Refresh Families Without LocalStorage",
    summary:
      "Architectural documentation of session cookie hardening, token-family reuse detection, and tenant RLS binding in production code.",
    to: "/insights/rotating-refresh-tokens-and-httponly-sessions",
    cta: "Review Security Notes",
  },
];

const ENGAGEMENT_STEPS = [
  { step: "1", title: "Technical discovery", detail: "Review existing ERP landscape, document formats, and operational goals." },
  { step: "2", title: "Workflow assessment", detail: "Inspect manual reconciliation bottlenecks, tax rules, and exception frequency." },
  { step: "3", title: "Solution architecture", detail: "Specify JSON schemas, Rust verification rules, and approval boundaries." },
  { step: "4", title: "Pilot scope", detail: "Validate real sample packets against the workflow with controller review." },
  { step: "5", title: "Integration and deployment", detail: "Connect internal APIs, configure tenant isolation, and enable approval queues." },
  { step: "6", title: "Ongoing governance and operations", detail: "Monitor verification health, review audit logs, and evolve rule sets safely." },
];

const HOMEPAGE_FAQ = [
  {
    id: "faq-separation",
    title: "How is AI extraction separated from financial verification?",
    content:
      "AI parsers only extract unstructured text from vendor PDFs, packing lists, and receipts into strict typed JSON schemas. Every unit-price multiplication, tax tolerance check, and variance verdict runs deterministically in fixed-point decimal Rust code (rust_decimal), never inside a language model.",
  },
  {
    id: "faq-approval",
    title: "How does human approval work in automated workflows?",
    content:
      "When any line item misses a PO reference, exceeds configured price or quantity tolerances, or breaks a tax threshold, the engine sets HOLD_FOR_HUMAN_APPROVAL. Exceptions route exclusively to role-authorized controllers who inspect line comparisons before approving or rejecting release.",
  },
  {
    id: "faq-isolation",
    title: "How is customer data isolated across organizations?",
    content:
      "Authenticated requests resolve the user's verified organization membership server-side and bind app.current_org_id on PostgreSQL transactions governed by Row-Level Security policies, preventing cross-tenant access at the database query layer.",
  },
  {
    id: "faq-erp",
    title: "Which ERP systems can RATVIC integrate with?",
    content:
      "RATVIC builds custom integration adapters per engagement for SAP S/4HANA, Oracle NetSuite, Zoho Books, TallyPrime, and custom internal REST or PostgreSQL ledgers, decoupled through versioned schema contracts.",
  },
  {
    id: "faq-deployment",
    title: "How are workflows and services deployed?",
    content:
      "The core stack runs containerized Java 21 Spring Boot services, standalone Rust Axum verification microservices, and isolated PostgreSQL and Redis infrastructure tailored to each organization's integration topology.",
  },
  {
    id: "faq-audit",
    title: "How do execution audit trails work?",
    content:
      "Every verification evaluation records normalized inputs, tolerance thresholds, engine runtime version, decision code, actor identity, timestamp, and a canonical SHA-256 digest persisted in PostgreSQL for audit inspection.",
  },
  {
    id: "faq-pilot",
    title: "How does a technical pilot start?",
    content:
      "An initial engagement begins with a technical discovery session around your current documents and approval policies, followed by a bounded pilot testing real sample PO and invoice packets before full ERP integration.",
  },
];

export default function HomePage() {
  useSeo({
    title: "RATVIC — Verifiable AI & Deterministic Enterprise Workflows",
    description:
      "AI agents and deterministic workflow systems for procurement, finance, manufacturing and supply chains.",
    path: "/",
    image: "/assets/images/hero-operations-facility.webp",
    imageAlt: "RATVIC governed AI operations control plane and robotics facility",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        name: "RATVIC — Verifiable AI & Deterministic Enterprise Workflows",
        description:
          "AI agents and deterministic workflow systems for procurement, finance, manufacturing and supply chains.",
        url: `${SITE_URL}/`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "FAQPage",
        mainEntity: HOMEPAGE_FAQ.map((faq) => ({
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

  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(RECONCILIATION_WORKFLOW_STAGES[2].id);
  const activeWorkflowStage =
    RECONCILIATION_WORKFLOW_STAGES.find((item) => item.id === activeWorkflowId) ||
    RECONCILIATION_WORKFLOW_STAGES[0];

  const [activePhaseId, setActivePhaseId] = useState<string>(DELIVERY_PHASES[0].id);
  const activeDeliveryPhase =
    DELIVERY_PHASES.find((phase) => phase.id === activePhaseId) || DELIVERY_PHASES[0];

  const heroShowcaseRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });

  const { scrollYProgress: showcaseProgress } = useScroll({
    target: heroShowcaseRef,
    offset: ["start end", "end start"],
  });
  const showcaseScale = useTransform(showcaseProgress, [0, 0.45], [0.97, 1]);
  const showcaseY = useTransform(showcaseProgress, [0, 1], [12, -16]);

  return (
    <PublicLayout>
      {/* Top Scroll Reading Progress */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress }}
        className="fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-[#007A74]"
      />

      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-[#0B0F14] pb-16 pt-14 sm:pb-24 sm:pt-20">
        <AntigravityFieldCanvas />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={{ y: 12 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="mx-auto max-w-3xl text-center"
          >
            <h1 className="text-[2.15rem] font-semibold leading-[1.12] text-[#E8EDF2] sm:text-[3.25rem] lg:text-[4rem]">
              Make enterprise operations verifiable
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              AI agents and deterministic workflow systems for procurement, finance, manufacturing and
              supply chains.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/book-consultation"
                onClick={() =>
                  trackPublicEvent("book_consultation_click", {
                    cta_location: "hero",
                    target: "/book-consultation",
                  })
                }
                className="group inline-flex min-h-[48px] items-center gap-2 rounded bg-[#007A74] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                Book a Technical Demo
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/solutions"
                onClick={() =>
                  trackPublicEvent("solution_cta_click", {
                    cta_location: "hero_secondary",
                    target: "/solutions",
                  })
                }
                className="inline-flex min-h-[48px] items-center gap-2 rounded border border-[#26313B] bg-[#141A20] px-6 py-3 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                Explore Solutions
              </Link>
            </div>
          </motion.div>

          {/* Above-the-Fold Operational Product Showcase */}
          <div ref={heroShowcaseRef} className="mx-auto mt-12 max-w-5xl sm:mt-16">
            <motion.div
              style={{ scale: showcaseScale, y: showcaseY }}
              className="overflow-hidden rounded-md border border-[#26313B] bg-[#141A20] will-change-transform"
            >
              <img
                src="/assets/images/hero-operations-facility.webp"
                srcSet="/assets/images/hero-operations-facility-400.webp 400w, /assets/images/hero-operations-facility-800.webp 800w, /assets/images/hero-operations-facility.webp 1440w"
                sizes="(max-width: 1024px) 94vw, 1024px"
                alt="Automated industrial robotics and operations corridor representing deterministic RATVIC verification infrastructure"
                width={1440}
                height={810}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className="aspect-[16/9] h-auto max-h-[480px] w-full object-cover"
              />
              <div className="grid gap-4 bg-[#141A20] p-4 sm:grid-cols-3 sm:p-5">
                {HERO_PIPELINE_SUMMARY.map((item, idx) => (
                  <div key={item.stage} className="min-w-0">
                    <p className="font-mono text-xs font-medium text-[#007A74]">
                      0{idx + 1} · {item.stage}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{item.detail}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. Business Problems and Operational Safeguards */}
      <section className="bg-[#141A20] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                Operational failure points solved by deterministic engineering
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                Financial and supply-chain operations fail in the handoffs between unstructured vendor
                documents and strict ERP ledgers. RATVIC replaces ad-hoc scripts with typed rules
                and accountable human sign-off.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/services/artificial-intelligence"
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Artificial Intelligence Practice <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/services/ai-integration"
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#94A3B8] hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  AI &amp; ERP Integration <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              {OPERATIONAL_PROBLEMS.map((item) => (
                <div
                  key={item.problem}
                  className="flex flex-col justify-between rounded-md bg-[#0B0F14] p-5"
                >
                  <div>
                    <h3 className="text-base font-semibold text-[#E8EDF2]">{item.problem}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{item.impact}</p>
                  </div>
                  <p className="mt-4 font-mono text-xs leading-relaxed text-[#007A74]">
                    {item.resolution}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive Product Showcase + Live Rust Evaluator */}
      <section className="bg-[#0B0F14] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-4xl">
              Interactive reconciliation workflow
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
              Inspect each execution stage from raw vendor PDF ingestion through deterministic Rust
              arithmetic, policy exception detection, human approval, and SHA-256 audit logging.
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-12">
            {/* 6-Stage Selector */}
            <div
              className="space-y-2 lg:col-span-5"
              role="tablist"
              aria-label="Reconciliation Workflow Stages"
            >
              {RECONCILIATION_WORKFLOW_STAGES.map((stage) => {
                const active = stage.id === activeWorkflowId;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveWorkflowId(stage.id)}
                    className={`relative flex w-full items-center justify-between rounded-md px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                      active ? "bg-[#1B232B]" : "bg-[#141A20] hover:bg-[#1B232B]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="workflow-stage-indicator"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        aria-hidden="true"
                        className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-full bg-[#007A74]"
                      />
                    )}
                    <span
                      className={`pl-2 text-sm font-semibold ${
                        active ? "text-[#007A74]" : "text-[#E8EDF2]"
                      }`}
                    >
                      {stage.label}
                    </span>
                    <span className="font-mono text-xs text-[#94A3B8]">{stage.id}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Telemetry Inspection Panel */}
            <div className="min-w-0 lg:col-span-7">
              <motion.div
                key={activeWorkflowStage.id}
                initial={{ opacity: 0.7, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                className="flex h-full flex-col justify-between rounded-md border border-[#26313B] bg-[#141A20] p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#007A74]">
                      {activeWorkflowStage.runtime}
                    </span>
                    <span className="font-mono text-xs text-[#94A3B8]">
                      Illustrative sample record · Not live customer data
                    </span>
                  </div>

                  <h3 className="mt-3 text-xl font-semibold text-[#E8EDF2]">
                    {activeWorkflowStage.label}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                    {activeWorkflowStage.summary}
                  </p>

                  <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                    {activeWorkflowStage.sampleFields.map((field) => (
                      <div key={field.key} className="rounded bg-[#0B0F14] p-3.5">
                        <dt className="font-mono text-xs text-[#94A3B8]">{field.key}</dt>
                        <dd
                          className={`mt-1 break-words font-mono text-xs font-medium ${
                            field.highlight === "positive"
                              ? "text-[#22C55E]"
                              : field.highlight === "warning"
                                ? "text-[#F59E0B]"
                                : "text-[#E8EDF2]"
                          }`}
                        >
                          {field.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-4">
                  <Link
                    to="/solutions/invoice-po-reconciliation"
                    onClick={() =>
                      trackPublicEvent("solution_cta_click", {
                        cta_location: "workflow_showcase",
                        target: "/solutions/invoice-po-reconciliation",
                      })
                    }
                    className="group inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    Inspect Invoice &amp; PO Reconciliation Solution
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>

          <div className="mt-10">
            <ReconciliationPreview />
          </div>
        </div>
      </section>

      {/* 4. Core Solutions — Structured Business-to-Capability Directory */}
      <section className="bg-[#141A20] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-4xl">
                Production systems designed around operational controls
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                Every deployment connects unstructured business inputs to deterministic verification,
                role-scoped human review, and auditable persistence.
              </p>
            </div>
            <Link
              to="/solutions"
              className="group inline-flex min-h-[44px] shrink-0 items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              All Applied Solutions
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Highlighted Flagship Solution Frame + Structured Solution Catalogue */}
          <div className="mt-12 grid gap-8 lg:grid-cols-12">
            <div className="overflow-hidden rounded-md bg-[#0B0F14] lg:col-span-5">
              <img
                src="/assets/images/solution-reconciliation-photo.webp"
                srcSet="/assets/images/solution-reconciliation-photo-400.webp 400w, /assets/images/solution-reconciliation-photo-800.webp 800w, /assets/images/solution-reconciliation-photo.webp 1200w"
                sizes="(max-width: 1023px) 92vw, 40vw"
                alt="Indexed financial purchase order and supplier invoice reconciliation desk"
                width={1200}
                height={675}
                loading="lazy"
                decoding="async"
                className="aspect-[16/10] h-auto w-full object-cover"
              />
              <div className="p-6">
                <p className="font-mono text-xs text-[#007A74]">Flagship Solution · Two-Way &amp; Three-Way</p>
                <h3 className="mt-2 text-xl font-semibold text-[#E8EDF2]">
                  {CORE_SOLUTIONS[0].title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  {CORE_SOLUTIONS[0].problem} {CORE_SOLUTIONS[0].approach}
                </p>
                <p className="mt-4 font-mono text-xs text-[#E8EDF2]">
                  {CORE_SOLUTIONS[0].capability}
                </p>
                <Link
                  to={CORE_SOLUTIONS[0].to}
                  onClick={() =>
                    trackPublicEvent("solution_cta_click", {
                      cta_location: "solutions_featured",
                      target: CORE_SOLUTIONS[0].to,
                    })
                  }
                  className="mt-6 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  {CORE_SOLUTIONS[0].ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {CORE_SOLUTIONS.slice(1).map((solution, idx) => (
                <div
                  key={solution.title}
                  className={`flex flex-col justify-between rounded-md bg-[#0B0F14] p-5 ${
                    idx === 4 ? "sm:col-span-2" : ""
                  }`}
                >
                  <div>
                    <h3 className="text-lg font-semibold text-[#E8EDF2]">{solution.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                      <strong className="font-medium text-[#E8EDF2]">Problem:</strong> {solution.problem}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                      <strong className="font-medium text-[#E8EDF2]">Approach:</strong> {solution.approach}
                    </p>
                    <p className="mt-3 font-mono text-xs text-[#007A74]">{solution.capability}</p>
                  </div>
                  <Link
                    to={solution.to}
                    onClick={() =>
                      trackPublicEvent("solution_cta_click", {
                        cta_location: "solutions_grid",
                        target: solution.to,
                      })
                    }
                    className="group mt-5 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <span>{solution.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. How RATVIC Works — Discover -> Design -> Pilot -> Integrate -> Govern */}
      <section className="bg-[#0B0F14] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-4xl">
              How RATVIC delivers governed workflows
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
              Every production rollout follows an engineering sequence built around measurable
              verification rules and human accountability.
            </p>
          </div>

          <div
            className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-5"
            role="tablist"
            aria-label="RATVIC Delivery Phases"
          >
            {DELIVERY_PHASES.map((phase, idx) => {
              const active = phase.id === activePhaseId;
              return (
                <button
                  key={phase.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActivePhaseId(phase.id)}
                  className={`relative flex min-h-[56px] flex-col justify-center rounded-md px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                    active ? "bg-[#1B232B]" : "bg-[#141A20] hover:bg-[#1B232B]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="delivery-phase-indicator"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                      className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-[#007A74]"
                    />
                  )}
                  <span className="font-mono text-xs text-[#94A3B8]">0{idx + 1}</span>
                  <span
                    className={`mt-0.5 text-sm font-semibold ${
                      active ? "text-[#007A74]" : "text-[#E8EDF2]"
                    }`}
                  >
                    {phase.name}
                  </span>
                </button>
              );
            })}
          </div>

          <motion.div
            key={activeDeliveryPhase.id}
            initial={{ opacity: 0.75, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className="mt-4 grid gap-6 rounded-md border border-[#26313B] bg-[#141A20] p-6 lg:grid-cols-12"
          >
            <div className="lg:col-span-7">
              <h3 className="text-xl font-semibold text-[#E8EDF2]">{activeDeliveryPhase.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                {activeDeliveryPhase.description}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
              <div className="rounded bg-[#0B0F14] p-4">
                <p className="font-mono text-xs text-[#007A74]">Control Principle</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#E8EDF2]">
                  {activeDeliveryPhase.checkpoint}
                </p>
              </div>
              <div className="rounded bg-[#0B0F14] p-4">
                <p className="font-mono text-xs text-[#94A3B8]">Phase Artifact</p>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#E8EDF2]">
                  {activeDeliveryPhase.output}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 6. Industry Solutions */}
      <section className="bg-[#141A20] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-4xl">
                Engineered for physical supply chains and financial operations
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                Workflow architectures tailored to procurement tolerances, customs compliance, rate
                cards, and contract governance across core operational sectors.
              </p>
            </div>
            <Link
              to="/industries"
              className="group inline-flex min-h-[44px] shrink-0 items-center gap-2 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              All Industry Blueprints
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {INDUSTRY_SOLUTIONS.map((ind, idx) => (
              <motion.div
                key={ind.slug}
                initial={{ y: 12 }}
                whileInView={{ y: 0 }}
                whileHover={{ y: -3 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.36, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                className="min-w-0"
              >
                <Link
                  to={`/industries/${ind.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-md bg-[#0B0F14] transition-colors duration-200 hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#1B232B]">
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
                      <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">{ind.summary}</p>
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

      {/* 7. Engineering Architecture & Security + Trust Evidence */}
      <section className="bg-[#0B0F14] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                Architecture and security implemented in production code
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                Built for controllers and engineering teams requiring deterministic calculation,
                database-enforced tenant boundaries, and verifiable audit trails.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {ENGINEERING_CAPABILITIES.map((item) => (
                  <div key={item.component} className="rounded-md bg-[#141A20] p-4">
                    <p className="font-mono text-xs font-medium text-[#007A74]">{item.role}</p>
                    <h3 className="mt-1 text-sm font-semibold text-[#E8EDF2]">{item.component}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                  Demonstrations and technical proof
                </h2>
                <Link
                  to="/case-studies"
                  className="text-xs font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  Browse All Artifacts
                </Link>
              </div>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                Every example is labeled honestly as a runnable demonstration, reference architecture,
                conceptual blueprint, or technical documentation—never misrepresented as client
                metrics.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {TRUST_EVIDENCE_ITEMS.map((item) => (
                  <Link
                    key={item.title}
                    to={item.to}
                    className="group flex flex-col justify-between rounded-md bg-[#141A20] p-4 transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <div>
                      <span className="font-mono text-xs font-medium text-[#22C55E]">
                        {item.classification}
                      </span>
                      <h3 className="mt-1.5 text-sm font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{item.summary}</p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#007A74]">
                      <span>{item.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Initial Engagement Process & Verification FAQ */}
      <section className="bg-[#141A20] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                How an initial engagement works
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                Following an initial consultation request, a systems engineer reviews your document
                types, approval thresholds, and ERP endpoints to define a scoped technical pilot
                before any integration begins.
              </p>

              <ol className="mt-6 space-y-3">
                {ENGAGEMENT_STEPS.map((item) => (
                  <li key={item.step} className="flex items-start gap-3 rounded-md bg-[#0B0F14] p-3.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#141A20] font-mono text-xs font-semibold text-[#007A74]">
                      {item.step}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#E8EDF2]">{item.title}</h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="lg:col-span-7">
              <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                Architecture, security, and pilot FAQ
              </h2>
              <p className="mt-3 mb-6 text-sm leading-relaxed text-[#94A3B8]">
                Common engineering questions regarding financial precision, tenant isolation, human
                approval authority, and integration boundaries.
              </p>
              <Accordion items={HOMEPAGE_FAQ} />
            </div>
          </div>
        </div>
      </section>

      {/* 9. Final Conversion CTA */}
      <section className="bg-[#0B0F14] py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-4xl">
            Bring control to your most critical workflows
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#94A3B8]">
            Start with a technical conversation about the workflows, integrations and controls your
            business needs.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/book-consultation"
              onClick={() =>
                trackPublicEvent("book_consultation_click", {
                  cta_location: "final_cta",
                  target: "/book-consultation",
                })
              }
              className="group inline-flex min-h-[48px] items-center gap-2 rounded bg-[#007A74] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              Book a Technical Demo
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-[48px] items-center gap-2 rounded border border-[#26313B] bg-[#141A20] px-6 py-3 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              Contact RATVIC
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#22C55E]" /> Fixed-point Rust verification
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#22C55E]" /> Human exception approval gates
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#22C55E]" /> PostgreSQL tenant isolation
            </span>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
