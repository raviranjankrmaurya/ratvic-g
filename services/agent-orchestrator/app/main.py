# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import hmac
import json
import logging
import os
import re
import threading
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.checkpointer import CheckpointerHandle, create_postgres_checkpointer
from app.graph import (
    ApprovalConflictError,
    CheckpointNotFoundError,
    ReconciliationAgentGraph,
    TenantIsolationError,
)
from app.schemas import (
    OrchestrationRunInput,
    PolicyContextInput,
    ReconciliationVerdictInput,
    VerifiedDocumentInput,
)

_correlation_id_ctx: ContextVar[str] = ContextVar("correlation_id", default="-")
_CORRELATION_RE = re.compile(r"[^A-Za-z0-9_-]")


class _JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "service": "ratvic-agent-orchestrator",
            "correlationId": _correlation_id_ctx.get(),
            "message": record.getMessage(),
        }
        return json.dumps(payload, default=str)


def _configure_logging() -> logging.Logger:
    root = logging.getLogger("ratvic.orchestrator")
    root.setLevel(os.getenv("LOG_LEVEL", "INFO").upper())
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(_JsonLogFormatter())
        root.addHandler(handler)
    root.propagate = False
    return root


logger = _configure_logging()


class _SlidingWindowLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}

    def allow(self, key: str, max_per_minute: int) -> bool:
        cap = max(1, max_per_minute)
        now = time.monotonic()
        cutoff = now - 60.0
        with self._lock:
            bucket = self._hits.setdefault(key, deque())
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= cap:
                return False
            bucket.append(now)
            return True


_rate_limiter = _SlidingWindowLimiter()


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
    reviewerUserId: str = ""


def get_internal_secret() -> str:
    return os.getenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", "").strip()


def validate_internal_secret_configured() -> None:
    if not get_internal_secret():
        raise RuntimeError(
            "RATVIC_AGENT_ORCHESTRATOR_SECRET must be configured with a non-empty secret before starting agent-orchestrator."
        )


def _sanitize_correlation_id(raw: str | None) -> str:
    if not raw or not raw.strip():
        return f"corr-{uuid.uuid4().hex[:12]}"
    cleaned = _CORRELATION_RE.sub("", raw.strip())[:48]
    return cleaned or f"corr-{uuid.uuid4().hex[:12]}"


def verify_internal_secret(
    request: Request,
    x_internal_service_secret: str | None = Header(default=None),
) -> None:
    rpm = int(os.getenv("RATVIC_RATE_LIMIT_RPM", "240"))
    client_host = request.client.host if request.client else "unknown"
    limiter = getattr(request.app.state, "rate_limiter", _rate_limiter)
    if not limiter.allow(f"orch:{client_host}", rpm):
        raise HTTPException(
            status_code=429,
            detail={"code": "RATE_LIMIT_EXCEEDED", "message": "Orchestrator rate limit exceeded."},
        )
    expected = get_internal_secret()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "INTERNAL_AUTH_MISCONFIGURED",
                "message": "Internal service authentication is not configured.",
            },
        )
    if not x_internal_service_secret or not x_internal_service_secret.strip():
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Missing internal service credential."},
        )
    if not hmac.compare_digest(x_internal_service_secret.strip(), expected):
        raise HTTPException(
            status_code=401,
            detail={"code": "UNAUTHORIZED", "message": "Invalid internal service credential."},
        )


