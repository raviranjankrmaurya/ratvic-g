// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type {
  ArticleItem,
  CaseStudyItem,
  IndustryItem,
  ServiceItem,
  SolutionItem,
} from "../types/api";
import { NEW_GEO_AEO_ARTICLES } from "./aeoArticles";

export const FALLBACK_SERVICES: ServiceItem[] = [
  {
    id: "svc-0",
    slug: "artificial-intelligence",
    title: "Artificial Intelligence",
    summary: "Schema-constrained classification, extraction, and reasoning integrated cleanly with deterministic verification gates.",
    category: "Core Intelligence",
    deliveryModel: "Architecture + Model Engineering",
    architectureNotes:
      "Probabilistic model inference is isolated behind PII filtering and typed JSON contracts so deterministic rule evaluators verify every downstream state change.",
    capabilities: [
      "Structured classification and schema-bounded JSON extraction",
      "Enterprise retrieval over approved technical and policy corpora",
      "Model evaluation harnesses with golden regression datasets",
      "Latency, fallback, and per-tenant token budget routing",
    ],
    governanceControls: [
      "PII redaction prior to external model endpoints",
      "Zero silent financial calculation inside LLM responses",
      "Version-pinned prompts and evaluation gates in CI",
      "Mandatory human review on low-confidence predictions",
    ],
    deliverables: [
      "Domain extraction and prompt schema repository",
      "PII-redacted model gateway service",
      "Golden evaluation benchmark and drift alerts",
      "Model risk and governance control runbook",
    ],
    imagePath: "/assets/images/hero-operations-facility.webp",
    displayOrder: 0,
  },
  {
    id: "svc-1",
    slug: "ai-agent-development",
    title: "AI Agent Development",
    summary: "Task-bounded enterprise agents with typed tool schemas, deterministic policy gates, and full action transcripts.",
    category: "AI Systems",
    deliveryModel: "Dedicated Engineering Pod",
    architectureNotes:
      "Agents execute inside explicit state machines where model proposals are validated by deterministic rule evaluators before any external state mutation occurs.",
    capabilities: [
      "Tool-calling agents with strict JSON Schema boundaries",
      "Human-in-the-loop approval queues for high-value actions",
      "Stateful multi-step orchestration with idempotency keys",
      "Prompt and evaluation regression suites in CI",
    ],
    governanceControls: [
      "Role-scoped tool permissions",
      "Maximum cost and step budgets per execution",
      "Immutable SHA-256 execution transcripts",
      "Automatic fallback to manual review on low confidence",
    ],
    deliverables: [
      "Agent state-machine specification",
      "Typed tool connector SDK",
      "Evaluation dataset and regression harness",
      "Operational runbook and telemetry dashboard",
    ],
    imagePath: "/assets/images/service-agents-photo.webp",
    displayOrder: 1,
  },
  {
    id: "svc-2",
    slug: "business-process-automation",
    title: "Business Process Automation",
    summary: "Event-driven workflow engines replacing fragile spreadsheets across finance, procurement, and operations.",
    category: "Workflow Systems",
    deliveryModel: "Architecture + Implementation",
    architectureNotes:
      "Built on transactional outbox patterns, dead-letter recovery, and deterministic state transitions backed by PostgreSQL.",
    capabilities: [
      "Three-way purchase order and invoice routing",
      "Exception queues with SLA escalation timers",
      "Idempotent webhook and queue ingestion",
      "Cross-department approval matrices",
    ],
    governanceControls: [
      "Full state transition audit trail",
      "Dual-control sign-off on threshold overrides",
      "Replayable event logs for compliance audits",
      "Rate-limited downstream ERP writes",
    ],
    deliverables: [
      "Process topology and failure-mode map",
      "Transactional workflow service",
      "Exception workbench UI",
      "Alerting and SLA monitoring rules",
    ],
    imagePath: "/assets/images/service-bpa-photo.webp",
    displayOrder: 2,
  },
  {
    id: "svc-3",
    slug: "ai-integration",
    title: "AI Integration",
    summary: "Custom integration of LLMs, document pipelines, and retrieval adapters into ERP systems and internal APIs.",
    category: "Platform Integration",
    deliveryModel: "System Integration Sprint",
    architectureNotes:
      "Adapters decouple internal ERP schemas (custom-engineered per engagement for SAP, Oracle, NetSuite, or REST APIs) from external model providers through versioned contracts and circuit breakers.",
    capabilities: [
      "Custom-scoped ERP and REST API adapters (per engagement)",
      "Provider-agnostic LLM gateway with failover",
      "Structured data extraction into canonical schemas",
      "Webhook and batch synchronization pipelines",
    ],
    governanceControls: [
      "Zero-retention provider routing policies",
      "PII redaction prior to external inference",
      "Contract validation before ERP posting",
      "Latency and token budget enforcement",
    ],
    deliverables: [
      "Canonical integration schema",
      "Resilient connector microservices",
      "Secret rotation and mTLS configuration",
      "Integration load-test report",
    ],
    imagePath: "/assets/images/service-integration-photo.webp",
    displayOrder: 3,
  },
  {
    id: "svc-4",
    slug: "software-engineering",
    title: "Software Engineering",
    summary: "Production backend platforms, portals, and deterministic microservices engineered in Java, Rust, and TypeScript.",
    category: "Core Engineering",
    deliveryModel: "Full-Stack Delivery",
    architectureNotes:
      "Clean modular codebases with Flyway database migrations, automated integration tests, and container-ready deployments.",
    capabilities: [
      "Java 21 Spring Boot transactional APIs",
      "Rust high-precision calculation engines",
      "React and TypeScript operational portals",
      "PostgreSQL schema design and query tuning",
    ],
    governanceControls: [
      "Automated CI security and dependency scanning",
      "Testcontainers database integration suites",
      "Zero-trust HttpOnly cookie session architecture",
      "Infrastructure-as-code deployment definitions",
    ],
    deliverables: [
      "Production Git repository and CI pipeline",
      "Versioned database migration history",
      "API OpenAPI contract documentation",
      "Containerized staging and production builds",
    ],
    imagePath: "/assets/images/service-engineering-photo.webp",
    displayOrder: 4,
  },
  {
    id: "svc-5",
    slug: "document-intelligence",
    title: "Document Intelligence",
    summary: "High-accuracy extraction and cross-verification for commercial invoices, packing lists, bills of lading, and POs.",
    category: "Document Pipelines",
    deliveryModel: "Pipeline Implementation",
    architectureNotes:
      "Combines layout-aware document parsing with deterministic arithmetic and checksum validation so extraction errors never pass silently.",
    capabilities: [
      "Multi-page PDF and scanned table extraction",
      "Line-item SKU, HSN, and tax normalization",
      "Cross-document consistency verification",
      "Confidence scoring at field and line level",
    ],
    governanceControls: [
      "Arithmetic sum and tax rate verification",
      "Source bounding-box traceability per field",
      "Mandatory quarantine for unreadable scans",
      "Retention and encryption controls at rest",
    ],
    deliverables: [
      "Document classification and parser pipeline",
      "Canonical JSON document schema",
      "Verification exception ruleset",
      "Throughput and accuracy benchmark report",
    ],
    imagePath: "/assets/images/service-documents-photo.webp",
    displayOrder: 5,
  },
  {
    id: "svc-6",
    slug: "ai-governance-operations",
    title: "AI Governance & Operations",
    summary: "Policy enforcement, observability, drift detection, and audit controls for production enterprise AI deployments.",
    category: "Governance & Ops",
    deliveryModel: "Advisory + Control Plane",
    architectureNotes:
      "Establishes technical guardrails and continuous compliance telemetry across every model endpoint and automated workflow.",
    capabilities: [
      "Centralized audit logging and digest signing",
      "Policy-as-code enforcement for model outputs",
      "Cost, latency, and accuracy telemetry",
      "Incident kill-switches and rollback procedures",
    ],
    governanceControls: [
      "Structured audit and compliance evidence export (JSON/CSV)",
      "Prompt injection and data exfiltration guards",
      "Model version pinning and canary promotion",
      "Quarterly red-team and policy review",
    ],
    deliverables: [
      "Enterprise AI governance policy matrix",
      "Centralized audit trail service",
      "Operations control-plane runbooks",
      "Executive risk and readiness assessment",
    ],
    imagePath: "/assets/images/service-governance-photo.webp",
    displayOrder: 6,
  },
];

