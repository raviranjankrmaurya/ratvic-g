# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import hmac
import os
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from app.graph import ReconciliationAgentGraph
from app.schemas import (
    OrchestrationRunInput,
    PolicyContextInput,
    ReconciliationVerdictInput,
    VerifiedDocumentInput,
)


class DocumentPayload(BaseModel):
    documentId: str
    documentType: str
    documentNumber: str
    vendorName: str
    currency: str
    totalAmount: str
    taxTotal: str = "0.00"
    extractionStatus: str
    malwareScanStatus: str
    deleted: bool = False
    lineItems: list[dict[str, Any]] = Field(default_factory=list)
    pageSpans: list[dict[str, Any]] = Field(default_factory=list)


class PolicyPayload(BaseModel):
    agentId: str
    agentStatus: str
    allowedTools: list[str] = Field(default_factory=list)
    requireHumanApproval: bool = True
    maxSpendPerRunUsd: str = "25.00"
    litellmModel: str = ""
    litellmEnabled: bool = False


class VerdictPayload(BaseModel):
    reconciliationRunId: str
    decision: str
    executionMode: str
    poGrandTotal: str
    invoiceGrandTotal: str
    totalVariance: str
    exceptions: list[str] = Field(default_factory=list)
    lineComparisons: list[dict[str, Any]] = Field(default_factory=list)
    auditDigestSha256: str = ""


class RunWorkflowRequest(BaseModel):
    workflowRunId: str
    organizationId: str
    idempotencyKey: str
    workflowVersion: str = "v1"
    purchaseOrder: DocumentPayload
    invoice: DocumentPayload
    policy: PolicyPayload
    deterministicVerdict: VerdictPayload | None = None


class ResumeWorkflowRequest(BaseModel):
    workflowRunId: str
    organizationId: str
    decision: str
    notes: str = ""
    existingStepsCount: int = 11


def verify_internal_secret(x_internal_service_secret: str | None = Header(default=None)) -> None:
    expected = os.getenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", "").strip()
    if not expected:
        return
    if not x_internal_service_secret or not hmac.compare_digest(x_internal_service_secret, expected):
        raise HTTPException(status_code=401, detail={"code": "UNAUTHORIZED", "message": "Invalid internal credential."})


def create_app(graph: ReconciliationAgentGraph | None = None) -> FastAPI:
    app = FastAPI(title="RATVIC LangGraph Agent Orchestrator", version="1.0.0")
    runner = graph or ReconciliationAgentGraph()

    @app.get("/health")
    def health() -> dict[str, Any]:
        return {
            "status": "UP",
            "service": "ratvic-agent-orchestrator",
            "langgraphCompiled": runner._compiled_graph is not None,
        }

    @app.post("/api/v1/workflows/reconciliation/run", dependencies=[Depends(verify_internal_secret)])
    def run_workflow(req: RunWorkflowRequest) -> dict[str, Any]:
        input_data = OrchestrationRunInput(
            workflow_run_id=req.workflowRunId,
            organization_id=req.organizationId,
            idempotency_key=req.idempotencyKey,
            workflow_version=req.workflowVersion,
            purchase_order=VerifiedDocumentInput(
                document_id=req.purchaseOrder.documentId,
                document_type=req.purchaseOrder.documentType,
                document_number=req.purchaseOrder.documentNumber,
                vendor_name=req.purchaseOrder.vendorName,
                currency=req.purchaseOrder.currency,
                total_amount=req.purchaseOrder.totalAmount,
                tax_total=req.purchaseOrder.taxTotal,
                extraction_status=req.purchaseOrder.extractionStatus,
                malware_scan_status=req.purchaseOrder.malwareScanStatus,
                deleted=req.purchaseOrder.deleted,
                line_items=req.purchaseOrder.lineItems,
                page_spans=req.purchaseOrder.pageSpans,
            ),
            invoice=VerifiedDocumentInput(
                document_id=req.invoice.documentId,
                document_type=req.invoice.documentType,
                document_number=req.invoice.documentNumber,
                vendor_name=req.invoice.vendorName,
                currency=req.invoice.currency,
                total_amount=req.invoice.totalAmount,
                tax_total=req.invoice.taxTotal,
                extraction_status=req.invoice.extractionStatus,
                malware_scan_status=req.invoice.malwareScanStatus,
                deleted=req.invoice.deleted,
                line_items=req.invoice.lineItems,
                page_spans=req.invoice.pageSpans,
            ),
            policy=PolicyContextInput(
                agent_id=req.policy.agentId,
                agent_status=req.policy.agentStatus,
                allowed_tools=req.policy.allowedTools,
                require_human_approval=req.policy.requireHumanApproval,
                max_spend_per_run_usd=req.policy.maxSpendPerRunUsd,
                litellm_model=req.policy.litellmModel,
                litellm_enabled=req.policy.litellmEnabled,
            ),
            deterministic_verdict=ReconciliationVerdictInput(
                reconciliation_run_id=req.deterministicVerdict.reconciliationRunId,
                decision=req.deterministicVerdict.decision,
                execution_mode=req.deterministicVerdict.executionMode,
                po_grand_total=req.deterministicVerdict.poGrandTotal,
                invoice_grand_total=req.deterministicVerdict.invoiceGrandTotal,
                total_variance=req.deterministicVerdict.totalVariance,
                exceptions=req.deterministicVerdict.exceptions,
                line_comparisons=req.deterministicVerdict.lineComparisons,
                audit_digest_sha256=req.deterministicVerdict.auditDigestSha256,
            )
            if req.deterministicVerdict
            else None,
        )
        return runner.run(input_data)

    @app.post("/api/v1/workflows/reconciliation/resume", dependencies=[Depends(verify_internal_secret)])
    def resume_workflow(req: ResumeWorkflowRequest) -> dict[str, Any]:
        try:
            return runner.resume_after_human_decision(
                workflow_run_id=req.workflowRunId,
                organization_id=req.organizationId,
                decision=req.decision,
                notes=req.notes,
                existing_steps_count=req.existingStepsCount,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail={"code": "INVALID_DECISION", "message": str(exc)}) from exc

    return app


app = create_app()
