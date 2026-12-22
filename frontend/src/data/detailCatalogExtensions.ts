// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type { ArchitectureDiagramSpec } from "../components/diagrams/ArchitectureDiagram";

export interface SolutionDetailSpec {
  slug: string;
  category: string;
  title: string;
  implementationStatus: string;
  businessProblem: string;
  overview: string;
  architectureApproach: string;
  diagram: ArchitectureDiagramSpec;
  coreCapabilities: string[];
  governanceControls: string[];
  integrationRequirements: string[];
  deliverables: string[];
  relatedServices: { slug: string; title: string; summary: string }[];
}

export interface IndustryExtensionSpec {
  slug: string;
  label: string;
  diagram: ArchitectureDiagramSpec;
  architectureApproach: string;
  relevantCapabilities: string[];
  deliverables: string[];
  relatedServices: { slug: string; title: string }[];
  relatedSolutions: { slug: string; title: string }[];
}

export const SERVICE_DIAGRAMS: Record<string, ArchitectureDiagramSpec> = {
  "artificial-intelligence": {
    id: "svc-ai",
    title: "CONTROLLED ENTERPRISE AI PIPELINE",
    subtitle: "Context gating, schema-constrained inference, and deterministic verification",
    statusTag: "AVAILABLE SERVICE",
    columns: 4,
    nodes: [
      { id: "src", label: "Enterprise Data", sublabel: "ERP, Docs & Tickets", col: 0, row: 0 },
      { id: "guard", label: "PII & Policy Filter", sublabel: "Scope & Redaction", col: 1, row: 0, tone: "primary" },
      { id: "model", label: "Model Gateway", sublabel: "Typed JSON Output", col: 2, row: 0 },
      { id: "verify", label: "Rule Verifier", sublabel: "Deterministic Gate", col: 3, row: 0, tone: "accent" },
      { id: "review", label: "Human Review Queue", sublabel: "Low-Confidence Route", col: 2, row: 1, tone: "warning" },
      { id: "audit", label: "Audit Ledger", sublabel: "Immutable Trace", col: 3, row: 1, tone: "primary" },
    ],
    edges: [
      { from: "src", to: "guard", label: "ingest" },
      { from: "guard", to: "model", label: "redacted" },
      { from: "model", to: "verify", label: "json", tone: "accent" },
      { from: "model", to: "review", label: "uncertain", tone: "warning" },
      { from: "verify", to: "audit", label: "log", tone: "accent" },
      { from: "review", to: "audit", label: "decision" },
    ],
  },
  "ai-agent-development": {
    id: "svc-agents",
    title: "STATEFUL AGENT CONTROL LOOP",
    subtitle: "Bounded tool allowlists, spend limits, and mandatory human approval",
    statusTag: "AVAILABLE SERVICE",
    columns: 4,
    nodes: [
      { id: "trigger", label: "Task Trigger", sublabel: "Queue / Operator", col: 0, row: 0 },
      { id: "planner", label: "Agent State Machine", sublabel: "Step & Cost Budget", col: 1, row: 0, tone: "primary" },
      { id: "policy", label: "Tool Policy Gate", sublabel: "JSON Schema Check", col: 2, row: 0, tone: "accent" },
      { id: "exec", label: "Scoped API Action", sublabel: "Idempotent Write", col: 3, row: 0 },
      { id: "hitl", label: "Human Approver", sublabel: "High-Risk Actions", col: 2, row: 1, tone: "warning" },
      { id: "sha", label: "SHA-256 Transcript", sublabel: "PostgreSQL Audit", col: 3, row: 1, tone: "primary" },
    ],
    edges: [
      { from: "trigger", to: "planner", label: "start" },
      { from: "planner", to: "policy", label: "propose" },
      { from: "policy", to: "exec", label: "allow", tone: "accent" },
      { from: "policy", to: "hitl", label: "hold", tone: "warning" },
      { from: "exec", to: "sha", label: "record", tone: "accent" },
      { from: "hitl", to: "sha", label: "sign-off" },
    ],
  },
  "business-process-automation": {
    id: "svc-bpa",
    title: "TRANSACTIONAL WORKFLOW TOPOLOGY",
    subtitle: "Outbox events, deterministic state transitions, and SLA exception escalation",
    statusTag: "AVAILABLE SERVICE",
    columns: 4,
    nodes: [
      { id: "evt", label: "Webhook / ERP Event", sublabel: "Idempotency Key", col: 0, row: 0 },
      { id: "fsm", label: "Workflow Engine", sublabel: "PostgreSQL Tx", col: 1, row: 0, tone: "primary" },
      { id: "matrix", label: "Approval Matrix", sublabel: "Threshold Routing", col: 2, row: 0, tone: "accent" },
      { id: "erp", label: "Target System Write", sublabel: "Rate-Limited ERP", col: 3, row: 0 },
      { id: "dlq", label: "Exception Queue", sublabel: "SLA Escalation", col: 1, row: 1, tone: "warning" },
      { id: "replay", label: "Event Audit Log", sublabel: "Replayable Trace", col: 3, row: 1, tone: "primary" },
    ],
    edges: [
      { from: "evt", to: "fsm", label: "dedup" },
      { from: "fsm", to: "matrix", label: "evaluate" },
      { from: "matrix", to: "erp", label: "approved", tone: "accent" },
      { from: "fsm", to: "dlq", label: "exception", tone: "warning" },
      { from: "erp", to: "replay", label: "commit", tone: "accent" },
      { from: "dlq", to: "replay", label: "resolve" },
    ],
  },
  "ai-integration": {
    id: "svc-integration",
    title: "DECOUPLED ADAPTER & GATEWAY ARCHITECTURE",
    subtitle: "Custom connectors engineered behind versioned canonical schemas and circuit breakers",
    statusTag: "CUSTOM INTEGRATION",
    columns: 4,
    nodes: [
      { id: "erp", label: "Internal ERP / APIs", sublabel: "REST / SOAP / Batch", col: 0, row: 0 },
      { id: "adapter", label: "Canonical Adapter", sublabel: "Schema Mapping", col: 1, row: 0, tone: "primary" },
      { id: "gw", label: "AI Gateway", sublabel: "Failover & Budgets", col: 2, row: 0, tone: "accent" },
      { id: "post", label: "Validated Egress", sublabel: "Contract Check", col: 3, row: 0 },
      { id: "redact", label: "Zero-Retention Guard", sublabel: "PII Stripping", col: 1, row: 1, tone: "warning" },
      { id: "cb", label: "Circuit Breaker Log", sublabel: "Telemetry & Alert", col: 2, row: 1, tone: "primary" },
    ],
    edges: [
      { from: "erp", to: "adapter", label: "sync" },
      { from: "adapter", to: "gw", label: "normalized" },
      { from: "gw", to: "post", label: "verified", tone: "accent" },
      { from: "adapter", to: "redact", label: "mask", tone: "warning" },
      { from: "gw", to: "cb", label: "metrics" },
      { from: "redact", to: "cb", label: "audit" },
    ],
  },
  "software-engineering": {
    id: "svc-swe",
    title: "MODULAR JAVA, RUST & POSTGRESQL PLATFORM",
    subtitle: "Clean separation between API orchestration, fixed-point verification, and isolated storage",
    statusTag: "CORE ENGINEERING",
    columns: 4,
    nodes: [
      { id: "ui", label: "React Operations UI", sublabel: "HttpOnly Cookies", col: 0, row: 0 },
      { id: "api", label: "Java 21 Spring Boot", sublabel: "REST + Validation", col: 1, row: 0, tone: "primary" },
      { id: "rust", label: "Rust Engine", sublabel: "rust_decimal Math", col: 2, row: 0, tone: "accent" },
      { id: "pg", label: "PostgreSQL + Flyway", sublabel: "RLS Tenant Policies", col: 3, row: 0 },
      { id: "ci", label: "Testcontainers CI", sublabel: "Automated Suites", col: 2, row: 1, tone: "primary" },
      { id: "redis", label: "Redis Coordination", sublabel: "Rate Limit & Cache", col: 1, row: 1 },
    ],
    edges: [
      { from: "ui", to: "api", label: "https/json" },
      { from: "api", to: "rust", label: "verify", tone: "accent" },
      { from: "rust", to: "pg", label: "persist", tone: "accent" },
      { from: "api", to: "redis", label: "throttle" },
      { from: "rust", to: "ci", label: "verify" },
      { from: "redis", to: "ci", label: "checks" },
    ],
  },
  "document-intelligence": {
    id: "svc-docs",
    title: "MULTI-STAGE DOCUMENT VERIFICATION PIPELINE",
    subtitle: "Layout-aware parsing combined with arithmetic checksums and quarantine queues",
    statusTag: "DOCUMENT PIPELINE",
    columns: 4,
    nodes: [
      { id: "in", label: "PDF / Scan Ingest", sublabel: "Invoice, PO, Packing", col: 0, row: 0 },
      { id: "ocr", label: "Structure Parser", sublabel: "Table & Line Extract", col: 1, row: 0, tone: "primary" },
      { id: "norm", label: "Canonical Normalizer", sublabel: "SKU, HSN & Currency", col: 2, row: 0 },
      { id: "chk", label: "Arithmetic Verifier", sublabel: "Totals & Tax Check", col: 3, row: 0, tone: "accent" },
      { id: "quar", label: "Scan Quarantine", sublabel: "Low Legibility", col: 2, row: 1, tone: "warning" },
      { id: "store", label: "Verified Payload", sublabel: "Source Traceability", col: 3, row: 1, tone: "primary" },
    ],
    edges: [
      { from: "in", to: "ocr", label: "upload" },
      { from: "ocr", to: "norm", label: "fields" },
      { from: "norm", to: "chk", label: "decimal", tone: "accent" },
      { from: "norm", to: "quar", label: "mismatch", tone: "warning" },
      { from: "chk", to: "store", label: "pass", tone: "accent" },
      { from: "quar", to: "store", label: "manual fix" },
    ],
  },
  "ai-governance-operations": {
    id: "svc-gov",
    title: "AI GOVERNANCE & POLICY CONTROL PLANE",
    subtitle: "Runtime policy evaluation, prompt-injection screening, kill-switches, and audit digests",
    statusTag: "GOVERNANCE PLANE",
    columns: 4,
    nodes: [
      { id: "req", label: "Agent / Model Call", sublabel: "Prompt + Tool Intent", col: 0, row: 0 },
      { id: "screen", label: "Injection Screener", sublabel: "Policy-as-Code Gate", col: 1, row: 0, tone: "primary" },
      { id: "verdict", label: "Decision Engine", sublabel: "ALLOW / REQUIRE / DENY", col: 2, row: 0, tone: "accent" },
      { id: "audit", label: "Audit Log Store", sublabel: "Org-Isolated RLS", col: 3, row: 0 },
      { id: "kill", label: "Emergency Kill Switch", sublabel: "Global Disable", col: 2, row: 1, tone: "warning" },
      { id: "exp", label: "Compliance Export", sublabel: "Review Evidence", col: 3, row: 1, tone: "primary" },
    ],
    edges: [
      { from: "req", to: "screen", label: "inspect" },
      { from: "screen", to: "verdict", label: "evaluate" },
      { from: "verdict", to: "audit", label: "sign", tone: "accent" },
      { from: "verdict", to: "kill", label: "violation", tone: "warning" },
      { from: "audit", to: "exp", label: "archive", tone: "accent" },
      { from: "kill", to: "exp", label: "incident" },
    ],
  },
};