export const FALLBACK_SOLUTIONS: SolutionItem[] = [
  {
    id: "sol-1",
    slug: "invoice-po-reconciliation",
    title: "Invoice & PO Reconciliation",
    summary: "Deterministic 3-way matching across purchase orders, goods receipts, and vendor invoices with Rust decimal verification.",
    domain: "Finance & Procurement",
    architectureOverview:
      "Document parsers extract invoice line items into canonical decimal structures. A standalone Rust verification engine evaluates unit prices, quantities, tax totals, and tolerances before generating a SHA-256 audit digest and routing exceptions for human approval.",
    workflowSteps: [
      { step: "01", title: "Ingest & Normalize", detail: "Extract vendor invoice PDFs and fetch matching PO and GRN records from ERP." },
      { step: "02", title: "Deterministic Match", detail: "Rust engine checks every SKU line with exact fixed-point decimal arithmetic." },
      { step: "03", title: "Policy & Tolerance Gate", detail: "Evaluate price, quantity, and tax thresholds without probabilistic guessing." },
      { step: "04", title: "Signed Audit Decision", detail: "Emit AUTO_APPROVE or HOLD_FOR_HUMAN_APPROVAL with SHA-256 audit digest." },
    ],
    controls: [
      "Exact Rust decimal arithmetic (zero floating-point drift)",
      "Configurable per-SKU and tax tolerance policies",
      "Automatic HOLD_FOR_HUMAN_APPROVAL on unbilled or mismatched lines",
      "Cryptographic SHA-256 digest attached to every reconciliation record",
    ],
    integrations: [
      "REST & Document Upload (Live)",
      "PostgreSQL Ledger",
      "Custom SAP / NetSuite (Scoped)",
      "Custom Zoho / Tally (Scoped)",
    ],
    imagePath: "/assets/images/solution-reconciliation-photo.webp",
    displayOrder: 1,
  },
  {
    id: "sol-2",
    slug: "document-processing",
    title: "Document Processing",
    summary: "Schema-bounded extraction, arithmetic consistency checks, and operator correction workflows for operational PDFs and scans.",
    domain: "Document Pipelines",
    architectureOverview:
      "Extracts vendor invoices, purchase orders, packing lists, and goods receipts into typed schemas validated by arithmetic rules and quarantine queues.",
    workflowSteps: [
      { step: "01", title: "Ingest & Validate", detail: "Accept PDF, PNG, and JPG documents with duplicate detection and tenant isolation." },
      { step: "02", title: "Extract & Normalize", detail: "Parse document headers and line tables into canonical JSON fields." },
      { step: "03", title: "Arithmetic Checksum", detail: "Verify line sums match subtotals and tax rates deterministically." },
      { step: "04", title: "Operator Sign-Off", detail: "Route unreadable or uncertain scans for manual inspection and release." },
    ],
    controls: [
      "Header-to-line arithmetic checksum gate",
      "Mandatory quarantine for unreadable scans",
      "Full correction history in PostgreSQL audit logs",
    ],
    integrations: ["REST Upload API", "PDF / Image Previewer", "Canonical JSON Export"],
    imagePath: "/assets/images/service-documents-photo.webp",
    displayOrder: 2,
  },
  {
    id: "sol-3",
    slug: "approval-workflows",
    title: "Approval Workflows",
    summary: "Role-scoped human-in-the-loop queues for price variances, threshold overrides, and AI policy evaluations.",
    domain: "Governance & Controls",
    architectureOverview:
      "Prevents autonomous financial commitments by routing threshold exceptions and high-risk actions through authenticated human approvers.",
    workflowSteps: [
      { step: "01", title: "Threshold Trigger", detail: "Policy evaluator detects variance or restricted tool intent." },
      { step: "02", title: "HOLD_FOR_HUMAN Gate", detail: "Queue assigns pending decision with full context payload." },
      { step: "03", title: "Controller Review", detail: "Authorized Owner or Admin approves or rejects with reason." },
      { step: "04", title: "Audit Commit", detail: "Persist signed verdict and timestamp in isolated ledger." },
    ],
    controls: [
      "Role-based segregation of duties",
      "Zero autonomous release on policy violations",
      "Immutable SHA-256 decision records",
    ],
    integrations: ["RATVIC Approval Queue", "RBAC Guardrails", "Audit Log Store"],
    imagePath: "/assets/images/service-governance-photo.webp",
    displayOrder: 3,
  },
  {
    id: "sol-4",
    slug: "enterprise-workflow-automation",
    title: "Enterprise Workflow Automation",
    summary: "Transactional PostgreSQL state-machine workflows with idempotent retries, DLQ recovery, and operational telemetry.",
    domain: "Workflow Systems",
    architectureOverview:
      "Replaces brittle spreadsheet handoffs with explicit state transitions, retry backoff, and operator-controlled exception queues.",
    workflowSteps: [
      { step: "01", title: "Idempotent Ingest", detail: "Deduplicate incoming API and webhook payloads." },
      { step: "02", title: "State Transition", detail: "Persist durable workflow state in PostgreSQL transactions." },
      { step: "03", title: "Exception & DLQ", detail: "Escalate unresolved failures to human review queue." },
      { step: "04", title: "Audited Sync", detail: "Emit rate-limited updates and structured telemetry." },
    ],
    controls: [
      "Transactional outbox guarantees",
      "Idempotency keys blocking duplicate ledger writes",
      "Replayable failure logs",
    ],
    integrations: ["Custom REST Adapters", "PostgreSQL", "Redis Coordination"],
    imagePath: "/assets/images/service-bpa-photo.webp",
    displayOrder: 4,
  },
  {
    id: "sol-5",
    slug: "export-compliance-copilot",
    title: "Export Documentation & Compliance Gate (Concept)",
    summary: "Reference workflow architecture for cross-checking commercial invoices, packing lists, and shipping bills before customs filing.",
    domain: "Concept Architecture · Trade & Logistics",
    architectureOverview:
      "Concept blueprint showing how shipment packets could be extracted, checked for weight and tariff parity, and flagged prior to broker review (scoped per engagement rather than a turnkey product).",
    workflowSteps: [
      { step: "01", title: "Packet Assembly", detail: "Group commercial invoice, packing list, and bill of lading drafts." },
      { step: "02", title: "Cross-Document Audit", detail: "Verify gross/net weights, HS codes, and currency totals across files." },
      { step: "03", title: "Compliance Rule Check", detail: "Screen trade declarations against destination country requirements." },
      { step: "04", title: "Broker Handoff", detail: "Release verified packet with discrepancy checklist for sign-off." },
    ],
    controls: [
      "Cross-document weight and quantity parity checks",
      "HS code format and tariff schedule validation",
      "Immutable pre-filing verification log",
      "Broker sign-off required on any warning flag",
    ],
    integrations: ["Custom Broker / EDI Adapters (Concept Scope)"],
    imagePath: "/assets/images/industry-supply-chain-photo.webp",
    displayOrder: 2,
  },
];