def create_app(
    graph: ReconciliationAgentGraph | None = None,
    checkpointer: Any | None = None,
) -> FastAPI:
    state_holder: dict[str, Any] = {
        "runner": graph,
        "handle": None,
    }
    docs_enabled = os.getenv("RATVIC_ENABLE_API_DOCS", "false").strip().lower() == "true"

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        validate_internal_secret_configured()
        if state_holder["runner"] is None:
            if checkpointer is not None:
                state_holder["runner"] = ReconciliationAgentGraph(
                    checkpointer=checkpointer,
                    backend_name="CUSTOM_CHECKPOINTER",
                )
            else:
                handle: CheckpointerHandle = create_postgres_checkpointer()
                state_holder["handle"] = handle
                state_holder["runner"] = ReconciliationAgentGraph(
                    checkpointer=handle.saver,
                    backend_name=handle.backend_name,
                )
        try:
            yield
        finally:
            if state_holder["handle"] is not None:
                state_holder["handle"].close()

    def get_runner() -> ReconciliationAgentGraph:
        if state_holder["runner"] is None:
            raise HTTPException(
                status_code=503,
                detail={
                    "code": "ORCHESTRATOR_NOT_INITIALIZED",
                    "message": "Agent orchestrator checkpointer is not initialized.",
                },
            )
        return state_holder["runner"]

    app = FastAPI(
        title="RATVIC LangGraph Agent Orchestrator",
        version="2.0.0",
        lifespan=lifespan,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url="/openapi.json" if docs_enabled else None,
    )
    app.state.rate_limiter = _SlidingWindowLimiter()

    @app.middleware("http")
    async def correlation_middleware(request: Request, call_next):
        cid = _sanitize_correlation_id(request.headers.get("X-Correlation-Id"))
        token = _correlation_id_ctx.set(cid)
        try:
            response = await call_next(request)
            response.headers["X-Correlation-Id"] = cid
            return response
        finally:
            _correlation_id_ctx.reset(token)

    def _build_readiness() -> dict[str, Any]:
        runner = state_holder["runner"]
        handle: CheckpointerHandle | None = state_holder["handle"]
        compiled = runner is not None and runner._compiled_graph is not None
        auth_ok = bool(get_internal_secret())
        db_healthy = handle.ping() if handle is not None else compiled
        status = "UP" if (compiled and auth_ok and db_healthy) else "DEGRADED"
        return {
            "status": status,
            "service": "ratvic-agent-orchestrator",
            "authConfigured": auth_ok,
            "langgraphCompiled": compiled,
            "databaseHealthy": db_healthy,
            "checkpointerBackend": runner.backend_name if runner is not None else "UNINITIALIZED",
        }

    @app.get("/health/live")
    def health_live() -> dict[str, Any]:
        return {"status": "UP", "service": "ratvic-agent-orchestrator"}

    @app.get("/health/ready")
    def health_ready() -> JSONResponse:
        body = _build_readiness()
        code = 200 if body["status"] == "UP" else 503
        return JSONResponse(status_code=code, content=body)

    @app.get("/health")
    def health() -> dict[str, Any]:
        # Intentionally unauthenticated for private Docker/orchestrator readiness inspection.
        return _build_readiness()

    @app.get("/api/v1/workflows/reconciliation/{workflow_run_id}", dependencies=[Depends(verify_internal_secret)])
    def get_workflow_checkpoint(
        workflow_run_id: str,
        organization_id: str = Query(..., min_length=1),
    ) -> dict[str, Any]:
        runner = get_runner()
        try:
            return runner.get_workflow_state(workflow_run_id, organization_id)
        except CheckpointNotFoundError as exc:
            raise HTTPException(status_code=404, detail={"code": "CHECKPOINT_NOT_FOUND", "message": str(exc)}) from exc
        except TenantIsolationError as exc:
            raise HTTPException(status_code=403, detail={"code": "TENANT_ACCESS_DENIED", "message": str(exc)}) from exc

    @app.post("/api/v1/workflows/reconciliation/run", dependencies=[Depends(verify_internal_secret)])
    def run_workflow(req: RunWorkflowRequest) -> dict[str, Any]:
        runner = get_runner()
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
        try:
            res = runner.run(input_data)
            logger.info(
                "LangGraph run finished org=%s wf=%s status=%s stage=%s",
                req.organizationId,
                req.workflowRunId,
                res.get("status"),
                res.get("currentStage"),
            )
            return res
        except TenantIsolationError as exc:
            raise HTTPException(status_code=403, detail={"code": "TENANT_ACCESS_DENIED", "message": str(exc)}) from exc

    @app.post("/api/v1/workflows/reconciliation/resume", dependencies=[Depends(verify_internal_secret)])
    def resume_workflow(req: ResumeWorkflowRequest) -> dict[str, Any]:
        runner = get_runner()
        try:
            res = runner.resume_after_human_decision(
                workflow_run_id=req.workflowRunId,
                organization_id=req.organizationId,
                decision=req.decision,
                notes=req.notes,
                reviewer_user_id=req.reviewerUserId,
            )
            logger.info(
                "LangGraph resume finished org=%s wf=%s decision=%s status=%s",
                req.organizationId,
                req.workflowRunId,
                req.decision,
                res.get("status"),
            )
            return res
        except CheckpointNotFoundError as exc:
            raise HTTPException(status_code=404, detail={"code": "CHECKPOINT_NOT_FOUND", "message": str(exc)}) from exc
        except TenantIsolationError as exc:
            raise HTTPException(status_code=403, detail={"code": "TENANT_ACCESS_DENIED", "message": str(exc)}) from exc
        except ApprovalConflictError as exc:
            raise HTTPException(status_code=409, detail={"code": "APPROVAL_CONFLICT", "message": str(exc)}) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail={"code": "INVALID_DECISION", "message": str(exc)}) from exc

    return app


app = create_app()