export const SOLUTION_DETAILS: SolutionDetailSpec[] = [
  {
    slug: "invoice-po-reconciliation",
    category: "FLAGSHIP IMPLEMENTED SOLUTION // FINANCE & PROCUREMENT",
    title: "Invoice & PO Reconciliation",
    implementationStatus: "IMPLEMENTED CORE ENGINE IN RATVIC WORKSPACE",
    businessProblem:
      "Accounts payable teams manually compare vendor invoice PDFs against purchase orders and receiving logs across spreadsheets, causing silent overbilling, missed tax variances, and slow month-end close.",
    overview:
      "Purchase Orders, Goods Receipt Notes (GRNs), and Supplier Invoices are normalized into fixed-point decimal structures and evaluated deterministically in Rust before routing variances to human finance approvers.",
    architectureApproach:
      "Implemented end-to-end inside the RATVIC backend and Customer App (app.ratvic.in): AI extraction normalizes unstructured invoices into typed JSON schemas without owning arithmetic decisions. Every unit price, line quantity, and tax comparison runs in RATVIC's Rust verification engine using rust_decimal and emits a deterministic SHA-256 audit digest. ERP integrations (SAP, Oracle, NetSuite) are scoped as custom engagement connectors alongside standard REST/upload ingestion.",
    diagram: {
      id: "sol-recon",
      title: "DETERMINISTIC PO & INVOICE RECONCILIATION FLOW",
      subtitle: "PO + Supplier Invoice → Extraction → Normalization → Deterministic Matching → Exception Detection → Human Approval → Audit Record",
      statusTag: "IMPLEMENTED SYSTEM",
      columns: 4,
      nodes: [
        { id: "ingest", label: "PO + GRN + Invoice", sublabel: "Upload / API Ingest", col: 0, row: 0 },
        { id: "extract", label: "Extraction & Norm.", sublabel: "Canonical JSON Lines", col: 1, row: 0, tone: "primary" },
        { id: "rust", label: "Rust Match Engine", sublabel: "rust_decimal Check", col: 2, row: 0, tone: "accent" },
        { id: "audit", label: "SHA-256 Audit Record", sublabel: "PostgreSQL RLS Ledger", col: 3, row: 0 },
        { id: "exc", label: "Exception Detection", sublabel: "Price / Qty / Tax Delta", col: 2, row: 1, tone: "warning" },
        { id: "hitl", label: "Human Approval", sublabel: "Controller Decision", col: 3, row: 1, tone: "primary" },
      ],
      edges: [
        { from: "ingest", to: "extract", label: "parse" },
        { from: "extract", to: "rust", label: "canonical" },
        { from: "rust", to: "audit", label: "AUTO_APPROVE", tone: "accent" },
        { from: "rust", to: "exc", label: "variance", tone: "warning" },
        { from: "exc", to: "hitl", label: "HOLD_FOR_HUMAN", tone: "warning" },
        { from: "hitl", to: "audit", label: "signed", tone: "accent" },
      ],
    },
    coreCapabilities: [
      "Purchase Order and Supplier Invoice ingestion via upload or API",
      "Two-way matching (PO ↔ Invoice) and three-way matching support with Goods Receipt Notes (PO ↔ GRN ↔ Invoice)",
      "Canonical line-item normalization for SKU, quantity, unit price, and tax lines",
      "Fixed-point decimal arithmetic in Rust eliminating IEEE-754 floating-point drift",
      "Price, quantity, unapproved surcharge, and tax delta variance detection",
      "Structured exception queue routing and human approval state transitions",
    ],
    governanceControls: [
      "Mandatory HOLD_FOR_HUMAN_APPROVAL verdict whenever line variances exceed configured tolerance",
      "AI models never authorize payment releases or overwrite monetary values",
      "SHA-256 verification digest persisted with every reconciliation run",
      "Organization-scoped PostgreSQL Row-Level Security isolating tenant financial records",
    ],
    integrationRequirements: [
      "Implemented today: RATVIC Customer Portal upload, REST JSON ingestion, and standalone Rust verification microservice",
      "Available as custom engineering integration: SAP S/4HANA, Oracle NetSuite, Zoho Books, TallyPrime, or internal ERP webhooks (no turnkey pre-certified ERP claim)",
    ],
    deliverables: [
      "Working RATVIC Reconciliation Workspace (app.ratvic.in + Java/Rust APIs)",
      "Configurable per-organization price and tax tolerance settings",
      "Custom ERP connector mapping specification & sandbox harness",
      "Audit export schemas and controller operational runbook",
    ],
    relatedServices: [
      { slug: "document-intelligence", title: "Document Intelligence", summary: "Line-item parsing, SKU normalization, and scan validation." },
      { slug: "business-process-automation", title: "Business Process Automation", summary: "Exception routing and dual-control approval matrices." },
      { slug: "software-engineering", title: "Software Engineering", summary: "Rust deterministic math engines and Java 21 APIs." },
    ],
  },
  {
    slug: "document-processing",
    category: "APPLIED SOLUTION // DOCUMENT PIPELINES",
    title: "Document Processing",
    implementationStatus: "IMPLEMENTED CORE CAPTURE + CUSTOM PIPELINE SERVICE",
    businessProblem:
      "Operational teams receive inconsistent multi-page PDFs and scanned vendor packets—invoices, purchase orders, packing lists, and goods receipts—that stall downstream ERP entry.",
    overview:
      "Structured extraction pipeline transforming raw PDFs, PNGs, and JPGs into schema-validated JSON records with arithmetic sanity checks and human review for low-legibility scans.",
    architectureApproach:
      "Implemented document storage and metadata inspection in RATVIC Workspace (app.ratvic.in) paired with extensible parsing stages. Every extracted header and line table is cross-checked against arithmetic totals and quarantine rules before entering transactional systems.",
    diagram: {
      id: "sol-docproc",
      title: "SCHEMA-BOUNDED DOCUMENT PROCESSING PIPELINE",
      subtitle: "Ingestion → Layout & Field Extraction → Arithmetic Sanity Gate → Quarantine or Downstream Queue",
      statusTag: "CORE + CUSTOM PIPELINE",
      columns: 4,
      nodes: [
        { id: "up", label: "PDF / Image Upload", sublabel: "Type & Size Checks", col: 0, row: 0 },
        { id: "cls", label: "Document Classifier", sublabel: "PO / GRN / Invoice", col: 1, row: 0, tone: "primary" },
        { id: "ext", label: "Field & Line Parser", sublabel: "JSON Schema Map", col: 2, row: 0 },
        { id: "sum", label: "Checksum Gate", sublabel: "Line Sum == Total", col: 3, row: 0, tone: "accent" },
        { id: "fix", label: "Manual Correction", sublabel: "Operator Workspace", col: 2, row: 1, tone: "warning" },
        { id: "out", label: "Normalized Record", sublabel: "Encrypted Storage", col: 3, row: 1, tone: "primary" },
      ],
      edges: [
        { from: "up", to: "cls", label: "validate" },
        { from: "cls", to: "ext", label: "template" },
        { from: "ext", to: "sum", label: "extract" },
        { from: "ext", to: "fix", label: "low clarity", tone: "warning" },
        { from: "sum", to: "out", label: "verified", tone: "accent" },
        { from: "fix", to: "out", label: "corrected" },
      ],
    },
    coreCapabilities: [
      "Document classification across invoices, purchase orders, goods receipts, and packing lists",
      "Multi-page PDF and image upload validation with persisted binary preview",
      "Structured header and line-item normalization into typed JSON contracts",
      "Operator review and manual metadata correction workflow",
    ],
    governanceControls: [
      "Arithmetic header-vs-line sum consistency validation",
      "Automatic quarantine for unreadable or incomplete scans",
      "Tenant-isolated document access under PostgreSQL RLS",
      "Full extraction and correction audit history",
    ],
    integrationRequirements: [
      "Implemented today: Multi-format upload, duplicate checks, preview workspace, and manual correction UI",
      "Scoped per engagement: Custom OCR/LLM endpoint configuration and ERP attachment synchronization",
    ],
    deliverables: [
      "Document ingestion and preview API endpoints",
      "Canonical JSON schemas tailored to client document templates",
      "Exception quarantine & operator correction workflow",
    ],
    relatedServices: [
      { slug: "document-intelligence", title: "Document Intelligence", summary: "Custom parser engineering for complex trade tables." },
      { slug: "ai-integration", title: "AI Integration", summary: "Provider-agnostic model gateways with PII redaction." },
    ],
  },
  {
    slug: "approval-workflows",
    category: "APPLIED SOLUTION // HUMAN-IN-THE-LOOP GOVERNANCE",
    title: "Approval Workflows",
    implementationStatus: "IMPLEMENTED APPROVAL QUEUE + CONFIGURABLE POLICY GATES",
    businessProblem:
      "When automated systems encounter price variances, contract threshold breaches, or unverified documents, email-based sign-offs leave gaps in accountability and compliance trails.",
    overview:
      "Policy-driven human approval queues ensuring financial commitments, exception overrides, and high-risk AI actions require explicit role-authorized sign-off.",
    architectureApproach:
      "Implemented approval queues inside the RATVIC workspace alongside policy evaluation endpoints in the deterministic engine. No automated script or AI agent can self-approve threshold violations; all releases require authenticated operator identity recorded in immutable audit logs.",
    diagram: {
      id: "sol-approval",
      title: "HUMAN-CONTROLLED APPROVAL & ESCALATION GATE",
      subtitle: "Threshold Evaluation → Role-Scoped Queue → Dual-Control Decision → Signed Audit Commit",
      statusTag: "IMPLEMENTED GATEWAY",
      columns: 4,
      nodes: [
        { id: "prop", label: "Workflow Proposal", sublabel: "Reconcile / Agent Req", col: 0, row: 0 },
        { id: "rule", label: "Policy Gate", sublabel: "Spend & Variance Cap", col: 1, row: 0, tone: "primary" },
        { id: "queue", label: "Approval Queue", sublabel: "RBAC Controller", col: 2, row: 0, tone: "warning" },
        { id: "commit", label: "Authorized Release", sublabel: "Immutable Audit Log", col: 3, row: 0, tone: "accent" },
        { id: "auto", label: "Within Tolerance", sublabel: "Low-Risk Fast Path", col: 2, row: 1, tone: "primary" },
      ],
      edges: [
        { from: "prop", to: "rule", label: "evaluate" },
        { from: "rule", to: "queue", label: "HOLD_FOR_HUMAN", tone: "warning" },
        { from: "queue", to: "commit", label: "approve/reject", tone: "accent" },
        { from: "rule", to: "auto", label: "within cap" },
        { from: "auto", to: "commit", label: "log", tone: "accent" },
      ],
    },
    coreCapabilities: [
      "Role-scoped approval authority (Owner, Admin, Controller vs Member)",
      "Configurable amount, tolerance, and policy violation gates",
      "Mandatory operator rationale and recorded actor timestamps",
      "Cross-organization access protection enforced in Spring Security and PostgreSQL RLS",
    ],
    governanceControls: [
      "AI systems strictly prevented from executing financial commitments without human release",
      "Segregation of duties between automated ingestion and human approval",
      "Immutable decision history preserved for internal and external audits",
    ],
    integrationRequirements: [
      "Implemented today: Approval queues and policy evaluation verdicts inside RATVIC platform",
      "Scoped per engagement: Custom Slack/email escalation hooks and ERP release webhooks",
    ],
    deliverables: [
      "Configurable approval matrix ruleset",
      "Role-scoped review queue UI & APIs",
      "Audit evidence export schema",
    ],
    relatedServices: [
      { slug: "ai-governance-operations", title: "AI Governance & Operations", summary: "Policy-as-code enforcement and audit controls." },
      { slug: "ai-agent-development", title: "AI Agent Development", summary: "Human-in-the-loop tool permission gates." },
    ],
  },
  {
    slug: "enterprise-workflow-automation",
    category: "APPLIED SOLUTION // ORCHESTRATION ARCHITECTURE",
    title: "Enterprise Workflow Automation",
    implementationStatus: "ENGINEERING SERVICE & REFERENCE ARCHITECTURE",
    businessProblem:
      "Critical cross-departmental processes—procurement onboarding, exception resolution, and operational reporting—break when orchestrated through fragile scripts or manual spreadsheet handoffs.",
    overview:
      "Resilient, state-machine-backed workflows engineered with idempotency keys, transactional retries, dead-letter recovery, and observability dashboards.",
    architectureApproach:
      "Designed around transactional PostgreSQL state machines and explicit step transitions so partial network or third-party failures never drop records or create duplicate ledger postings. Custom connectors are built to match each enterprise API landscape.",
    diagram: {
      id: "sol-entwf",
      title: "RESILIENT ENTERPRISE WORKFLOW ORCHESTRATION",
      subtitle: "Idempotent Ingestion → PostgreSQL State Machine → Retry / DLQ Recovery → Audited Egress",
      statusTag: "REFERENCE + DELIVERY",
      columns: 4,
      nodes: [
        { id: "in", label: "API / Queue Ingest", sublabel: "Idempotency Check", col: 0, row: 0 },
        { id: "state", label: "Transactional FSM", sublabel: "PostgreSQL Outbox", col: 1, row: 0, tone: "primary" },
        { id: "worker", label: "Bounded Workers", sublabel: "Retry & Backoff", col: 2, row: 0, tone: "accent" },
        { id: "egress", label: "Downstream Sync", sublabel: "ERP / CRM / Webhook", col: 3, row: 0 },
        { id: "dlq", label: "Dead-Letter Workbench", sublabel: "Replay Controls", col: 2, row: 1, tone: "warning" },
        { id: "obs", label: "Run Telemetry", sublabel: "SLAs & Audit Trail", col: 3, row: 1, tone: "primary" },
      ],
      edges: [
        { from: "in", to: "state", label: "dedup" },
        { from: "state", to: "worker", label: "dispatch" },
        { from: "worker", to: "egress", label: "commit", tone: "accent" },
        { from: "worker", to: "dlq", label: "max retries", tone: "warning" },
        { from: "egress", to: "obs", label: "metric", tone: "accent" },
        { from: "dlq", to: "obs", label: "alert" },
      ],
    },
    coreCapabilities: [
      "Idempotent event and webhook ingestion preventing duplicate processing",
      "Explicit finite-state workflows persisted across restarts",
      "Automated retry backoff and operator-controlled dead-letter replay",
      "End-to-end telemetry spanning latency, failures, and exception rates",
    ],
    governanceControls: [
      "Every state transition logged with actor/system origin",
      "Rate-limited downstream writes protecting legacy internal ERPs",
      "Human confirmation checkpoints before irreversible external mutations",
    ],
    integrationRequirements: [
      "Available as RATVIC engineering engagement: custom adapter design for ERP, WMS, TMS, and internal microservices",
      "Supports PostgreSQL, Redis, REST/GraphQL APIs, and webhook consumers",
    ],
    deliverables: [
      "Workflow state-machine blueprint and failure-mode analysis",
      "Production Java 21 / Rust / TypeScript orchestration services",
      "Operator exception & replay dashboard",
    ],
    relatedServices: [
      { slug: "business-process-automation", title: "Business Process Automation", summary: "Workflow design and SLA exception handling." },
      { slug: "software-engineering", title: "Software Engineering", summary: "Production backend and full-stack delivery." },
      { slug: "artificial-intelligence", title: "Artificial Intelligence", summary: "Controlled classification and extraction steps." },
    ],
  },
];