export const FALLBACK_INDUSTRIES: IndustryItem[] = [
  {
    id: "ind-1",
    slug: "manufacturing",
    title: "Manufacturing",
    summary: "Automated procurement matching, supplier quality document checks, and plant operations reporting.",
    operationalContext:
      "Discrete and process manufacturers process thousands of multi-line vendor invoices, test certificates, and maintenance work orders across ERP and MES systems.",
    painPoints: [
      "Manual three-way invoice matching delays vendor payments",
      "Unstructured supplier material certificates slow receiving",
      "Disconnected ERP, MES, and spreadsheet workflows",
    ],
    automations: [
      "Deterministic PO-to-Invoice and GRN matching",
      "Automated mill test certificate extraction and tolerance checks",
      "Maintenance work-order triage and spare-parts forecasting",
    ],
    compliance: [
      "ISO 9001 quality record traceability",
      "GST and e-Invoice reconciliation logs",
      "Role-based plant approval workflows",
    ],
    imagePath: "/assets/images/industry-manufacturing-photo.webp",
    displayOrder: 1,
  },
  {
    id: "ind-2",
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    summary: "Pre-customs document verification, freight audit automation, and multi-tier shipment visibility.",
    operationalContext:
      "Exporters and freight coordinators manage high-stakes paperwork where a single HS code mismatch or weight discrepancy triggers port detention and demurrage.",
    painPoints: [
      "Manual reconciliation between commercial invoices and packing lists",
      "Freight carrier billing discrepancies across lane surcharges",
      "Fragmented customs broker status updates",
    ],
    automations: [
      "Automated export packet parity validation",
      "Carrier freight invoice vs rate-card audit engine",
      "Exception-driven shipment milestone alerts",
    ],
    compliance: [
      "Customs filing audit trails",
      "Sanctions and restricted-party screening hooks",
      "Immutable shipment document archiving",
    ],
    imagePath: "/assets/images/industry-supply-chain-photo.webp",
    displayOrder: 2,
  },
  {
    id: "ind-3",
    slug: "financial-operations",
    title: "Financial Operations",
    summary: "Accounts payable verification, tax tolerance gates, and audit-ready approval ledgers.",
    operationalContext:
      "Controller teams require deterministic line-item matching and dual-control exception approvals before any ERP payment batch is released.",
    painPoints: [
      "Silent rounding discrepancies across multi-currency invoices",
      "Unapproved vendor surcharges slipping past manual checks",
      "Fragmented approval evidence across email threads",
    ],
    automations: [
      "Rust fixed-point decimal PO-to-Invoice verification",
      "Automated GST and withholding tax delta flagging",
      "Signed human approval workflows with SHA-256 digests",
    ],
    compliance: [
      "SOX and internal control evidence exports",
      "Role-based approval segregation of duties",
      "Immutable PostgreSQL audit trails",
    ],
    imagePath: "/assets/images/industry-financial-operations-photo.webp",
    displayOrder: 3,
  },
  {
    id: "ind-4",
    slug: "logistics",
    title: "Logistics",
    summary: "Freight invoice auditing, lane rate-card reconciliation, and carrier exception routing.",
    operationalContext:
      "Logistics operators reconcile thousands of waybills and carrier surcharges against contracted lane rate tables every billing cycle.",
    painPoints: [
      "Detention and fuel surcharge billing errors",
      "Disconnected TMS and accounting systems",
      "Delayed dispute resolution with carriers",
    ],
    automations: [
      "Automated freight bill vs contracted rate-card audit",
      "Duplicate waybill and accessorial detection",
      "Carrier dispute packet generation",
    ],
    compliance: [
      "Contract rate governance logs",
      "Tax and e-Way bill cross-checks",
      "SLA exception escalation trails",
    ],
    imagePath: "/assets/images/industry-logistics-photo.webp",
    displayOrder: 4,
  },
  {
    id: "ind-5",
    slug: "professional-services",
    title: "Professional Services",
    summary: "Contract milestone verification, vendor SOW tracking, and automated operational reporting.",
    operationalContext:
      "Advisory and engineering firms coordinate subcontractor invoices, milestone sign-offs, and client compliance documentation across engagements.",
    painPoints: [
      "Manual verification of contractor timesheets against SOW caps",
      "Delayed milestone invoicing cycles",
      "Inconsistent compliance documentation per client",
    ],
    automations: [
      "SOW rate-card and cap verification against contractor bills",
      "Milestone sign-off workflows with audit evidence",
      "Automated engagement telemetry reporting",
    ],
    compliance: [
      "Engagement-scoped access isolation",
      "Signed client deliverable approvals",
      "Retention and audit export controls",
    ],
    imagePath: "/assets/images/industry-professional-services-photo.webp",
    displayOrder: 5,
  },
];

