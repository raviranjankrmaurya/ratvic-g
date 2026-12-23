# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

from app.graph import ReconciliationAgentGraph
from app.langfuse_hooks import sanitize_metadata
from app.schemas import (
    OrchestrationRunInput,
    PolicyContextInput,
    ReconciliationVerdictInput,
    VerifiedDocumentInput,
)


def _sample_input(agent_status: str = "ACTIVE", exceptions: list[str] | None = None) -> OrchestrationRunInput:
    return OrchestrationRunInput(
        workflow_run_id="wf-1",
        organization_id="org-1",
        idempotency_key="idem-1",
        workflow_version="v1",
        purchase_order=VerifiedDocumentInput(
            document_id="po-1",
            document_type="PURCHASE_ORDER",
            document_number="PO-2026-100",
            vendor_name="Acme Precision Ltd",
            currency="INR",
            total_amount="1000.00",
            tax_total="0.00",
            extraction_status="HUMAN_VERIFIED",
            malware_scan_status="CLEAN",
            line_items=[{"sku": "VALVE-1", "description": "Valve", "quantity": 10, "unitPrice": 100}],
            page_spans=[{"page": 1, "charCount": 120}],
        ),
        invoice=VerifiedDocumentInput(
            document_id="inv-1",
            document_type="INVOICE",
            document_number="INV-2026-999",
            vendor_name="Acme Precision Ltd",
            currency="INR",
            total_amount="1050.00" if exceptions else "1000.00",
            tax_total="0.00",
            extraction_status="HUMAN_VERIFIED",
            malware_scan_status="CLEAN",
            line_items=[{"sku": "VALVE-1", "description": "Valve", "quantity": 10, "unitPrice": 105 if exceptions else 100}],
            page_spans=[{"page": 1, "charCount": 140}],
        ),
        policy=PolicyContextInput(
            agent_id="agent-1",
            agent_status=agent_status,
            allowed_tools=["erp_read_po", "reconcile_invoice", "flag_exception"],
            require_human_approval=True,
        ),
        deterministic_verdict=ReconciliationVerdictInput(
            reconciliation_run_id="rec-1",
            decision="HOLD_FOR_HUMAN_APPROVAL" if exceptions else "AUTO_APPROVE",
            execution_mode="RUST_ENGINE",
            po_grand_total="1000.00",
            invoice_grand_total="1050.00" if exceptions else "1000.00",
            total_variance="50.00" if exceptions else "0.00",
            exceptions=exceptions or [],
        ),
    )


def test_graph_runs_eleven_stages_and_pauses_at_human_approval():
    graph = ReconciliationAgentGraph()
    result = graph.run(_sample_input(exceptions=["SKU VALVE-1 price variance 5.0% exceeds threshold"]))
    assert result["status"] == "AWAITING_HUMAN_APPROVAL"
    assert result["currentStage"] == "HUMAN_APPROVAL_HANDOFF"
    assert result["autoApproved"] is False
    assert result["discrepancyClassification"] == "PRICE_VARIANCE"
    assert result["recommendedAction"] == "REQUEST_SUPPLIER_CREDIT_OR_PRICE_REVIEW"
    assert len(result["steps"]) == 11
    assert result["steps"][-1]["status"] == "INTERRUPTED"

    resumed = graph.resume_after_human_decision("wf-1", "org-1", "APPROVED", "Approved after supplier credit confirmation", 11)
    assert resumed["status"] == "COMPLETED"
    assert resumed["currentStage"] == "WORKFLOW_COMPLETION"
    assert resumed["completionStep"]["stepOrder"] == 12


def test_emergency_disabled_agent_is_blocked_at_policy_gate():
    graph = ReconciliationAgentGraph()
    result = graph.run(_sample_input(agent_status="DISABLED_EMERGENCY"))
    assert result["status"] == "BLOCKED_POLICY"
    assert result["errorCode"] == "AGENT_NOT_ACTIVE"
    assert result["autoApproved"] is False


def test_langfuse_metadata_sanitizes_secrets_and_emails():
    cleaned = sanitize_metadata(
        {"apiKey": "sk-test-secret123456", "notes": "Contact buyer@vendor.com token sk-abc12345678"}
    )
    assert cleaned["apiKey"] == "[REDACTED]"
    assert "buyer@vendor.com" not in cleaned["notes"]
    assert "sk-abc12345678" not in cleaned["notes"]
