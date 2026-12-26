// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type { ArticleItem } from "../types/api";

export interface ArticleAeoWorkflowStep {
  stage: string;
  detail: string;
}

export interface ArticleAeoFaq {
  id: string;
  title: string;
  content: string;
}

export interface ArticleAeoGuide {
  slug: string;
  question: string;
  directAnswer: string;
  workflowTitle: string;
  workflowScenario: string;
  workflowSteps: ArticleAeoWorkflowStep[];
  benefits: string[];
  limitations: string[];
  faqs: ArticleAeoFaq[];
  relatedLinks: { to: string; label: string; tag: string }[];
  ctaLabel: string;
  ctaTo: string;
}

export const NEW_GEO_AEO_ARTICLES: ArticleItem[] = [
  {
    id: "art-4",
    slug: "invoice-and-purchase-order-reconciliation-guide",
    title: "Invoice and Purchase Order Reconciliation: Deterministic Architecture Guide",
    category: "Operations",
    excerpt:
      "How automated invoice-to-PO reconciliation pairs schema-bounded document extraction with fixed-point decimal rules and human exception queues.",
    bodyMarkdown:
      "## The Reconciliation Problem\n\nAccounts payable teams manually cross-check PDF vendor invoices against ERP purchase orders across line quantities, unit prices, HSN/tax codes, and freight surcharges. Manual spreadsheets miss silent penny drift, duplicate billing across partial shipments, and unapproved charges.\n\n## Separation of Extraction and Matching\n\nReliable automation splits document parsing from arithmetic verification. A parser extracts header fields and SKU line tables into a strict JSON schema, while a deterministic matching engine normalizes SKUs and evaluates tolerances in fixed-point decimal math (`rust_decimal`).\n\n## Controlled Posting Outcomes\n\nLines within configured price and quantity tolerance bands yield `AUTO_APPROVE` candidates backed by a SHA-256 digest of inputs and outputs. Any missing PO line, surcharge variance, or tax delta moves into `HOLD_FOR_HUMAN_APPROVAL` for controller review before ERP release.",
    authorName: "RATVIC Applied Systems",
    authorRole: "Financial Operations Engineering",
    readTimeMinutes: 8,
    publishedDate: "2026-12-08",
    imagePath: "/assets/images/solution-reconciliation-photo.webp",
  },
  {
    id: "art-5",
    slug: "manufacturing-procurement-and-plant-automation",
    title: "Manufacturing Automation: Connecting Procurement, Quality Docs, and ERP Approvals",
    category: "Operations",
    excerpt:
      "Replacing manual email follow-ups across plant POs, mill test certificates, goods receipts, and supplier invoices with verifiable workflow gates.",
    bodyMarkdown:
      "## Operational Friction on the Plant Floor\n\nManufacturing plants run on high-SKU purchase orders, split deliveries, and strict material compliance records. When receiving teams log goods receipts in one tool and suppliers email PDF invoices and test certificates separately, bottlenecks compound before month-end close.\n\n## Event-Driven Procurement Workflows\n\nManufacturing automation connects ERP purchase order baselines, warehouse GRN counts, and incoming supplier packets through transactional state machines. Each received shipment triggers automated checks on quantity bounds, unit-of-measure conversions, and mandatory certificate presence.\n\n## Measurable Governance Boundaries\n\nInstead of allowing bots to modify ERP master data directly, plant buyers receive prioritized exception queues showing exact variances by SKU, keeping financial commitment under authorized role-based sign-off.",
    authorName: "RATVIC Industrial Practice",
    authorRole: "Manufacturing Automation",
    readTimeMinutes: 7,
    publishedDate: "2026-12-09",
    imagePath: "/assets/images/industry-manufacturing-photo.webp",
  },
  {
    id: "art-6",
    slug: "document-intelligence-extraction-and-validation",
    title: "Document Intelligence: Schema-Bounded Extraction and Arithmetic Validation for Enterprise PDFs",
    category: "Architecture",
    excerpt:
      "Why OCR and vision models alone are insufficient for operational PDFs—and how checksum validation prevents silent extraction errors.",
    bodyMarkdown:
      "## Beyond Optical Character Recognition\n\nMulti-page commercial invoices, packing lists, and carrier rate schedules vary wildly in layout, column wrapping, and tax formatting. Standard OCR outputs raw text streams that still break brittle regex scripts whenever a supplier adjusts table spacing.\n\n## Schema-Bounded Parsing and Arithmetic Cross-Checks\n\nEffective document intelligence pairs layout-aware extraction with a typed canonical JSON contract. Every extracted table row must satisfy arithmetic invariants: unit price multiplied by billed quantity equals line subtotal, and summed lines equal header totals within currency precision.\n\n## Quarantine Before Downstream Sync\n\nDocuments that fail checksum validation or contain illegible scanned regions never trigger automated ERP updates. They route immediately to an operator verification pane displaying the original PDF alongside highlighted field deltas.",
    authorName: "RATVIC Architecture Group",
    authorRole: "Document Pipeline Engineering",
    readTimeMinutes: 7,
    publishedDate: "2026-12-10",
    imagePath: "/assets/images/service-documents-photo.webp",
  },
  {
    id: "art-7",
    slug: "export-and-supply-chain-documentation-automation",
    title: "Export and Supply-Chain Automation: Pre-Customs Document Parity and Shipment Gates",
    category: "Operations",
    excerpt:
      "Validating commercial invoices, packing lists, bills of lading, and HS codes across multi-tier shipments before broker submission.",
    bodyMarkdown:
      "## Why Customs Delays Happen\n\nExport shipments stall at port clearance when net weights on a packing list disagree with container totals on a bill of lading, or when commercial invoice HS codes drift from approved product masters. Catching mismatches after customs filing triggers demurrages and manual amendments.\n\n## Canonical Shipment Verification\n\nSupply-chain automation aggregates every shipment packet into a shared data model. Deterministic cross-document assertions verify gross-to-net weight hierarchy, carton counts, Incoterms, currency codes, and consignee details across all files simultaneously.\n\n## Structured Exception Handoff\n\nWhen documents diverge, coordinators inspect an itemized mismatch checklist with direct document references rather than manually comparing four PDF tabs prior to EDI broker handoff.",
    authorName: "RATVIC Supply Chain Engineering",
    authorRole: "Trade & Logistics Architecture",
    readTimeMinutes: 7,
    publishedDate: "2026-12-11",
    imagePath: "/assets/images/industry-supply-chain-photo.webp",
  },
  {
    id: "art-8",
    slug: "human-approval-workflows-and-ai-audit-trails",
    title: "Human Approval Workflows and Cryptographic AI Audit Trails in Finance Operations",
    category: "Security",
    excerpt:
      "Designing policy thresholds, segregation of duties, and SHA-256 verification digests so automated pipelines remain auditable.",
    bodyMarkdown:
      "## The Accountability Gap in Autonomous Tools\n\nGiving an AI agent direct write access to ERP ledgers or payment releases violates enterprise segregation-of-duties controls. Finance controllers and internal auditors require repeatable proof of what data entered a decision, which rule fired, and who approved an override.\n\n## Policy Gates and Explicit Escalation\n\nGoverned approval workflows insert a typed policy engine between proposed outputs and state transitions. Exact-tolerance matches log their rule inputs cleanly, while any policy breach forces `HOLD_FOR_HUMAN_APPROVAL` with role-verified sign-off.\n\n## Tamper-Evident Audit Records\n\nEach evaluation hashes normalized inputs, line-level findings, verdict, actor identity, and timestamp into a SHA-256 audit digest stored in tenant-isolated PostgreSQL tables.",
    authorName: "RATVIC Security Engineering",
    authorRole: "AI Governance & Compliance",
    readTimeMinutes: 6,
    publishedDate: "2026-12-12",
    imagePath: "/assets/images/service-bpa-photo.webp",
  },
];

