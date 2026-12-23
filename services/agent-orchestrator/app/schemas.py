# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class LineItemInput:
    sku: str
    description: str
    quantity: str
    unit_price: str


@dataclass
class VerifiedDocumentInput:
    document_id: str
    document_type: str
    document_number: str
    vendor_name: str
    currency: str
    total_amount: str
    tax_total: str
    extraction_status: str
    malware_scan_status: str
    deleted: bool = False
    line_items: list[dict[str, Any]] = field(default_factory=list)
    page_spans: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class PolicyContextInput:
    agent_id: str
    agent_status: str
    allowed_tools: list[str]
    require_human_approval: bool = True
    max_spend_per_run_usd: str = "25.00"
    litellm_model: str = ""
    litellm_enabled: bool = False


@dataclass
class ReconciliationVerdictInput:
    reconciliation_run_id: str
    decision: str
    execution_mode: str
    po_grand_total: str
    invoice_grand_total: str
    total_variance: str
    exceptions: list[str] = field(default_factory=list)
    line_comparisons: list[dict[str, Any]] = field(default_factory=list)
    audit_digest_sha256: str = ""


@dataclass
class OrchestrationRunInput:
    workflow_run_id: str
    organization_id: str
    idempotency_key: str
    workflow_version: str
    purchase_order: VerifiedDocumentInput
    invoice: VerifiedDocumentInput
    policy: PolicyContextInput
    deterministic_verdict: ReconciliationVerdictInput | None = None