export const FALLBACK_CASE_STUDIES: CaseStudyItem[] = [
  {
    id: "cs-1",
    slug: "deterministic-three-way-invoice-reconciliation",
    title: "Deterministic Three-Way PO & Invoice Reconciliation Engine",
    classificationLabel: "Product Demonstration",
    industrySlug: "manufacturing",
    summary: "Reference architecture pairing document extraction with a Rust decimal verification engine for zero-drift AP matching.",
    challenge:
      "Procurement teams handling multi-page vendor invoices face silent rounding errors, unapproved freight surcharges, and slow manual line-item checks against ERP purchase orders.",
    architecture:
      "Spring Boot orchestrates ingestion and PostgreSQL persistence while delegating line-item math, tolerance evaluation, and SHA-256 digest generation to an isolated Rust Axum microservice.",
    governanceNotes:
      "Every decision above tolerance routes automatically to HOLD_FOR_HUMAN_APPROVAL with line-level variance explanations and immutable audit logs.",
    stack: ["Java 21", "Spring Boot", "Rust", "Axum", "rust_decimal", "PostgreSQL"],
    outcomes: [
      "Zero floating-point rounding drift across multi-currency lines",
      "Deterministic SHA-256 audit fingerprint per evaluation",
      "Sub-10ms verification latency per 100-line invoice",
    ],
    imagePath: "/assets/images/solution-reconciliation-photo.webp",
    displayOrder: 1,
  },
  {
    id: "cs-2",
    slug: "export-shipment-packet-verification",
    title: "Pre-Customs Export Document Parity & Compliance Gate",
    classificationLabel: "Concept Project",
    industrySlug: "export-supply-chain",
    summary: "Blueprint workflow validating commercial invoices, packing lists, and bills of lading prior to broker submission.",
    challenge:
      "Exporters frequently incur port delays when carton counts, net weights, or HS codes diverge across documents prepared by different teams.",
    architecture:
      "A canonical shipment model ingests PDF packets, normalizes units, runs deterministic cross-document assertions, and surfaces discrepancies in an operator review queue.",
    governanceNotes:
      "Human logistics coordinators retain final customs release authority; automated checks act as a mandatory pre-flight verification gate.",
    stack: ["TypeScript", "Spring Boot", "Document Parser", "PostgreSQL", "Redis"],
    outcomes: [
      "Automated cross-check of weights, quantities, and HS codes",
      "Structured exception report prior to customs EDI filing",
      "Full revision trail across document amendments",
    ],
    imagePath: "/assets/images/industry-supply-chain-photo.webp",
    displayOrder: 2,
  },
  {
    id: "cs-3",
    slug: "erp-governed-procurement-agent",
    title: "Policy-Gated Procurement Assistant for Plant Operations",
    classificationLabel: "Concept Project",
    industrySlug: "manufacturing",
    summary: "Concept workflow showing how natural-language supplier queries stay bounded by RBAC and approval thresholds.",
    challenge:
      "Plant buyers spend hours translating requisition emails into structured ERP queries while risking unauthorized vendor edits.",
    architecture:
      "An enterprise agent translates requests into typed read-only ERP lookups and draft PO proposals, enforced by a deterministic policy gateway before persistence.",
    governanceNotes:
      "Read and write capabilities are separated; financial commitments always require signed human approval through corporate SSO.",
    stack: ["Java 21", "Spring Security", "Typed Tool Schemas", "PostgreSQL", "React"],
    outcomes: [
      "Strict separation between draft generation and ERP commit",
      "Role-scoped data visibility per plant and cost center",
      "Complete transcript logging for internal audit review",
    ],
    imagePath: "/assets/images/service-governance-photo.webp",
    displayOrder: 3,
  },
];