export const ARTICLE_AEO_GUIDES: Record<string, ArticleAeoGuide> = {
  "invoice-and-purchase-order-reconciliation-guide": {
    slug: "invoice-and-purchase-order-reconciliation-guide",
    question: "How does automated Invoice and Purchase Order reconciliation avoid AI math mistakes?",
    directAnswer:
      "Automated invoice-to-PO reconciliation separates unstructured extraction from arithmetic checking: AI normalizes vendor PDF lines into typed JSON, while deterministic fixed-point decimal rules compare unit prices, quantities, and tax lines against the purchase order and route variances to human approvers.",
    workflowTitle: "Worked Example: Multi-Line Industrial Invoice Reconciliation",
    workflowScenario:
      "An AP team receives PDF invoice INV-99813 against PO-2026-1042 with two SKU lines and a 0.50% configured price tolerance.",
    workflowSteps: [
      { stage: "1. Ingestion", detail: "PO baseline is loaded from ERP; vendor PDF invoice is hashed and stored under organization isolation." },
      { stage: "2. Extraction", detail: "Parser outputs structured JSON for `CABLE-SHLD` (qty 240, INR 140.00) and `SENSOR-TX9` (qty 25, INR 3,890.00)." },
      { stage: "3. Deterministic Match", detail: "Rust `rust_decimal` engine checks `SENSOR-TX9` against PO unit price INR 3,700.00 (+5.14% variance) plus tax delta." },
      { stage: "4. Exception Gate", detail: "Decision emits `HOLD_FOR_HUMAN_APPROVAL`, blocks auto-posting, and creates a SHA-256 signed variance record." },
    ],
    benefits: [
      "Eliminates binary floating-point rounding drift across multi-line tax and currency totals.",
      "Detects hidden freight surcharges and unapproved SKUs before ERP voucher entry.",
      "Generates an inspectable SHA-256 audit trail linking invoice, PO, and controller decision.",
    ],
    limitations: [
      "Severely degraded or handwritten scans below OCR confidence still require manual line entry in quarantine.",
      "Tolerance bands and tax code mappings must be configured per entity or supplier category before rollout.",
    ],
    faqs: [
      {
        id: "faq-inv-1",
        title: "What is the difference between 2-way and 3-way invoice matching?",
        content:
          "Two-way matching compares the supplier invoice against the purchase order. Three-way matching adds the warehouse Goods Receipt Note (GRN) so invoices are only approved for quantities physically received.",
      },
      {
        id: "faq-inv-2",
        title: "Does an LLM compute final invoice totals or variances?",
        content:
          "No. Language models extract candidate fields into JSON, while all multiplication, summation, tax validation, and tolerance evaluation run in fixed-point decimal Rust code.",
      },
      {
        id: "faq-inv-3",
        title: "Can exceptions be overridden by authorized finance controllers?",
        content:
          "Yes. Flagged variances move to a role-gated approval queue where an authorized controller can approve with reason notes or reject back to the vendor.",
      },
    ],
    relatedLinks: [
      { to: "/solutions/invoice-po-reconciliation", label: "Invoice & PO Reconciliation Solution", tag: "SOLUTION" },
      { to: "/services/document-intelligence", label: "Document Intelligence Service", tag: "SERVICE" },
      { to: "/services/ai-governance-operations", label: "AI Governance & Operations", tag: "SERVICE" },
    ],
    ctaLabel: "Try Live Reconciliation Sandbox",
    ctaTo: "/solutions/invoice-po-reconciliation",
  },
  "three-way-matching-in-manufacturing-erp": {
    slug: "three-way-matching-in-manufacturing-erp",
    question: "How should high-SKU manufacturers design three-way matching for partial deliveries?",
    directAnswer:
      "Three-way matching in manufacturing compares Purchase Order terms, Goods Receipt Note (GRN) quantities, and supplier invoice lines at canonical SKU granularity, adjusting open balances across split deliveries and holding price or quantity overages for human sign-off.",
    workflowTitle: "Worked Example: Split Delivery Three-Way Match",
    workflowScenario:
      "PO-4401 orders 1,000 fasteners; Warehouse logs two GRNs (600 + 400 units), and supplier sends two invoices with a split freight charge.",
    workflowSteps: [
      { stage: "1. GRN Aggregation", detail: "Open PO balance tracks cumulative received quantity across partial GRN receipts rather than rejecting partial shipments." },
      { stage: "2. UoM & SKU Normalization", detail: "Supplier pack descriptions normalize to ERP SKU base units before unit-price math runs." },
      { stage: "3. Three-Way Comparison", detail: "Billed qty <= Cumulative GRN qty minus previously billed qty; unit price evaluated against PO tolerance band." },
      { stage: "4. Surcharge Check", detail: "Uncontracted freight line triggers `MISSING_PO_LINE` exception for buyer approval." },
    ],
    benefits: [
      "Prevents double-billing across overlapping partial shipments on long-running blankets.",
      "Reduces false positives from unit-of-measure mismatches (e.g., boxes vs individual pieces).",
      "Keeps ERP goods-received-not-invoiced (GRNI) accruals aligned cleanly.",
    ],
    limitations: [
      "Requires timely warehouse GRN entry; unlogged receipts keep legitimate supplier invoices on hold.",
      "Custom UoM conversion ratios must exist in ERP master tables or canonical SKU mappings.",
    ],
    faqs: [
      {
        id: "faq-3way-1",
        title: "How are partial deliveries handled in three-way matching?",
        content:
          "Each invoice line validates against cumulative received GRN quantity minus previously invoiced quantity on the same PO line, allowing valid staged billing without exceeding the PO limit.",
      },
      {
        id: "faq-3way-2",
        title: "What triggers a MISSING_PO_LINE exception?",
        content:
          "Any billed charge—such as unapproved tooling, detention, or freight surcharges—whose SKU or charge code does not appear on the approved Purchase Order.",
      },
    ],
    relatedLinks: [
      { to: "/industries/manufacturing", label: "Manufacturing Automation Blueprint", tag: "INDUSTRY" },
      { to: "/solutions/invoice-po-reconciliation", label: "Interactive Reconciliation Engine", tag: "SOLUTION" },
      { to: "/services/ai-integration", label: "ERP & API Integration Adapters", tag: "SERVICE" },
    ],
    ctaLabel: "Book a Manufacturing Scoping Session",
    ctaTo: "/book-consultation",
  },
  "manufacturing-procurement-and-plant-automation": {
    slug: "manufacturing-procurement-and-plant-automation",
    question: "Which manufacturing back-office processes benefit most from governed automation?",
    directAnswer:
      "Plant procurement matching, supplier test-certificate verification, GRN-to-invoice reconciliation, and multi-stage capex/opex approvals benefit most because they combine unstructured supplier PDFs with rigid ERP validation and compliance rules.",
    workflowTitle: "Worked Example: Plant Procurement & Quality Packet Gate",
    workflowScenario:
      "Incoming raw material shipment requires matching mill test certificate chemical bounds against PO spec prior to GRN release.",
    workflowSteps: [
      { stage: "1. Packet Capture", detail: "Supplier uploads commercial invoice, packing list, and mill certificate against active PO reference." },
      { stage: "2. Schema Extraction", detail: "Batch heat numbers, tensile figures, and line quantities are normalized into typed JSON." },
      { stage: "3. Spec & Price Gate", detail: "Deterministic rules check heat numbers against packing list and material metrics against spec tolerances." },
      { stage: "4. Plant QA & Finance Sign-Off", detail: "QA approves material release while AP approves matched invoice vouchers." },
    ],
    benefits: [
      "Cuts manual document chasing between stores, QA, and plant finance.",
      "Creates linked audit traceability from PO requisition through incoming QC and AP voucher.",
      "Operates cleanly alongside SAP, Oracle, NetSuite, or custom plant ERPs via typed adapters.",
    ],
    limitations: [
      "Legacy plant scanners producing skewed low-DPI PDFs need pre-flight quality checks.",
      "Shop-floor physical machine telemetry is out of scope of administrative ERP adapters unless exposed via MES APIs.",
    ],
    faqs: [
      {
        id: "faq-mfg-1",
        title: "Do we have to replace our existing manufacturing ERP to automate procurement?",
        content:
          "No. RATVIC connects to your existing ERP via idempotent REST, webhook, or scheduled staging adapters while acting as an inspectable pre-posting verification layer.",
      },
      {
        id: "faq-mfg-2",
        title: "Can mill certificates and packing lists be validated automatically?",
        content:
          "Structured values like batch numbers, quantities, weights, and spec bounds can be extracted and cross-checked against tolerances, flagging missing or out-of-range attributes for QA review.",
      },
    ],
    relatedLinks: [
      { to: "/industries/manufacturing", label: "Manufacturing Sector Page", tag: "INDUSTRY" },
      { to: "/services/business-process-automation", label: "Business Process Automation", tag: "SERVICE" },
      { to: "/services/document-intelligence", label: "Document Intelligence", tag: "SERVICE" },
    ],
    ctaLabel: "Discuss Plant Integration",
    ctaTo: "/contact",
  },
  "document-intelligence-extraction-and-validation": {
    slug: "document-intelligence-extraction-and-validation",
    question: "How can teams trust AI document extraction on complex multi-page financial PDFs?",
    directAnswer:
      "Teams verify AI extraction using schema-constrained outputs paired with deterministic cross-checks: every extracted table must balance mathematically (`qty * rate = line total`, `sum(lines) + tax = grand total`), quarantining mismatched pages for human verification.",
    workflowTitle: "Worked Example: Multi-Page Invoice Extraction Pipeline",
    workflowScenario:
      "A 12-page freight and component invoice spans broken table headers across pages with mixed CGST/SGST and IGST columns.",
    workflowSteps: [
      { stage: "1. Layout Segmentation", detail: "Document pipeline detects header metadata, continuation tables, and tax summary boxes per page." },
      { stage: "2. Schema Enforcement", detail: "Model output validates against JSON Schema rejecting missing currencies, negative quantities, or malformed dates." },
      { stage: "3. Checksum Verification", detail: "Deterministic engine verifies every line total and tax band arithmetic invariant." },
      { stage: "4. Quarantine UI", detail: "Unbalanced totals pause downstream ERP sync with highlighted fields for 1-click operator correction." },
    ],
    benefits: [
      "Adapts across hundreds of vendor invoice templates without writing custom regex per supplier.",
      "Prevents silent OCR digit errors (e.g., `8` read as `3`) from entering accounting ledgers.",
      "Preserves side-by-side audit lineage between raw PDF bytes and normalized fields.",
    ],
    limitations: [
      "Heavily stamped or low-contrast faxes trigger higher quarantine rates requiring manual review.",
      "Novel document categories require an initial schema definition before production routing.",
    ],
    faqs: [
      {
        id: "faq-doc-1",
        title: "What happens when PDF line totals do not equal the extracted invoice total?",
        content:
          "The arithmetic checksum gate rejects automated approval and places the document in an operator quarantine queue showing exact line vs header discrepancies.",
      },
      {
        id: "faq-doc-2",
        title: "Which file formats are supported in extraction pipelines?",
        content:
          "Standard digital PDFs, multi-page scanned PDFs, PNG, and JPG attachments with strict mime-type and size validation.",
      },
    ],
    relatedLinks: [
      { to: "/services/document-intelligence", label: "Document Intelligence Practice", tag: "SERVICE" },
      { to: "/solutions/document-processing", label: "Document Processing Solution", tag: "SOLUTION" },
      { to: "/services/artificial-intelligence", label: "Applied Artificial Intelligence", tag: "SERVICE" },
    ],
    ctaLabel: "Explore Document Processing",
    ctaTo: "/solutions/document-processing",
  },
  "export-and-supply-chain-documentation-automation": {
    slug: "export-and-supply-chain-documentation-automation",
    question: "How does automated export documentation prevent customs clearance delays?",
    directAnswer:
      "Export automation cross-validates commercial invoices, packing lists, certificates of origin, and draft bills of lading inside a single shipment model—catching carton, net/gross weight, HS code, and currency mismatches before customs broker filing.",
    workflowTitle: "Worked Example: Pre-Customs Shipment Parity Gate",
    workflowScenario:
      "An export shipment containing 42 cartons across 6 SKUs prepares commercial invoice, packing list, and shipping instruction PDFs.",
    workflowSteps: [
      { stage: "1. Packet Assembly", detail: "All documents tied to the container/booking reference are ingested into one canonical shipment record." },
      { stage: "2. Cross-Document Diff", detail: "Automated assertions compare SKU quantities, net vs gross weights, and HS tariff codes across every file." },
      { stage: "3. Trade Compliance Rules", detail: "Checks verify declared Incoterms, currency consistency, and consignee tax IDs." },
      { stage: "4. Broker Release", detail: "Export desk clears flagged discrepancies before transmitting finalized EDI files to customs brokers." },
    ],
    benefits: [
      "Reduces preventable port detention charges triggered by post-filing manifest amendments.",
      "Eliminates tedious eye-ball comparison across multi-page PDF tabs.",
      "Maintains a clear revision trail across draft and final export document versions.",
    ],
    limitations: [
      "Customs broker filings and government portal submissions remain authorized human steps.",
      "Country-specific tariff rules require periodic maintenance when trade schedules update.",
    ],
    faqs: [
      {
        id: "faq-exp-1",
        title: "Which discrepancies cause most export customs holds?",
        content:
          "Mismatching gross/net weights between packing lists and bills of lading, inconsistent HS tariff classifications, and invoice total rounding mismatches across currencies.",
      },
      {
        id: "faq-exp-2",
        title: "Does the automation submit documents directly to customs portals?",
        content:
          "No. It operates as an internal pre-flight parity and compliance gate before your logistics coordinator or licensed broker files customs declarations.",
      },
    ],
    relatedLinks: [
      { to: "/industries/export-supply-chain", label: "Export & Supply Chain Architecture", tag: "INDUSTRY" },
      { to: "/case-studies/export-shipment-packet-verification", label: "Export Packet Concept Blueprint", tag: "BLUEPRINT" },
      { to: "/services/document-intelligence", label: "Document Intelligence Service", tag: "SERVICE" },
    ],
    ctaLabel: "Scope Export Workflow",
    ctaTo: "/book-consultation",
  },
  "human-approval-workflows-and-ai-audit-trails": {
    slug: "human-approval-workflows-and-ai-audit-trails",
    question: "How do human-in-the-loop approvals and SHA-256 audit trails govern enterprise AI?",
    directAnswer:
      "Human-in-the-loop governance enforces deterministic policy thresholds between AI outputs and system writes: low-risk items log verifiable proof, while exceptions pause in role-scoped queues requiring authenticated human sign-off backed by SHA-256 audit digests.",
    workflowTitle: "Worked Example: Policy-Gated AI Agent Action",
    workflowScenario:
      "An operational agent proposes updating a vendor tolerance threshold or approving a freight surcharge on an invoice.",
    workflowSteps: [
      { stage: "1. Typed Proposal", detail: "Agent emits a strict JSON action request matching an allowlisted tool schema." },
      { stage: "2. Policy Evaluation", detail: "Backend checks monetary cap, user RBAC role, and tenant isolation (`app.current_org_id`)." },
      { stage: "3. Mandatory Escalation", detail: "High-risk write pauses as `HOLD_FOR_HUMAN_APPROVAL` visible only to authorized Org Owners/Controllers." },
      { stage: "4. SHA-256 Commit", detail: "Approval records actor, timestamp, rationale, and deterministic input/output digest in append-only audit logs." },
    ],
    benefits: [
      "Preserves financial segregation of duties while automating routine data preparation.",
      "Provides internal auditors cryptographic proof tying inputs, rules, and approver identity together.",
      "Prevents prompt-injected instructions from triggering unauthorized ERP or payment mutations.",
    ],
    limitations: [
      "Approval SLAs still depend on approver responsiveness unless secondary escalation rules are defined.",
      "Requires clean RBAC role assignment across corporate SSO or portal accounts.",
    ],
    faqs: [
      {
        id: "faq-gov-1",
        title: "What information goes into a SHA-256 audit digest?",
        content:
          "Normalized input payloads, rule version, tolerance thresholds, calculated line variances, decision verdict, and timestamp—making retrospective payload tampering detectable.",
      },
      {
        id: "faq-gov-2",
        title: "Can an AI agent bypass approval thresholds in emergency runs?",
        content:
          "No. Policy gates execute deterministically on the backend server outside the model context window, so model prompts cannot disable approval holds.",
      },
    ],
    relatedLinks: [
      { to: "/solutions/approval-workflows", label: "Approval Workflows Solution", tag: "SOLUTION" },
      { to: "/services/ai-governance-operations", label: "AI Governance & Operations", tag: "SERVICE" },
      { to: "/services/ai-agent-development", label: "AI Agent Development", tag: "SERVICE" },
    ],
    ctaLabel: "Review Governance Architecture",
    ctaTo: "/solutions/approval-workflows",
  },
  "why-ai-workflows-need-deterministic-verification": {
    slug: "why-ai-workflows-need-deterministic-verification",
    question: "Why should enterprise AI systems separate model extraction from deterministic verification?",
    directAnswer:
      "Large language models are probabilistic text generators unsuitable for exact financial arithmetic or compliance enforcement; enterprise workflows should confine AI to structured extraction while delegating math, tax checks, and policy rules to deterministic code.",
    workflowTitle: "Worked Example: Hybrid AI + Rust Verification Pipeline",
    workflowScenario:
      "Processing vendor invoices cleanly without letting LLM token probabilities determine final payable numbers.",
    workflowSteps: [
      { stage: "1. Probabilistic Parse", detail: "Model maps messy vendor layout into a typed JSON DTO." },
      { stage: "2. Static Contract Check", detail: "Backend validates field presence, currency ISO code, and positive decimals." },
      { stage: "3. Rust Fixed-Point Verify", detail: "Isolated microservice computes line sums, tax deltas, and tolerance flags identically on every replay." },
      { stage: "4. Immutable Decision", detail: "Outputs repeatable verdict plus SHA-256 signature." },
    ],
    benefits: [
      "100% repeatable results when re-running the same canonical payload.",
      "Zero floating-point or token sampling anomalies in financial ledgers.",
      "Full explainability of why an item was held or approved.",
    ],
    limitations: [
      "Requires engineering discipline to maintain typed schemas alongside model prompts.",
      "Deterministic rules cover documented logic; novel business policies must be explicitly encoded.",
    ],
    faqs: [
      {
        id: "faq-det-1",
        title: "Why use Rust instead of Python or JS floats for financial reconciliation?",
        content:
          "Standard IEEE-754 floats introduce binary rounding noise on decimal currencies; Rust with `rust_decimal` gives exact fixed-point arithmetic and predictable memory safety under load.",
      },
    ],
    relatedLinks: [
      { to: "/services/software-engineering", label: "Enterprise Software Engineering", tag: "SERVICE" },
      { to: "/solutions/invoice-po-reconciliation", label: "Invoice & PO Reconciliation", tag: "SOLUTION" },
    ],
    ctaLabel: "Talk to Systems Engineers",
    ctaTo: "/contact",
  },
  "rotating-refresh-tokens-and-httponly-sessions": {
    slug: "rotating-refresh-tokens-and-httponly-sessions",
    question: "Why do RATVIC operational portals avoid browser localStorage for JWT tokens?",
    directAnswer:
      "Storing authentication tokens in browser `localStorage` leaves sessions readable by any injected third-party script or XSS vector; RATVIC uses short-lived HttpOnly, Secure, SameSite cookies paired with SHA-256 hashed rotating refresh token families in PostgreSQL.",
    workflowTitle: "Worked Example: Refresh Token Family Reuse Detection",
    workflowScenario:
      "Protecting authenticated ERP reconciliation sessions against token replay across ratvic.in subdomains.",
    workflowSteps: [
      { stage: "1. Cookie Issuance", detail: "Login issues 15-minute access JWT and opaque refresh token strictly in `HttpOnly; Secure; SameSite` cookies." },
      { stage: "2. Token Rotation", detail: "Every refresh call verifies the SHA-256 token hash, marks the old token used, and issues a successor in the same family." },
      { stage: "3. Reuse Detection", detail: "Presenting a previously rotated token revokes the entire token family immediately." },
      { stage: "4. Audit Logging", detail: "Security event logs timestamp, user ID, and revocation reason for administrator inspection." },
    ],
    benefits: [
      "Inaccessible to JavaScript (`document.cookie` / `localStorage`), shrinking XSS blast radius.",
      "Supports instant session revocation across compromised token chains.",
    ],
    limitations: [
      "Cross-subdomain cookies require strict CORS allowlists and CSRF validation on state-changing requests.",
    ],
    faqs: [
      {
        id: "faq-sec-1",
        title: "Can frontend code read HttpOnly session cookies?",
        content:
          "No. Browsers automatically attach HttpOnly cookies to scoped HTTPS requests without exposing cookie bytes to page JavaScript.",
      },
    ],
    relatedLinks: [
      { to: "/services/ai-governance-operations", label: "AI Governance & Operations", tag: "SERVICE" },
      { to: "/about", label: "RATVIC Security Principles", tag: "COMPANY" },
    ],
    ctaLabel: "Read Security Standards",
    ctaTo: "/about",
  },
};