export const INDUSTRY_EXTENSIONS: Record<string, IndustryExtensionSpec> = {
  manufacturing: {
    slug: "manufacturing",
    label: "DISCRETE & PROCESS MANUFACTURING",
    architectureApproach:
      "Connects procurement, receiving docks (GRNs), and accounts payable around deterministic 3-way matching and supplier quality certificate validation before vendor payments or ERP ledger postings occur.",
    diagram: {
      id: "ind-mfg",
      title: "MANUFACTURING PROCUREMENT & GRN WORKFLOW",
      subtitle: "Purchase Order + Dock GRN + Supplier Invoice → Rust 3-Way Match → Plant Exception & AP Approval",
      statusTag: "SECTOR BLUEPRINT",
      columns: 4,
      nodes: [
        { id: "po", label: "PO & GRN Receipt", sublabel: "Receiving Quantity", col: 0, row: 0 },
        { id: "sup", label: "Supplier Invoice", sublabel: "Line Items + QA Cert", col: 1, row: 0, tone: "primary" },
        { id: "match", label: "3-Way Rust Match", sublabel: "Price, Qty & Tax", col: 2, row: 0, tone: "accent" },
        { id: "pay", label: "AP Payment Release", sublabel: "Finance Approval", col: 3, row: 0 },
        { id: "hold", label: "Plant Variance Hold", sublabel: "Short Ship / Drift", col: 2, row: 1, tone: "warning" },
      ],
      edges: [
        { from: "po", to: "sup", label: "pair" },
        { from: "sup", to: "match", label: "normalize" },
        { from: "match", to: "pay", label: "exact match", tone: "accent" },
        { from: "match", to: "hold", label: "short/over", tone: "warning" },
        { from: "hold", to: "pay", label: "override" },
      ],
    },
    relevantCapabilities: [
      "Deterministic 3-way PO ↔ GRN ↔ Supplier Invoice matching",
      "Line-item price and quantity variance tolerances per SKU",
      "Supplier mill/test certificate text extraction & archival",
      "Role-based plant and finance approval routing",
    ],
    deliverables: [
      "Procurement reconciliation pipeline & variance tolerance ruleset",
      "GRN-to-invoice discrepancy workbench",
      "Custom ERP/MES integration specification",
    ],
    relatedServices: [
      { slug: "document-intelligence", title: "Document Intelligence" },
      { slug: "business-process-automation", title: "Business Process Automation" },
      { slug: "ai-integration", title: "AI Integration" },
    ],
    relatedSolutions: [
      { slug: "invoice-po-reconciliation", title: "Invoice & PO Reconciliation" },
      { slug: "approval-workflows", title: "Approval Workflows" },
    ],
  },
  "export-supply-chain": {
    slug: "export-supply-chain",
    label: "GLOBAL TRADE & EXPORT COMPLIANCE",
    architectureApproach:
      "Assembles commercial invoices, packing lists, and shipping documentation into a unified verification gate checking HS codes, container weights, and totals prior to customs broker submission.",
    diagram: {
      id: "ind-exp",
      title: "PRE-CUSTOMS EXPORT DOCUMENT VERIFICATION FLOW",
      subtitle: "Commercial Invoice + Packing List + Shipping Draft → Cross-Doc Parity Check → Broker Sign-Off",
      statusTag: "CONCEPT + REFERENCE",
      columns: 4,
      nodes: [
        { id: "ci", label: "Commercial Invoice", sublabel: "Values & Incoterms", col: 0, row: 0 },
        { id: "pl", label: "Packing List & BL", sublabel: "Weights & Cartons", col: 1, row: 0, tone: "primary" },
        { id: "chk", label: "Cross-Doc Audit", sublabel: "HS Code & Weight Parity", col: 2, row: 0, tone: "accent" },
        { id: "brk", label: "Broker Handoff", sublabel: "Verified Shipment Set", col: 3, row: 0 },
        { id: "flg", label: "Discrepancy Alert", sublabel: "Pre-Filing Correction", col: 2, row: 1, tone: "warning" },
      ],
      edges: [
        { from: "ci", to: "pl", label: "packet" },
        { from: "pl", to: "chk", label: "extract" },
        { from: "chk", to: "brk", label: "parity ok", tone: "accent" },
        { from: "chk", to: "flg", label: "mismatch", tone: "warning" },
        { from: "flg", to: "brk", label: "resolved" },
      ],
    },
    relevantCapabilities: [
      "Commercial invoice vs packing list quantity and weight parity checks",
      "HS code format validation and commodity table cross-checking",
      "Immutable pre-filing shipment packet checklist & broker handoff",
      "Freight surcharge audit hooks for export lanes",
    ],
    deliverables: [
      "Export document extraction & parity rules engine",
      "Pre-customs discrepancy dashboard",
      "Customs broker verification export packet",
    ],
    relatedServices: [
      { slug: "document-intelligence", title: "Document Intelligence" },
      { slug: "artificial-intelligence", title: "Artificial Intelligence" },
      { slug: "ai-governance-operations", title: "AI Governance & Operations" },
    ],
    relatedSolutions: [
      { slug: "document-processing", title: "Document Processing" },
      { slug: "enterprise-workflow-automation", title: "Enterprise Workflow Automation" },
    ],
  },
  "financial-operations": {
    slug: "financial-operations",
    label: "ACCOUNTS PAYABLE & CONTROLLER OPS",
    architectureApproach:
      "Enforces strict fixed-point decimal invoice verification, withholding and GST tax checks, and segregated dual-control approvals so AI assists extraction while humans own every financial commitment.",
    diagram: {
      id: "ind-fin",
      title: "ACCOUNTS PAYABLE VERIFICATION & APPROVAL LEDGER",
      subtitle: "Vendor Invoice → Decimal Tax & Line Check → Segregation-of-Duties Queue → Immutable Audit Trail",
      statusTag: "IMPLEMENTED CORE",
      columns: 4,
      nodes: [
        { id: "ap", label: "AP Invoice Intake", sublabel: "Multi-Currency PDF", col: 0, row: 0 },
        { id: "dec", label: "Rust Decimal Check", sublabel: "Zero Float Drift", col: 1, row: 0, tone: "accent" },
        { id: "tax", label: "Tax & Tolerance Gate", sublabel: "GST / WHT Rules", col: 2, row: 0, tone: "primary" },
        { id: "ctrl", label: "Controller Ledger", sublabel: "Signed Release + SHA", col: 3, row: 0 },
        { id: "exc", label: "Threshold Exception", sublabel: "Dual-Control Queue", col: 2, row: 1, tone: "warning" },
      ],
      edges: [
        { from: "ap", to: "dec", label: "normalize" },
        { from: "dec", to: "tax", label: "exact lines", tone: "accent" },
        { from: "tax", to: "ctrl", label: "pass", tone: "accent" },
        { from: "tax", to: "exc", label: "tax/price delta", tone: "warning" },
        { from: "exc", to: "ctrl", label: "approved" },
      ],
    },
    relevantCapabilities: [
      "Fixed-point decimal invoice-to-PO reconciliation with zero floating-point drift",
      "Tax rate and surcharge tolerance checks prior to ledger posting",
      "Segregation-of-duties approval queues and signed SHA-256 digests",
      "Audit-ready exception and decision exports",
    ],
    deliverables: [
      "Deterministic AP verification engine & approval queue",
      "Tax and tolerance configuration matrix",
      "Compliance-ready immutable audit log schema",
    ],
    relatedServices: [
      { slug: "software-engineering", title: "Software Engineering" },
      { slug: "ai-governance-operations", title: "AI Governance & Operations" },
      { slug: "business-process-automation", title: "Business Process Automation" },
    ],
    relatedSolutions: [
      { slug: "invoice-po-reconciliation", title: "Invoice & PO Reconciliation" },
      { slug: "approval-workflows", title: "Approval Workflows" },
    ],
  },
  logistics: {
    slug: "logistics",
    label: "FREIGHT AUDIT & CARRIER OPERATIONS",
    architectureApproach:
      "Parses carrier freight invoices and waybills, reconciles base lane charges and detention/fuel surcharges against contracted carrier rate cards, and routes disputed charges cleanly.",
    diagram: {
      id: "ind-log",
      title: "CARRIER FREIGHT BILL VS RATE-CARD AUDIT",
      subtitle: "Freight Invoice + Waybill → Rate Card Comparison → Accessorial & Duplicate Check → Dispute Packet",
      statusTag: "SECTOR BLUEPRINT",
      columns: 4,
      nodes: [
        { id: "inv", label: "Carrier Freight Bill", sublabel: "Waybill & Surcharges", col: 0, row: 0 },
        { id: "rc", label: "Contract Rate Card", sublabel: "Lane & Fuel Tables", col: 1, row: 0, tone: "primary" },
        { id: "aud", label: "Deterministic Audit", sublabel: "Rate + Duplicate Check", col: 2, row: 0, tone: "accent" },
        { id: "settle", label: "Approved Settlement", sublabel: "ERP Cost Allocation", col: 3, row: 0 },
        { id: "disp", label: "Carrier Dispute Queue", sublabel: "Overcharge Flagged", col: 2, row: 1, tone: "warning" },
      ],
      edges: [
        { from: "inv", to: "rc", label: "match lane" },
        { from: "rc", to: "aud", label: "decimal", tone: "accent" },
        { from: "aud", to: "settle", label: "verified", tone: "accent" },
        { from: "aud", to: "disp", label: "overbill", tone: "warning" },
        { from: "disp", to: "settle", label: "adjusted" },
      ],
    },
    relevantCapabilities: [
      "Freight bill line extraction across detention, demurrage, and fuel surcharges",
      "Deterministic lane rate-card comparison and duplicate waybill detection",
      "Carrier dispute documentation assembly with variance breakdowns",
      "Custom TMS/accounting adapter engineering",
    ],
    deliverables: [
      "Carrier rate-card canonical schema and comparator",
      "Freight exception & dispute management queue",
      "Integration design for internal TMS/ERP endpoints",
    ],
    relatedServices: [
      { slug: "document-intelligence", title: "Document Intelligence" },
      { slug: "business-process-automation", title: "Business Process Automation" },
      { slug: "ai-integration", title: "AI Integration" },
    ],
    relatedSolutions: [
      { slug: "invoice-po-reconciliation", title: "Invoice & PO Reconciliation" },
      { slug: "document-processing", title: "Document Processing" },
    ],
  },
  "professional-services": {
    slug: "professional-services",
    label: "CLIENT DELIVERY & SOW GOVERNANCE",
    architectureApproach:
      "Links Statements of Work, contracted milestone schedules, and subcontractor billing against budget caps and documented client sign-off before invoicing or payout release.",
    diagram: {
      id: "ind-ps",
      title: "SOW MILESTONE & VENDOR CAP VERIFICATION FLOW",
      subtitle: "Contract SOW + Vendor Bills → Milestone & Rate Cap Check → Partner Sign-Off → Operational Reporting",
      statusTag: "SECTOR BLUEPRINT",
      columns: 4,
      nodes: [
        { id: "sow", label: "Contract & SOW", sublabel: "Rates & Caps", col: 0, row: 0 },
        { id: "bill", label: "Vendor / Milestone Bill", sublabel: "Deliverable Evidence", col: 1, row: 0, tone: "primary" },
        { id: "cap", label: "Cap & Scope Verifier", sublabel: "Decimal Budget Check", col: 2, row: 0, tone: "accent" },
        { id: "rep", label: "Ops & Audit Report", sublabel: "Signed Sign-Off", col: 3, row: 0 },
        { id: "ovr", label: "Cap Breach Gate", sublabel: "Engagement Lead", col: 2, row: 1, tone: "warning" },
      ],
      edges: [
        { from: "sow", to: "bill", label: "link" },
        { from: "bill", to: "cap", label: "evaluate" },
        { from: "cap", to: "rep", label: "approved", tone: "accent" },
        { from: "cap", to: "ovr", label: "over cap", tone: "warning" },
        { from: "ovr", to: "rep", label: "sign-off" },
      ],
    },
    relevantCapabilities: [
      "SOW rate-card and remaining budget cap verification on vendor invoices",
      "Deliverable milestone sign-off tracking with immutable audit trails",
      "Engagement-scoped access controls isolating client documents",
      "Automated weekly operational and utilization reporting",
    ],
    deliverables: [
      "SOW milestone & cap validation service",
      "Subcontractor invoice approval workflow",
      "Operational telemetry & engagement reporting views",
    ],
    relatedServices: [
      { slug: "software-engineering", title: "Software Engineering" },
      { slug: "business-process-automation", title: "Business Process Automation" },
      { slug: "ai-governance-operations", title: "AI Governance & Operations" },
    ],
    relatedSolutions: [
      { slug: "approval-workflows", title: "Approval Workflows" },
      { slug: "enterprise-workflow-automation", title: "Enterprise Workflow Automation" },
    ],
  },
};