export const FALLBACK_ARTICLES: ArticleItem[] = [
  ...NEW_GEO_AEO_ARTICLES,
  {
    id: "art-1",
    slug: "why-ai-workflows-need-deterministic-verification",
    title: "Why Enterprise AI Workflows Require Deterministic Verification Layers",
    category: "Architecture",
    excerpt: "Probabilistic models should propose structured data, never make final financial or compliance arithmetic decisions.",
    bodyMarkdown:
      "## Separating Proposal from Verification\n\nLarge language models excel at extracting structure from messy vendor PDFs, emails, and packing lists. However, letting a probabilistic model decide whether an invoice matches a purchase order introduces unacceptable financial risk.\n\nAt RATVIC, we separate extraction from verification:\n\n1. **Extraction Layer**: Parses unstructured documents into a typed canonical JSON contract.\n2. **Deterministic Engine**: Evaluates fixed-point decimal math, unit conversions, tax rules, and tolerance thresholds in Rust.\n3. **Audit Digest**: Signs the inputs, line comparisons, and decision (`AUTO_APPROVE` or `HOLD_FOR_HUMAN_APPROVAL`) with SHA-256.",
    authorName: "RATVIC Architecture Group",
    authorRole: "Principal Systems Engineering",
    readTimeMinutes: 6,
    publishedDate: "2026-10-14",
    imagePath: "/assets/images/service-engineering-photo.webp",
  },
  {
    id: "art-2",
    slug: "rotating-refresh-tokens-and-httponly-sessions",
    title: "Implementing Rotating Refresh Token Families Without LocalStorage",
    category: "Security",
    excerpt: "How HttpOnly cookies and token-family reuse detection protect enterprise operational portals.",
    bodyMarkdown:
      "## Eliminating Browser Token Exposure\n\nStoring bearer JWTs in `localStorage` exposes enterprise sessions to any third-party script or XSS vector.\n\n## Family-Based Rotation\n\nEach login establishes a refresh token family ID stored in PostgreSQL:\n\n- Short-lived 15-minute access JWTs travel exclusively in `HttpOnly`, `Secure`, `SameSite` cookies.\n- Refresh tokens rotate on every use, storing only SHA-256 hashes in the database.\n- If a previously rotated token is presented again, the backend revokes the entire token family immediately.",
    authorName: "RATVIC Security Engineering",
    authorRole: "Platform Security",
    readTimeMinutes: 5,
    publishedDate: "2026-11-02",
    imagePath: "/assets/images/service-governance-photo.webp",
  },
  {
    id: "art-3",
    slug: "three-way-matching-in-manufacturing-erp",
    title: "Designing Three-Way Invoice Matching for High-SKU Manufacturing",
    category: "Operations",
    excerpt: "Handling partial deliveries, tolerance bands, freight surcharges, and GST reconciliation cleanly.",
    bodyMarkdown:
      "## Beyond Header-Level Matching\n\nHeader-level total matching fails in manufacturing procurement where partial goods receipts, unit-of-measure conversions, and unscheduled freight charges are routine.\n\n## Canonical Line Normalization\n\nBefore comparing PO and invoice totals, every line item should be normalized by SKU, quantity, unit price, and tax rate. Any unexpected invoice SKU (`MISSING_PO_LINE`) or unit-price variance above the configured band must freeze automated posting and route directly to an exception owner.",
    authorName: "RATVIC Applied Systems",
    authorRole: "Industrial Automation",
    readTimeMinutes: 7,
    publishedDate: "2026-11-19",
    imagePath: "/assets/images/industry-manufacturing-photo.webp",
  },
];