const AUTHOR_BIOS_BY_NAME: Record<string, string> = {
  "Raviranjan Kumar":
    "Founder of RATVIC, building governed AI agents and verifiable enterprise workflow systems.",
  "RATVIC Applied Systems":
    "RATVIC engineering practice focused on invoice and purchase order reconciliation, fixed-point Rust arithmetic, and ERP integration workflows.",
  "RATVIC Industrial Practice":
    "RATVIC team implementing manufacturing procurement automation, goods receipt verification, and plant operations workflows.",
  "RATVIC Architecture Group":
    "RATVIC systems architecture group designing schema-bounded document intelligence pipelines and verifiable execution boundaries.",
  "RATVIC Supply Chain Engineering":
    "RATVIC engineering practice building pre-customs document parity checks and multi-tier logistics verification workflows.",
  "RATVIC Security Engineering":
    "RATVIC security engineering group responsible for HttpOnly cookie session lifecycles, PostgreSQL RLS tenant isolation, and audit digests.",
  "RATVIC Engineering Team":
    "RATVIC Team building governed AI agents and verifiable enterprise workflow systems for India and global markets.",
};

export interface ResolvedArticleAuthorMeta {
  authorName: string;
  authorRole: string;
  authorBio: string;
  authorType: "Person" | "Organization";
  publishedDate: string;
  updatedDate: string;
}

export function resolveArticleAuthorMeta(article: {
  authorName: string;
  authorRole: string;
  authorBio?: string | null;
  publishedDate: string;
  updatedDate?: string | null;
  updatedAt?: string | null;
}): ResolvedArticleAuthorMeta {
  const authorName = article.authorName?.trim() || "RATVIC Team";
  const authorRole = article.authorRole?.trim() || "Systems Engineering";
  const authorBio =
    article.authorBio?.trim() ||
    AUTHOR_BIOS_BY_NAME[authorName] ||
    "RATVIC Team building governed AI agents and verifiable enterprise workflow systems.";
  const apiUpdated =
    article.updatedAt && /^\d{4}-\d{2}-\d{2}/.test(article.updatedAt)
      ? article.updatedAt.slice(0, 10)
      : undefined;
  const updatedDate = article.updatedDate?.trim() || apiUpdated || article.publishedDate;
  const authorType = authorName === "Raviranjan Kumar" ? "Person" : "Organization";
  return {
    authorName,
    authorRole,
    authorBio,
    authorType,
    publishedDate: article.publishedDate,
    updatedDate,
  };
}
