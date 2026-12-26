// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  CheckIcon,
  CpuIcon,
  DatabaseIcon,
  FileTextIcon,
  GitBranchIcon,
  LockKeyIcon,
  MagnifyingGlassIcon,
  PlugsConnectedIcon,
  ReceiptIcon,
  ScalesIcon,
  ShieldCheckIcon,
  StackIcon,
  TerminalWindowIcon,
  TrayIcon,
  WarningCircleIcon,
} from "../../../packages/ui/src";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "framer-motion";
import { Accordion } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { AntigravityFieldCanvas } from "../components/interactive/AntigravityFieldCanvas";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { trackPublicEvent } from "../lib/analytics";
import { usePublicLocale } from "../lib/i18n";
import { ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const HERO_QUEUE_ITEMS = [
  {
    id: "r1",
    queue: "exceptions" as const,
    po: "AGENT · FIN",
    inv: "INV-99813",
    detail: "Invoice & PO Match · +5.14% variance",
    status: "Needs Review",
    tone: "warning" as const,
  },
  {
    id: "r2",
    queue: "approved" as const,
    po: "AGENT · DOC",
    inv: "PKT-4092",
    detail: "Document Intelligence · GST/HSN parity",
    status: "Verified",
    tone: "success" as const,
  },
  {
    id: "r3",
    queue: "approved" as const,
    po: "AGENT · MFG",
    inv: "GRN-8810",
    detail: "3-Way Goods Receipt & Tolerance Gate",
    status: "Auto Approve",
    tone: "success" as const,
  },
  {
    id: "r4",
    queue: "exceptions" as const,
    po: "AGENT · SCM",
    inv: "EXP-3140",
    detail: "Export Weight Parity · Hold for sign-off",
    status: "Hold Queue",
    tone: "warning" as const,
  },
  {
    id: "r5",
    queue: "audit" as const,
    po: "AGENT · LOG",
    inv: "FREIGHT-19",
    detail: "Lane Rate Audit · SHA-256 Digest",
    status: "Audited",
    tone: "info" as const,
  },
];

const CAPABILITY_WAVE_ICONS = [
  { label: "AgentOS", Icon: CpuIcon, offsetY: "translate-y-2", baseY: 8 },
  { label: "Invoices", Icon: ReceiptIcon, offsetY: "-translate-y-2", baseY: -8 },
  { label: "Tolerance", Icon: ScalesIcon, offsetY: "-translate-y-5", baseY: -18 },
  { label: "Security", Icon: ShieldCheckIcon, offsetY: "-translate-y-6", baseY: -22 },
  { label: "Orchestrate", Icon: GitBranchIcon, offsetY: "-translate-y-4", baseY: -14 },
  { label: "Isolation", Icon: LockKeyIcon, offsetY: "translate-y-0", baseY: 0 },
  { label: "Ledger", Icon: DatabaseIcon, offsetY: "translate-y-3", baseY: 12 },
  { label: "Adapters", Icon: PlugsConnectedIcon, offsetY: "translate-y-1", baseY: 4 },
  { label: "Rust Core", Icon: TerminalWindowIcon, offsetY: "-translate-y-3", baseY: -12 },
  { label: "Documents", Icon: FileTextIcon, offsetY: "-translate-y-5", baseY: -18 },
  { label: "Schemas", Icon: StackIcon, offsetY: "-translate-y-3", baseY: -10 },
  { label: "Oversight", Icon: CheckCircleIcon, offsetY: "translate-y-1", baseY: 6 },
];

const AGENTOS_PILLARS = [
  {
    name: "Reusable AI Agents",
    runtime: "Typed Tool Schemas + Budgets",
    detail:
      "Task-bounded agents automate triage, document parsing, and ERP preparation without bypassing policy gates.",
  },
  {
    name: "Workflow Orchestration",
    runtime: "Java 21 + LangGraph + PostgreSQL",
    detail:
      "Stateful execution with idempotency keys, retries, dead-letter recovery, and checkpointed resumability.",
  },
  {
    name: "Document Intelligence",
    runtime: "PDFBox + Docling Pipelines",
    detail:
      "Extracts scanned PDFs, purchase orders, packing lists, and GST invoices into canonical typed JSON contracts.",
  },
  {
    name: "Deterministic Validation",
    runtime: "Rust Axum + rust_decimal",
    detail:
      "Executes financial math, quantity checks, and rate-card rules outside probabilistic LLM inference.",
  },
  {
    name: "Governance & Auditability",
    runtime: "PostgreSQL RLS + SHA-256",
    detail:
      "Human approval queues, multi-tenant RLS isolation, HttpOnly sessions, and tamper-evident audit digests.",
  },
  {
    name: "ERP & API Connectors",
    runtime: "SAP · NetSuite · Custom REST",
    detail:
      "Adapter microservice architecture decoupling enterprise ledgers through versioned schema contracts.",
  },
];

const OPERATIONAL_PROBLEMS = [
  {
    problem: "Invoice reconciliation errors",
    impact: "Silent floating-point rounding drift and unflagged line deltas slip past spreadsheets.",
    resolution: "Fixed-point rust_decimal arithmetic validates every quantity, unit price, and tax total.",
  },
  {
    problem: "Manual document verification",
    impact: "Analysts re-key multi-page vendor PDFs, packing lists, and goods receipts into ERP tables.",
    resolution: "Schema-bounded extraction normalizes documents into JSON checked by subtotal invariants.",
  },
  {
    problem: "Procurement discrepancies",
    impact: "Unapproved surcharges, missing PO lines, and duplicate billing surface after payment.",
    resolution: "2-way and 3-way matching flags MISSING_PO_LINE and price breaches before ERP release.",
  },
  {
    problem: "Financial approval bottlenecks",
    impact: "Controllers manually inspect clean invoices alongside exceptions without variance context.",
    resolution: "Breaches route cleanly into HOLD_FOR_HUMAN_APPROVAL queues with line comparisons.",
  },
  {
    problem: "Fragmented enterprise workflows",
    impact: "Critical procurement, customs, and finance sign-offs scatter across emails and scripts.",
    resolution: "Transactional PostgreSQL state machines unify ERP, WMS, and review queues idempotently.",
  },
  {
    problem: "Lack of operational auditability",
    impact: "Teams cannot trace which rule fired, which data ran, or who approved an override.",
    resolution: "Every check persists inputs, engine version, operator identity, and a SHA-256 digest.",
  },
];

const RECONCILIATION_STAGES = [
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
      { key: "Tenant Scope", value: "org_id bound via PostgreSQL RLS" },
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
      { key: "Net Variance", value: "+5,605.00 INR", highlight: "warning" as const },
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
      { key: "CABLE-SHLD", value: "MATCHED (0.00 variance)", highlight: "positive" as const },
      { key: "SENSOR-TX9", value: "PRICE_VARIANCE_EXCEEDED (+5.14%)", highlight: "warning" as const },
      { key: "Tax Validation", value: "Tax delta +855.00 INR exceeds 1.00 INR", highlight: "warning" as const },
      { key: "Decision", value: "HOLD_FOR_HUMAN_APPROVAL", highlight: "warning" as const },
    ],
  },
  {
    id: "approve",
    label: "5. Human Approval Queue",
    runtime: "Role-Based Controller Gate",
    summary:
      "Blocks autonomous ERP posting whenever exceptions occur, routing exact line variances and source documents to authorized finance approvers.",
    sampleFields: [
      { key: "Approval Status", value: "HOLD_FOR_HUMAN_APPROVAL", highlight: "warning" as const },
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

const CORE_SOLUTIONS = [
  {
    title: "Invoice and PO Reconciliation",
    problem: "Multi-line supplier invoices fail rounding, tax, and price-variance checks.",
    approach: "Deterministic fixed-point matching executed in our isolated Rust Axum engine.",
    capability: "2-way & 3-way SKU matching + SHA-256 audit digests",
    ctaLabel: "Inspect Architecture",
    to: "/solutions/invoice-po-reconciliation",
  },
  {
    title: "Document Intelligence",
    problem: "Scanned PDFs, packing lists, and certificates break template parsers.",
    approach: "Schema-bounded extraction verified by line-sum and subtotal invariants.",
    capability: "Canonical JSON + quarantine review panes",
    ctaLabel: "Explore Document AI",
    to: "/services/document-intelligence",
  },
  {
    title: "Approval Workflows",
    problem: "Threshold overrides sit in emails without clear accountability.",
    approach: "Routes variance breaches into role-scoped human review queues.",
    capability: "HOLD_FOR_HUMAN_APPROVAL gates & sign-off history",
    ctaLabel: "View Controls",
    to: "/solutions/approval-workflows",
  },
  {
    title: "Enterprise Workflow Automation",
    problem: "Fragile spreadsheets drop state across ERP and warehouse systems.",
    approach: "Durable PostgreSQL state machines with idempotency and dead-letter recovery.",
    capability: "Transactional outbox coordination in Java 21",
    ctaLabel: "Review Automation",
    to: "/solutions/enterprise-workflow-automation",
  },
  {
    title: "AI Agent Development",
    problem: "Unconstrained model calls risk unintended downstream writes.",
    approach: "Bounds agents with typed tool schemas, spend caps, and approval gates.",
    capability: "Deterministic policy validation per tool action",
    ctaLabel: "Explore Agents",
    to: "/services/ai-agent-development",
  },
  {
    title: "AI Governance and Operations",
    problem: "Enterprise workloads demand strict isolation and inspectable telemetry.",
    approach: "Enforces PostgreSQL Row-Level Security and rotating HttpOnly sessions.",
    capability: "Tenant RLS policies & CI policy regression checks",
    ctaLabel: "Inspect Governance",
    to: "/services/ai-governance-operations",
  },
];

const DELIVERY_PHASES = [
  { id: "discover", name: "Discover", artifact: "Workflow & Bottleneck Inventory" },
  { id: "design", name: "Design", artifact: "Schema Contract & Policy Matrix" },
  { id: "pilot", name: "Pilot", artifact: "Verified Pilot Evaluation Report" },
  { id: "integrate", name: "Integrate", artifact: "ERP Adapters & Review Portal" },
  { id: "govern", name: "Govern", artifact: "Continuous Operational Audit Ledger" },
];

const INDUSTRY_SOLUTIONS = [
  {
    slug: "manufacturing",
    title: "Manufacturing",
    summary: "Three-way procurement matching, mill certificates, and plant QA visibility.",
    image: "/assets/images/industry-manufacturing-photo.webp",
    image400: "/assets/images/industry-manufacturing-photo-400.webp",
    alt: "5-axis CNC heavy precision manufacturing plant floor at twilight",
  },
  {
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    summary: "Pre-customs commercial invoice parity and weight checks before port filing.",
    image: "/assets/images/industry-supply-chain-photo.webp",
    image400: "/assets/images/industry-supply-chain-photo-400.webp",
    alt: "Twilight maritime container port terminal representing export and supply chain operations",
  },
  {
    slug: "financial-operations",
    title: "Financial Operations",
    summary: "Accounts payable tolerance gates, tax checks, and dual-control ledgers.",
    image: "/assets/images/industry-financial-operations-photo.webp",
    image400: "/assets/images/industry-financial-operations-photo-400.webp",
    alt: "Dark architectural financial tower exterior at dusk",
  },
  {
    slug: "logistics",
    title: "Logistics",
    summary: "Carrier freight bill auditing against lane rate tables and surcharge rules.",
    image: "/assets/images/industry-logistics-photo.webp",
    image400: "/assets/images/industry-logistics-photo-400.webp",
    alt: "Modern concrete freight logistics loading bay at night",
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    summary: "Vendor SOW rate verification, milestone sign-offs, and governance trails.",
    image: "/assets/images/industry-professional-services-photo.webp",
    image400: "/assets/images/industry-professional-services-photo-400.webp",
    alt: "Minimalist dark concrete and glass advisory boardroom",
  },
];

const PROOF_ARTIFACTS = [
  {
    tag: "Product Demonstration",
    title: "Deterministic Three-Way PO & Invoice Reconciliation",
    meta: "Rust Engine · Live Sandbox",
    image: "/assets/images/solution-reconciliation-photo.webp",
    alt: "Financial purchase order and supplier invoice reconciliation desk",
    to: "/case-studies/deterministic-three-way-invoice-reconciliation",
  },
  {
    tag: "Reference Architecture",
    title: "Separating AI Extraction from Deterministic Financial Math",
    meta: "Architecture · Core Principle",
    image: "/assets/images/service-engineering-photo.webp",
    alt: "Software systems engineering architecture studio",
    to: "/insights/why-ai-workflows-need-deterministic-verification",
  },
  {
    tag: "Concept Blueprint",
    title: "Pre-Customs Export Document Parity & Compliance Gate",
    meta: "Supply Chain · Concept Project",
    image: "/assets/images/service-documents-photo.webp",
    alt: "Precision caliper verification over dark technical grid",
    to: "/case-studies/export-shipment-packet-verification",
  },
  {
    tag: "Technical Documentation",
    title: "Rotating HttpOnly Refresh Families & PostgreSQL RLS",
    meta: "Security · Session Architecture",
    image: "/assets/images/service-governance-photo.webp",
    alt: "Milled matte titanium lock mechanism symbolizing AI governance",
    to: "/insights/rotating-refresh-tokens-and-httponly-sessions",
  },
];

const ENGINEERING_STACK = [
  { component: "Java 21 & Spring Boot", role: "Transactional Core", detail: "Orchestrates document APIs, RBAC, and workflow state." },
  { component: "Rust & Axum", role: "Deterministic Verification", detail: "Fixed-point rust_decimal checks and SHA-256 digests." },
  { component: "PostgreSQL & RLS", role: "Tenant Isolation", detail: "app.current_org_id Row-Level Security policies." },
  { component: "React & TypeScript", role: "Control Plane UI", detail: "Accessible approval queues and strict Zod schemas." },
  { component: "ERP & API Adapters", role: "SAP · NetSuite · REST", detail: "Circuit-broken connectors per engagement." },
  { component: "Human Approval Gates", role: "Operational Safety", detail: "Mandatory operator review and HttpOnly sessions." },
];

const ENGAGEMENT_STEPS = [
  { id: "discover", label: "Technical discovery", detail: "Review ERP topology, document formats, and operational goals." },
  { id: "assess", label: "Workflow assessment", detail: "Inspect invoice volumes, tax rules, and exception bottlenecks." },
  { id: "architect", label: "Solution architecture", detail: "Define typed JSON schemas, Rust tolerances, and escalation gates." },
  { id: "pilot", label: "Pilot scope", detail: "Validate representative PO and invoice packets with finance review." },
  { id: "deploy", label: "Integration & deploy", detail: "Wire ERP connectors, PostgreSQL RLS isolation, and operator queues." },
  { id: "operate", label: "Ongoing governance", detail: "Monitor verification telemetry, audit digests, and rule updates." },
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
  const { copy } = usePublicLocale();

  useSeo({
    title: "RATVIC AgentOS | Governed AI Agents for Enterprise Operations",
    description:
      "RATVIC AgentOS automates enterprise workflows across finance, procurement, manufacturing, logistics and supply chains with AI agents and human approval.",
    path: "/",
    image: "/assets/images/hero-operations-facility.webp",
    imageAlt: "RATVIC AgentOS governed enterprise AI operations platform",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        name: "RATVIC AgentOS | Governed AI Agents for Enterprise Operations",
        description:
          "RATVIC AgentOS automates enterprise workflows across finance, procurement, manufacturing, logistics and supply chains with AI agents and human approval.",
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
          "Governed Enterprise AI Agent Orchestration",
          "Three-Way Invoice and Purchase Order Reconciliation",
          "Schema-Bounded Document Intelligence",
          "Deterministic Fixed-Point Rust Verification",
          "Human-in-the-Loop Approval Queues and SHA-256 Audit Digests",
        ],
        description:
          "Enterprise AI agent platform automating complex workflows across finance, procurement, manufacturing, logistics, and supply chains with deterministic validation and human oversight.",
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

  const [heroQueueTab, setHeroQueueTab] = useState<"all" | "exceptions" | "approved" | "audit">("all");
  const visibleHeroQueue = HERO_QUEUE_ITEMS.filter((row) => heroQueueTab === "all" || row.queue === heroQueueTab);

  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(RECONCILIATION_STAGES[3].id);
  const activeStage =
    RECONCILIATION_STAGES.find((s) => s.id === activeWorkflowId) || RECONCILIATION_STAGES[0];

  const [activePhaseId, setActivePhaseId] = useState<string>(DELIVERY_PHASES[2].id);
  const activePhase = DELIVERY_PHASES.find((p) => p.id === activePhaseId) || DELIVERY_PHASES[0];

  const [activeEngagementId, setActiveEngagementId] = useState<string>(ENGAGEMENT_STEPS[0].id);
  const activeEngagement =
    ENGAGEMENT_STEPS.find((s) => s.id === activeEngagementId) || ENGAGEMENT_STEPS[0];

  const proofScrollRef = useRef<HTMLDivElement>(null);
  const showcaseRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  const { scrollYProgress: showcaseProgress } = useScroll({
    target: showcaseRef,
    offset: ["start end", "end start"],
  });
  const showcaseY = useTransform(showcaseProgress, [0, 1], [24, -24]);

  const scrollProofStrip = (dir: -1 | 1) => {
    proofScrollRef.current?.scrollBy({ left: dir * 360, behavior: "smooth" });
  };

  return (
    <PublicLayout>
      {/* Top Scroll Progress */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress }}
        className="fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-[#007A74]"
      />

      {/* 1. Enterprise AI AgentOS Workspace Hero */}
      <section className="relative overflow-hidden bg-[#0B0F14] pb-14 pt-10 sm:pt-14 lg:pb-20 lg:pt-16">
        <div className="pointer-events-none opacity-45">
          <AntigravityFieldCanvas variant="burst" />
        </div>

        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
          <div className="ratvic-hero-enter flex min-w-0 max-w-2xl flex-col justify-center">
            <div className="mb-5 flex w-fit items-center gap-2 text-sm font-medium text-[#007A74]">
              <ShieldCheckIcon size={18} weight="duotone" />
              <span>RATVIC AgentOS · Governed AI Platform</span>
            </div>

            <h1 className="max-w-xl text-3xl font-semibold leading-[1.08] text-[#E8EDF2] sm:text-4xl lg:text-[3.1rem]">
              {copy.hero.title}
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              {copy.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/services"
                onClick={() =>
                  trackPublicEvent("platform_cta_click", {
                    cta_location: "hero_primary",
                    target: "/services",
                  })
                }
                className="group inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#007A74] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                <span>{copy.hero.primaryCta}</span>
                <ArrowRightIcon size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/book-consultation"
                onClick={() =>
                  trackPublicEvent("book_consultation_click", {
                    cta_location: "hero_secondary",
                    target: "/book-consultation",
                  })
                }
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-6 py-2.5 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                {copy.hero.secondaryCta}
              </Link>
            </div>

            <Link
              to="/solutions/invoice-po-reconciliation"
              onClick={() =>
                trackPublicEvent("solution_cta_click", {
                  cta_location: "hero_featured_use_case",
                  target: "/solutions/invoice-po-reconciliation",
                })
              }
              className="group mt-7 inline-flex w-fit max-w-full flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#94A3B8] transition-colors hover:text-[#E8EDF2]"
            >
              <span>{copy.hero.bannerText}</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#007A74]">
                {copy.hero.bannerAction}
                <ArrowRightIcon size={13} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>

          {/* Right: Interactive RATVIC AgentOS Control Window */}
          <div className="ratvic-hero-enter-delay relative overflow-hidden rounded-[2rem] border border-[#26313B] bg-[#141A20] shadow-[0_24px_70px_-45px_rgba(11,87,208,0.45)]">
            <div className="grid min-h-[440px] grid-cols-[172px_1fr]">
              <aside className="hidden flex-col gap-1.5 bg-[#0B0F14] pr-2.5 py-5 sm:flex">
                <div className="mb-3 flex items-center gap-2.5 pl-4 text-sm font-semibold text-[#E8EDF2]">
                  <ScalesIcon size={18} weight="duotone" className="text-[#007A74]" />
                  <span>AgentOS</span>
                </div>
                <a
                  href="#interactive-workflow"
                  className="mx-3 mb-2.5 flex h-10 w-fit items-center gap-2 rounded-2xl bg-[#007A74]/15 px-4 text-xs font-semibold text-[#007A74] transition-opacity hover:opacity-90"
                >
                  <ScalesIcon size={15} weight="duotone" />
                  <span>Use Cases</span>
                </a>
                {[
                  { id: "all" as const, label: "All Workflows", icon: TrayIcon, count: 5 },
                  { id: "exceptions" as const, label: "Exceptions", icon: WarningCircleIcon, count: 2 },
                  { id: "approved" as const, label: "Verified", icon: CheckCircleIcon, count: 2 },
                  { id: "audit" as const, label: "Audit Logs", icon: ShieldCheckIcon },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = heroQueueTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setHeroQueueTab(item.id)}
                      className={`flex h-9 items-center justify-between rounded-r-full pl-4 pr-3 text-xs transition-colors ${
                        active ? "ratvic-nav-active" : "ratvic-nav-item"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon size={16} weight={active ? "duotone" : "regular"} />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.count === "number" && (
                        <span className="font-mono text-[11px]">{item.count}</span>
                      )}
                    </button>
                  );
                })}
              </aside>

              <div className="col-span-2 flex min-w-0 flex-col sm:col-span-1">
                <div className="flex h-14 items-center gap-3 bg-[#0B0F14] px-4">
                  <div className="ratvic-search-pill flex h-10 flex-1 items-center gap-2.5 rounded-full px-4 text-xs text-[#94A3B8]">
                    <MagnifyingGlassIcon size={15} />
                    <span className="truncate">Search agents, POs, invoices, shipments...</span>
                  </div>
                  <a
                    href="#interactive-workflow"
                    aria-label="Open interactive workbench"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#007A74] text-white"
                  >
                    <ScalesIcon size={16} />
                  </a>
                </div>

                <div className="ratvic-workspace-pane flex min-h-0 flex-1 flex-col overflow-hidden border-t border-l sm:rounded-tl-3xl">
                  <div className="flex h-12 items-center justify-between border-b border-[#26313B] px-5">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-sm font-semibold text-[#E8EDF2]">
                        Agent Execution Queue
                      </h2>
                      <span className="rounded-full bg-[#1B232B] px-2 py-0.5 font-mono text-[11px] text-[#94A3B8]">
                        {visibleHeroQueue.length}
                      </span>
                    </div>
                    <span className="hidden font-mono text-[11px] text-[#94A3B8] sm:inline">
                      AgentOS · illustrative
                    </span>
                  </div>
                  <div className="divide-y divide-[#26313B]">
                    {visibleHeroQueue.map((row) => (
                      <div
                        key={row.id}
                        className="grid min-h-14 grid-cols-[20px_110px_1fr_auto] items-center gap-2.5 px-4 py-2.5 text-xs hover:bg-[#1B232B]/70"
                      >
                        {row.tone === "success" ? (
                          <CheckCircleIcon size={16} weight="duotone" className="text-[#22C55E]" />
                        ) : row.tone === "warning" ? (
                          <WarningCircleIcon size={16} weight="duotone" className="text-[#F59E0B]" />
                        ) : (
                          <ShieldCheckIcon size={16} weight="duotone" className="text-[#007A74]" />
                        )}
                        <span className="truncate font-mono font-semibold text-[#E8EDF2]">
                          {row.po}
                        </span>
                        <span className="truncate text-[#94A3B8]">
                          <strong className="font-medium text-[#E8EDF2]">{row.inv}</strong> · {row.detail}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                            row.tone === "success"
                              ? "bg-[#22C55E]/10 text-[#22C55E]"
                              : row.tone === "warning"
                                ? "bg-[#F59E0B]/10 text-[#F59E0B]"
                                : "bg-[#3B82F6]/10 text-[#3B82F6]"
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Floating Node Ribbon + RATVIC AgentOS Platform Core */}
      <section id="agentos-platform" className="overflow-hidden bg-[#0B0F14] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div
            aria-hidden="true"
            className="mx-auto grid max-w-5xl grid-cols-6 gap-3 pb-10 sm:grid-cols-12 sm:gap-4"
          >
            {CAPABILITY_WAVE_ICONS.map(({ label, Icon, baseY }, idx) => (
              <motion.div
                key={label}
                initial={{ opacity: 1, y: baseY }}
                whileInView={{ opacity: 1, y: baseY }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.45, delay: idx * 0.03, ease: EASE_OUT_EXPO }}
                className="flex flex-col items-center"
              >
                <motion.div
                  animate={{ y: [0, -7, 0] }}
                  transition={{
                    duration: 3.2,
                    delay: idx * 0.22,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  whileHover={{ scale: 1.12, y: -6 }}
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#E8EDF2] shadow-sm transition-colors hover:border-[#007A74] sm:h-14 sm:w-14"
                >
                  <Icon size={20} weight="duotone" className="text-[#007A74]" />
                </motion.div>
              </motion.div>
            ))}
          </div>

          <div className="mt-6 max-w-4xl">
            <h2 className="text-2xl font-medium leading-[1.2] text-[#E8EDF2] sm:text-4xl lg:text-[2.75rem]">
              {copy.hero.statement}
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTOS_PILLARS.map((pillar) => (
              <div
                key={pillar.name}
                className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5"
              >
                <p className="font-mono text-xs font-medium text-[#007A74]">{pillar.runtime}</p>
                <h3 className="mt-1.5 text-base font-semibold text-[#E8EDF2]">{pillar.name}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{pillar.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Featured Use Case: Invoice & PO Reconciliation Workbench */}
      <section id="interactive-workflow" className="bg-[#0B0F14] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Left Copy & 6-Stage Selector */}
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-medium text-[#E8EDF2] sm:text-3xl">
                {copy.sections.workbenchTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                {copy.sections.workbenchSubtitle}
              </p>

              <div
                className="mt-6 space-y-1.5"
                role="tablist"
                aria-label="Reconciliation Workflow Stages"
              >
                {RECONCILIATION_STAGES.map((stage) => {
                  const active = stage.id === activeWorkflowId;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveWorkflowId(stage.id)}
                      className={`relative flex w-full items-center justify-between rounded-xl px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                        active ? "bg-[#141A20]" : "hover:bg-[#141A20]/60"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="workbench-stage-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          aria-hidden="true"
                          className="absolute bottom-2 left-0 top-2 w-[3px] rounded-full bg-[#007A74]"
                        />
                      )}
                      <span
                        className={`pl-2 text-sm font-medium ${
                          active ? "text-[#007A74]" : "text-[#E8EDF2]"
                        }`}
                      >
                        {stage.label}
                      </span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">{stage.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Framed Product Visual + Illustrative Inspection Card */}
            <div ref={showcaseRef} className="min-w-0 lg:col-span-7">
              <motion.div
                style={{ y: showcaseY }}
                className="overflow-hidden rounded-3xl border border-[#26313B] bg-[#141A20] p-4 shadow-xl sm:p-6"
              >
                <div className="overflow-hidden rounded-2xl bg-[#0B0F14]">
                  <img
                    src="/assets/images/hero-operations-facility.webp"
                    srcSet="/assets/images/hero-operations-facility-400.webp 400w, /assets/images/hero-operations-facility-800.webp 800w, /assets/images/hero-operations-facility.webp 1440w"
                    sizes="(max-width: 1023px) 92vw, 54vw"
                    alt="Automated robotics and operations facility representing governed RATVIC workflows"
                    width={1440}
                    height={810}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/8] h-auto w-full object-cover"
                  />
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStage.id}
                    initial={{ opacity: 1, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0.7, y: -4 }}
                    transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                    className="mt-5 rounded-2xl bg-[#0B0F14] p-5"
                  >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#007A74]">
                      {activeStage.runtime}
                    </span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      Illustrative sample record · Not live customer data
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-[#E8EDF2]">{activeStage.label}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">{activeStage.summary}</p>

                  <dl className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {activeStage.sampleFields.map((field) => (
                      <div key={field.key} className="rounded-xl bg-[#141A20] p-3">
                        <dt className="font-mono text-[11px] text-[#94A3B8]">{field.key}</dt>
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
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </div>
          </div>

          <div className="mt-10 overflow-hidden rounded-3xl border border-[#26313B]">
            <ReconciliationPreview />
          </div>
        </div>
      </section>

      {/* 4. Business Problems & Applied Solutions Architecture */}
      <section className="bg-[#141A20] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-medium text-[#E8EDF2] sm:text-4xl">
                {copy.sections.solutionsTitle}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                {copy.sections.solutionsSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/services/artificial-intelligence"
                className="text-xs font-medium text-[#94A3B8] hover:text-[#E8EDF2]"
              >
                Artificial Intelligence Practice
              </Link>
              <Link
                to="/services/ai-integration"
                className="text-xs font-medium text-[#94A3B8] hover:text-[#E8EDF2]"
              >
                AI Integration
              </Link>
              <Link
                to="/solutions"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#26313B] bg-[#0B0F14] px-5 py-2 text-xs font-semibold text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
              >
                {copy.sections.allSolutions} <ArrowRightIcon size={14} />
              </Link>
            </div>
          </div>

          {/* 6 Operational Failure Points */}
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {OPERATIONAL_PROBLEMS.map((item, idx) => (
              <motion.div
                key={item.problem}
                initial={{ opacity: 1, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.35, delay: idx * 0.03, ease: EASE_OUT_EXPO }}
                whileHover={{ y: -3 }}
                className="rounded-2xl bg-[#0B0F14] p-5 transition-shadow hover:shadow-md"
              >
                <h3 className="text-base font-semibold text-[#E8EDF2]">{item.problem}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{item.impact}</p>
                <p className="mt-3 font-mono text-xs leading-relaxed text-[#007A74]">
                  {item.resolution}
                </p>
              </motion.div>
            ))}
          </div>

          {/* 6 Core Solutions */}
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CORE_SOLUTIONS.map((sol, idx) => (
              <motion.div
                key={sol.title}
                initial={{ opacity: 1, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.35, delay: idx * 0.03, ease: EASE_OUT_EXPO }}
                whileHover={{ y: -4 }}
                className="flex flex-col justify-between rounded-2xl border border-[#26313B] bg-[#0B0F14] p-6 transition-colors hover:border-[#007A74]/60 hover:shadow-lg"
              >
                <div>
                  <h3 className="text-lg font-semibold text-[#E8EDF2]">{sol.title}</h3>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#94A3B8]">
                    <strong className="font-medium text-[#E8EDF2]">Problem:</strong> {sol.problem}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                    <strong className="font-medium text-[#E8EDF2]">Approach:</strong> {sol.approach}
                  </p>
                  <p className="mt-3 font-mono text-xs text-[#007A74]">{sol.capability}</p>
                </div>
                <div className="mt-5">
                  <Link
                    to={sol.to}
                    onClick={() =>
                      trackPublicEvent("solution_cta_click", {
                        cta_location: "solutions_grid",
                        target: sol.to,
                      })
                    }
                    className="group inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <span>{sol.ctaLabel}</span>
                    <ArrowRightIcon size={14} className="transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Dual Audience Split over Particle Clusters + Interactive Delivery Workflow */}
      <section className="relative overflow-hidden bg-[#0B0F14] py-20 sm:py-28">
        <AntigravityFieldCanvas variant="clusters" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-14 text-center md:grid-cols-2 md:gap-12">
            <motion.div
              initial={{ opacity: 1, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.38, ease: EASE_OUT_EXPO }}
              className="flex flex-col items-center"
            >
              <span className="rounded-full border border-[#26313B] bg-[#141A20] px-3.5 py-1 font-mono text-xs text-[#94A3B8]">
                {copy.sections.dualLeftTag}
              </span>
              <h2 className="mt-4 max-w-md text-2xl font-medium text-[#E8EDF2] sm:text-4xl">
                {copy.sections.dualLeftTitle}
              </h2>
              <div className="mt-7">
                <Link
                  to="/solutions/invoice-po-reconciliation"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#E8EDF2] px-6 py-2.5 text-sm font-semibold text-[#0B0F14] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  {copy.sections.dualLeftCta}
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 1, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.38, delay: 0.06, ease: EASE_OUT_EXPO }}
              className="flex flex-col items-center"
            >
              <span className="rounded-full border border-[#26313B] bg-[#141A20] px-3.5 py-1 font-mono text-xs text-[#94A3B8]">
                {copy.sections.dualRightTag}
              </span>
              <h2 className="mt-4 max-w-md text-2xl font-medium text-[#E8EDF2] sm:text-4xl">
                {copy.sections.dualRightTitle}
              </h2>
              <div className="mt-7">
                <Link
                  to="/book-consultation"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-6 py-2.5 text-sm font-medium text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  {copy.sections.dualRightCta}
                </Link>
              </div>
            </motion.div>
          </div>

          {/* Interactive Delivery Strip: Discover -> Design -> Pilot -> Integrate -> Govern */}
          <div className="mt-16 rounded-2xl border border-[#26313B] bg-[#141A20]/90 p-5 sm:p-6">
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-5"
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
                    className={`rounded-xl px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                      active ? "bg-[#007A74] text-white" : "bg-[#0B0F14] text-[#94A3B8] hover:text-[#E8EDF2]"
                    }`}
                  >
                    <span className="block font-mono text-[11px] opacity-80">0{idx + 1}</span>
                    <span className="block text-sm font-semibold">{phase.name}</span>
                  </button>
                );
              })}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={activePhase.id}
                initial={{ opacity: 1, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.7, y: -3 }}
                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1 text-xs"
              >
                <span className="text-[#94A3B8]">
                  Active Phase: <strong className="text-[#E8EDF2]">{activePhase.name}</strong>
                </span>
                <span className="font-mono text-[#007A74]">{activePhase.artifact}</span>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 6. Industries Grid + Antigravity Proof Gallery Carousel */}
      <section className="bg-[#141A20] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl font-medium text-[#E8EDF2] sm:text-4xl">
              {copy.sections.industriesTitle}
            </h2>
            <Link
              to="/industries"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#26313B] bg-[#0B0F14] px-5 py-2 text-xs font-semibold text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
            >
              {copy.sections.allIndustries}
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {INDUSTRY_SOLUTIONS.map((ind, idx) => (
              <motion.div
                key={ind.slug}
                initial={{ opacity: 1, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.06 }}
                transition={{ duration: 0.36, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                whileHover={{ y: -4 }}
              >
                <Link
                  to={`/industries/${ind.slug}`}
                  className="group flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#0B0F14]">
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
                  <h3 className="mt-4 text-xl font-semibold text-[#E8EDF2] transition-colors group-hover:text-[#007A74]">
                    {ind.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">{ind.summary}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#007A74]">
                    Explore architecture <CaretRightIcon size={14} className="transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>

          {/* Horizontal Proof & Reference Carousel (Screenshot 7 pattern) */}
          <div className="mt-20">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl font-medium text-[#E8EDF2] sm:text-3xl">
                {copy.sections.proofTitle}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollProofStrip(-1)}
                  aria-label="Scroll proof artifacts left"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#26313B] bg-[#0B0F14] text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <CaretLeftIcon size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollProofStrip(1)}
                  aria-label="Scroll proof artifacts right"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#26313B] bg-[#0B0F14] text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <CaretRightIcon size={16} />
                </button>
              </div>
            </div>

            <div
              ref={proofScrollRef}
              className="mt-8 grid snap-x gap-6 overflow-x-auto pb-2 sm:grid-cols-2 lg:grid-cols-4"
            >
              {PROOF_ARTIFACTS.map((item, idx) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 1, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.06 }}
                  transition={{ duration: 0.36, delay: idx * 0.04, ease: EASE_OUT_EXPO }}
                  whileHover={{ y: -4 }}
                  className="snap-start"
                >
                  <Link
                    to={item.to}
                    className="group flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#0B0F14]">
                      <img
                        src={item.image}
                        alt={item.alt}
                        width={800}
                        height={450}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    </div>
                    <p className="mt-3 font-mono text-[11px] font-medium text-[#22C55E]">{item.tag}</p>
                    <h3 className="mt-1 text-base font-semibold text-[#E8EDF2] transition-colors group-hover:text-[#007A74]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#94A3B8]">{item.meta}</p>
                    <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#007A74]">
                      Inspect <CaretRightIcon size={14} className="transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. GEO Entity Summary, Architecture Stack, Engagement Selector Panel & Verification FAQ */}
      <section className="bg-[#0B0F14] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {/* Structured GEO / AEO Company Entity Overview */}
          <div className="mb-14 rounded-3xl border border-[#26313B] bg-[#141A20] p-6 sm:p-8">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-medium text-[#E8EDF2] sm:text-3xl">
                What is RATVIC AgentOS?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                <strong className="font-medium text-[#E8EDF2]">RATVIC AgentOS</strong> is an enterprise AI agent platform built for finance, procurement, manufacturing, logistics, export supply chains, and professional services. Unstructured vendor documents and operator requests are parsed into strict JSON schemas, verified mathematically inside deterministic <code className="font-mono text-xs text-[#3DDC97]">rust_decimal</code> services, and routed through human approval gates before any enterprise state change.
              </p>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  q: "Core Problems Solved",
                  a: "Eliminates manual AP matching errors, invoice-to-PO overbilling, pre-customs document mismatches, and unverified autonomous writes.",
                },
                {
                  q: "Deterministic Verification",
                  a: "Separates probabilistic extraction from fixed-point Rust unit price, quantity, GRN, and tax calculations with SHA-256 digests.",
                },
                {
                  q: "Enterprise Integration",
                  a: "Connects cleanly to SAP S/4HANA, Oracle NetSuite, Zoho Books, TallyPrime, or REST ledgers through custom schema-bounded adapters.",
                },
                {
                  q: "Isolation & Auditability",
                  a: "Enforces PostgreSQL Row-Level Security per tenant, HttpOnly rotating refresh cookies, and role-scoped review queues.",
                },
              ].map((fact) => (
                <div key={fact.q} className="rounded-2xl bg-[#0B0F14] p-4">
                  <h3 className="text-xs font-semibold text-[#007A74]">{fact.q}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{fact.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mb-14">
            <h2 className="text-2xl font-medium text-[#E8EDF2] sm:text-3xl">
              {copy.sections.architectureTitle}
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ENGINEERING_STACK.map((item, idx) => (
                <motion.div
                  key={item.component}
                  initial={{ opacity: 1, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.06 }}
                  transition={{ duration: 0.34, delay: idx * 0.03, ease: EASE_OUT_EXPO }}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl bg-[#141A20] p-5 transition-shadow hover:shadow-md"
                >
                  <p className="font-mono text-xs font-medium text-[#007A74]">{item.role}</p>
                  <h3 className="mt-1 text-base font-semibold text-[#E8EDF2]">{item.component}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{item.detail}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Rounded Surface Engagement Filter Panel (Screenshot 8 pattern) */}
          <div className="rounded-3xl border border-[#26313B] bg-[#141A20] p-7 text-center sm:p-12">
            <h2 className="text-2xl font-medium text-[#E8EDF2] sm:text-4xl">
              {copy.sections.engagementTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
              Select a stage to review the path from workflow discovery to governed production.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              {ENGAGEMENT_STEPS.map((step, idx) => {
                const active = step.id === activeEngagementId;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveEngagementId(step.id)}
                    className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                      active
                        ? "bg-[#E8EDF2] text-[#0B0F14]"
                        : "border border-[#26313B] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E8EDF2]"
                    }`}
                  >
                    {idx + 1}. {step.label}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeEngagement.id}
                initial={{ opacity: 1, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.7, y: -3 }}
                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                className="mx-auto mt-6 max-w-2xl rounded-2xl bg-[#0B0F14] p-5"
              >
                <p className="font-mono text-xs text-[#007A74]">{activeEngagement.label}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#E8EDF2]">
                  {activeEngagement.detail}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* 7-Item Verification FAQ Accordion */}
          <div className="mx-auto mt-16 max-w-4xl">
            <h2 className="mb-6 text-2xl font-medium text-[#E8EDF2] sm:text-3xl">
              {copy.sections.faqTitle}
            </h2>
            <Accordion items={HOMEPAGE_FAQ} />
          </div>
        </div>
      </section>

      {/* 8. High-Impact Dark Closing Card (Screenshot 9 pattern) */}
      <section className="bg-[#0B0F14] px-4 pb-10 sm:px-6">
        <motion.div
          initial={{ opacity: 1, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.08 }}
          transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
          className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#111820] px-6 py-16 text-[#F4F7FA] sm:px-14 sm:py-24"
        >
          <AntigravityFieldCanvas variant="burst" forceDark />
          <div className="relative z-10 max-w-2xl">
            <h2 className="text-3xl font-medium leading-[1.14] text-[#F4F7FA] sm:text-5xl">
              {copy.sections.closingTitle}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#A5B2BF]">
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
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#111820] transition-colors hover:bg-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24B6A6]"
              >
                {copy.sections.closingPrimaryCta}
                <ArrowRightIcon size={16} />
              </Link>
              <Link
                to="/contact"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#344250] bg-[#19232D] px-7 py-3 text-sm font-medium text-[#F4F7FA] transition-colors hover:bg-[#202D39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24B6A6]"
              >
                {copy.sections.closingSecondaryCta}
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#A5B2BF]">
              <span className="inline-flex items-center gap-1.5">
                <CheckIcon size={14} weight="bold" className="text-[#8AB4F8]" /> Rust decimal verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckIcon size={14} weight="bold" className="text-[#8AB4F8]" /> Human exception gates
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckIcon size={14} weight="bold" className="text-[#8AB4F8]" /> PostgreSQL tenant RLS
              </span>
            </div>
          </div>
        </motion.div>
      </section>
    </PublicLayout>
  );
}
