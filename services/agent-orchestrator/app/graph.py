# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import os
import time
from typing import Any, Callable, TypedDict

from app.langfuse_hooks import SanitizedLangfuseReporter, sanitize_text
from app.schemas import OrchestrationRunInput

WORKFLOW_VERSION = "v1"
REQUIRED_TOOLS = {"erp_read_po", "reconcile_invoice", "flag_exception"}


class CheckpointNotFoundError(LookupError):
    """Raised when no persisted checkpoint exists for the given thread."""


class TenantIsolationError(PermissionError):
    """Raised when a caller attempts to access or resume another organization's workflow."""


class ApprovalConflictError(ValueError):
    """Raised when a completed workflow receives a conflicting approval decision."""


class ReconciliationGraphState(TypedDict, total=False):
    workflow_run_id: str
    organization_id: str
    idempotency_key: str
    workflow_version: str
    purchase_order: dict[str, Any]
    invoice: dict[str, Any]
    policy: dict[str, Any]
    deterministic_verdict: dict[str, Any] | None
    normalized_po_vendor: str
    normalized_invoice_vendor: str
    evidence_refs: list[dict[str, Any]]
    discrepancy_classification: str
    exception_summary: str
    recommended_next_action: str
    status: str
    current_stage: str
    auto_approved: bool
    error_code: str | None
    error_message: str | None
    steps: list[dict[str, Any]]
    langfuse_trace_id: str
    approval_decision: str | None
    approval_notes: str | None


def thread_id_for(organization_id: str, workflow_run_id: str) -> str:
    return f"ratvic:{organization_id}:{workflow_run_id}"


def _record_step(
    state: ReconciliationGraphState,
    stage_name: str,
    status: str,
    duration_ms: int,
    summary: str,
    tool_name: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    steps = list(state.get("steps") or [])
    steps.append(
        {
            "stepOrder": len(steps) + 1,
            "stageName": stage_name,
            "status": status,
            "durationMs": max(0, duration_ms),
            "toolName": tool_name,
            "summary": summary[:950],
            "metadata": metadata or {},
        }
    )
    return steps


class ReconciliationAgentGraph:
    """
    Durable 12-stage LangGraph workflow for Invoice <-> PO reconciliation backed by PostgreSQL checkpoints.
    Pauses using real LangGraph interrupt() at HUMAN_APPROVAL_HANDOFF and resumes via Command(resume=...).
    Never computes or mutates financial amounts directly.
    """

    def __init__(
        self,
        checkpointer: Any,
        telemetry: SanitizedLangfuseReporter | None = None,
        explanation_fn: Callable[[dict[str, Any]], str] | None = None,
        backend_name: str = "POSTGRES_SAVER",
    ) -> None:
        if checkpointer is None:
            raise ValueError("A durable LangGraph checkpointer is required.")
        self.checkpointer = checkpointer
        self.backend_name = backend_name
        self.telemetry = telemetry or SanitizedLangfuseReporter()
        self.explanation_fn = explanation_fn or self._optional_litellm_explanation
        self._compiled_graph = self._build_langgraph()

    def _build_langgraph(self):
        from langgraph.graph import END, StateGraph  # type: ignore

        builder = StateGraph(ReconciliationGraphState)
        pre_interrupt_nodes = [
            ("DOCUMENT_VALIDATION", self._node_document_validation),
            ("DOCUMENT_CLASSIFICATION", self._node_document_classification),
            ("EXTRACTION_COMPLETENESS", self._node_extraction_completeness),
            ("DATA_NORMALIZATION", self._node_data_normalization),
            ("IDENTITY_RESOLUTION", self._node_identity_resolution),
            ("EVIDENCE_RETRIEVAL", self._node_evidence_retrieval),
            ("DETERMINISTIC_RUST_RECONCILIATION", self._node_deterministic_reconciliation),
            ("DISCREPANCY_CLASSIFICATION", self._node_discrepancy_classification),
            ("EXCEPTION_EXPLANATION", self._node_exception_explanation),
            ("RECOMMENDED_NEXT_ACTION", self._node_recommended_next_action),
            ("HUMAN_APPROVAL_HANDOFF", self._node_human_approval_handoff),
            ("WORKFLOW_COMPLETION", self._node_workflow_completion),
        ]
        for name, fn in pre_interrupt_nodes:
            builder.add_node(name, fn)

        builder.set_entry_point("DOCUMENT_VALIDATION")
        for idx in range(len(pre_interrupt_nodes) - 1):
            curr = pre_interrupt_nodes[idx][0]
            nxt = pre_interrupt_nodes[idx + 1][0]
            builder.add_conditional_edges(
                curr,
                lambda st, target=nxt: END if st.get("status") in ("FAILED", "BLOCKED_POLICY") else target,
            )
        builder.add_edge("WORKFLOW_COMPLETION", END)
        return builder.compile(checkpointer=self.checkpointer)

    @staticmethod
    def _config(organization_id: str, workflow_run_id: str) -> dict[str, Any]:
        return {
            "configurable": {
                "thread_id": thread_id_for(organization_id, workflow_run_id),
            }
        }

    def get_workflow_state(self, workflow_run_id: str, organization_id: str) -> dict[str, Any]:
        config = self._config(organization_id, workflow_run_id)
        snapshot = self._compiled_graph.get_state(config)
        if not snapshot or not snapshot.values:
            raise CheckpointNotFoundError(f"No persisted workflow checkpoint found for {workflow_run_id}.")
        values = dict(snapshot.values)
        if values.get("organization_id") != organization_id:
            raise TenantIsolationError("Workflow checkpoint does not belong to the requesting organization.")
        res = self._to_api_response(values)
        res["pendingNext"] = list(snapshot.next)
        res["pausedAtInterrupt"] = bool(snapshot.next)
        res["checkpointerBackend"] = self.backend_name
        return res

    def run(self, request: OrchestrationRunInput) -> dict[str, Any]:
        config = self._config(request.organization_id, request.workflow_run_id)
        existing = self._compiled_graph.get_state(config)
        if existing and existing.values:
            existing_vals = dict(existing.values)
            if existing_vals.get("organization_id") != request.organization_id:
                raise TenantIsolationError("Workflow checkpoint belongs to another organization.")
            res = self._to_api_response(existing_vals)
            res["idempotentReplay"] = True
            res["pausedAtInterrupt"] = bool(existing.next)
            return res

        initial: ReconciliationGraphState = {
            "workflow_run_id": request.workflow_run_id,
            "organization_id": request.organization_id,
            "idempotency_key": request.idempotency_key,
            "workflow_version": request.workflow_version or WORKFLOW_VERSION,
            "purchase_order": request.purchase_order.__dict__,
            "invoice": request.invoice.__dict__,
            "policy": request.policy.__dict__,
            "deterministic_verdict": request.deterministic_verdict.__dict__
            if request.deterministic_verdict
            else None,
            "evidence_refs": [],
            "steps": [],
            "status": "RUNNING",
            "current_stage": "DOCUMENT_VALIDATION",
            "auto_approved": False,
            "error_code": None,
            "error_message": None,
        }

        policy = initial["policy"]
        if str(policy.get("agent_status", "")).upper() != "ACTIVE":
            return self._fail_policy(initial, "AGENT_NOT_ACTIVE", "Agent must be ACTIVE before execution.")
        if not bool(policy.get("require_human_approval", True)):
            return self._fail_policy(
                initial,
                "HUMAN_APPROVAL_REQUIRED",
                "Autonomous financial execution without human approval is forbidden by RATVIC policy.",
            )
        try:
            spend_cap = float(str(policy.get("max_spend_per_run_usd", "0")).strip() or "0")
        except ValueError:
            spend_cap = 0.0
        if spend_cap <= 0:
            return self._fail_policy(
                initial,
                "SPEND_CAP_INVALID",
                "Agent maxSpendPerRunUsd must be positive before workflow execution.",
            )
        allowed = set(policy.get("allowed_tools") or [])
        missing = sorted(REQUIRED_TOOLS - allowed)
        if missing:
            return self._fail_policy(
                initial,
                "AGENT_TOOLS_DENIED",
                f"Agent is missing required authorized tools: {', '.join(missing)}.",
            )

        self._compiled_graph.invoke(initial, config)
        snapshot = self._compiled_graph.get_state(config)
        final_state = dict(snapshot.values)
        if snapshot.next and "HUMAN_APPROVAL_HANDOFF" in snapshot.next:
            # Ensure the durable checkpoint snapshot reflects the paused approval gate.
            paused_steps = list(final_state.get("steps") or [])
            if not paused_steps or paused_steps[-1].get("stageName") != "HUMAN_APPROVAL_HANDOFF":
                paused_steps = _record_step(
                    final_state,
                    "HUMAN_APPROVAL_HANDOFF",
                    "INTERRUPTED",
                    0,
                    "Paused at durable LangGraph human approval interrupt; financial mutation disabled.",
                    "human_approval_gate",
                )
            self._compiled_graph.update_state(
                config,
                {
                    "status": "AWAITING_HUMAN_APPROVAL",
                    "current_stage": "HUMAN_APPROVAL_HANDOFF",
                    "auto_approved": False,
                    "steps": paused_steps,
                },
                as_node="RECOMMENDED_NEXT_ACTION",
            )
            snapshot = self._compiled_graph.get_state(config)
            final_state = dict(snapshot.values)

        trace_id = self.telemetry.record_workflow_trace(
            trace_name="ratvic.langgraph.reconciliation",
            organization_id=request.organization_id,
            workflow_run_id=request.workflow_run_id,
            metadata={
                "status": final_state.get("status"),
                "currentStage": final_state.get("current_stage"),
                "discrepancyClassification": final_state.get("discrepancy_classification"),
                "recommendedAction": final_state.get("recommended_next_action"),
                "stepCount": len(final_state.get("steps") or []),
                "checkpointerBackend": self.backend_name,
            },
        )
        final_state["langfuse_trace_id"] = trace_id
        res = self._to_api_response(final_state)
        res["pausedAtInterrupt"] = bool(snapshot.next)
        res["checkpointerBackend"] = self.backend_name
        return res

    def resume_after_human_decision(
        self,
        workflow_run_id: str,
        organization_id: str,
        decision: str,
        notes: str = "",
        reviewer_user_id: str | None = None,
    ) -> dict[str, Any]:
        from langgraph.types import Command  # type: ignore

        normalized = (decision or "").strip().upper()
        if normalized not in ("APPROVED", "REJECTED"):
            raise ValueError("Human approval decision must be APPROVED or REJECTED.")

        config = self._config(organization_id, workflow_run_id)
        snapshot = self._compiled_graph.get_state(config)
        if not snapshot or not snapshot.values:
            raise CheckpointNotFoundError(f"No persisted checkpoint exists for workflow {workflow_run_id}.")

        vals = dict(snapshot.values)
        if vals.get("organization_id") != organization_id:
            raise TenantIsolationError("Cannot resume workflow belonging to another organization.")

        if not snapshot.next:
            existing_decision = (vals.get("approval_decision") or "").upper()
            if existing_decision == normalized and vals.get("status") == "COMPLETED":
                completion_step = (vals.get("steps") or [])[-1] if vals.get("steps") else None
                return {
                    "workflowRunId": workflow_run_id,
                    "organizationId": organization_id,
                    "status": "COMPLETED",
                    "currentStage": "WORKFLOW_COMPLETION",
                    "approvalDecision": normalized,
                    "idempotentReplay": True,
                    "langfuseTraceId": vals.get("langfuse_trace_id"),
                    "completionStep": completion_step,
                    "steps": vals.get("steps") or [],
                    "checkpointerBackend": self.backend_name,
                }
            raise ApprovalConflictError(
                f"Workflow {workflow_run_id} already finished with status={vals.get('status')} decision={existing_decision}."
            )

        resumed = self._compiled_graph.invoke(
            Command(
                resume={
                    "decision": normalized,
                    "notes": sanitize_text(notes, redact_pii=True),
                    "reviewerUserId": reviewer_user_id or "",
                }
            ),
            config,
        )
        post_snap = self._compiled_graph.get_state(config)
        final_vals = dict(post_snap.values) if post_snap and post_snap.values else dict(resumed)
        trace_id = self.telemetry.record_workflow_trace(
            trace_name="ratvic.langgraph.reconciliation.completed",
            organization_id=organization_id,
            workflow_run_id=workflow_run_id,
            metadata={
                "approvalDecision": normalized,
                "stage": final_vals.get("current_stage"),
                "checkpointerBackend": self.backend_name,
            },
        )
        steps = final_vals.get("steps") or []
        return {
            "workflowRunId": workflow_run_id,
            "organizationId": organization_id,
            "status": final_vals.get("status"),
            "currentStage": final_vals.get("current_stage"),
            "approvalDecision": normalized,
            "idempotentReplay": False,
            "langfuseTraceId": trace_id,
            "completionStep": steps[-1] if steps else None,
            "steps": steps,
            "checkpointerBackend": self.backend_name,
        }

    @staticmethod
    def _fail(state: ReconciliationGraphState, stage: str, code: str, message: str) -> dict[str, Any]:
        return {
            "status": "FAILED",
            "current_stage": stage,
            "error_code": code,
            "error_message": message,
            "auto_approved": False,
            "steps": _record_step(state, stage, "FAILED", 0, message, metadata={"errorCode": code}),
        }

    @staticmethod
    def _fail_policy(state: ReconciliationGraphState, code: str, message: str) -> dict[str, Any]:
        state["status"] = "BLOCKED_POLICY"
        state["current_stage"] = "POLICY_GATE"
        state["error_code"] = code
        state["error_message"] = message
        state["steps"] = _record_step(state, "POLICY_GATE", "FAILED", 0, message, metadata={"errorCode": code})
        return ReconciliationAgentGraph._to_api_response(state)

    def _node_document_validation(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        po = state["purchase_order"]
        inv = state["invoice"]
        if po.get("document_id") == inv.get("document_id"):
            return self._fail(state, "DOCUMENT_VALIDATION", "SAME_DOCUMENT", "PO and Invoice must be distinct documents.")
        for label, doc in (("PO", po), ("Invoice", inv)):
            if doc.get("deleted"):
                return self._fail(state, "DOCUMENT_VALIDATION", "DOCUMENT_DELETED", f"{label} has been archived.")
            if str(doc.get("malware_scan_status", "")).upper() != "CLEAN":
                return self._fail(state, "DOCUMENT_VALIDATION", "UNSCANNED_SOURCE", f"{label} has not passed CLEAN malware scan.")
            if str(doc.get("extraction_status", "")).upper() != "HUMAN_VERIFIED":
                return self._fail(state, "DOCUMENT_VALIDATION", "UNVERIFIED_SOURCE", f"{label} must complete human extraction verification.")
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "DOCUMENT_VALIDATION",
            "steps": _record_step(state, "DOCUMENT_VALIDATION", "SUCCEEDED", dt, "Validated CLEAN & HUMAN_VERIFIED sources.", "erp_read_po"),
        }

    def _node_document_classification(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        po_type = str(state["purchase_order"].get("document_type", "")).upper()
        inv_type = str(state["invoice"].get("document_type", "")).upper()
        if po_type != "PURCHASE_ORDER":
            return self._fail(state, "DOCUMENT_CLASSIFICATION", "INVALID_PO_TYPE", f"Expected PURCHASE_ORDER, got {po_type}.")
        if inv_type not in ("INVOICE", "VENDOR_INVOICE"):
            return self._fail(state, "DOCUMENT_CLASSIFICATION", "INVALID_INVOICE_TYPE", f"Expected INVOICE, got {inv_type}.")
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "DOCUMENT_CLASSIFICATION",
            "steps": _record_step(state, "DOCUMENT_CLASSIFICATION", "SUCCEEDED", dt, "Confirmed PURCHASE_ORDER and INVOICE roles.", "erp_read_po"),
        }

    def _node_extraction_completeness(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        for label, doc in (("Purchase Order", state["purchase_order"]), ("Invoice", state["invoice"])):
            if not doc.get("line_items"):
                return self._fail(state, "EXTRACTION_COMPLETENESS", "MISSING_LINE_ITEMS", f"{label} has no verified line items.")
            if len(str(doc.get("currency", "")).strip()) != 3:
                return self._fail(state, "EXTRACTION_COMPLETENESS", "INVALID_CURRENCY", f"{label} is missing an ISO-4217 currency code.")
            raw_total = str(doc.get("total_amount", "")).strip()
            if not raw_total or raw_total.upper() in ("MISSING", "NULL", "NONE"):
                return self._fail(state, "EXTRACTION_COMPLETENESS", "MISSING_TOTAL_AMOUNT", f"{label} is missing a verified total amount.")
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "EXTRACTION_COMPLETENESS",
            "steps": _record_step(state, "EXTRACTION_COMPLETENESS", "SUCCEEDED", dt, "Verified line items, totals, and currencies are complete."),
        }

    def _node_data_normalization(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        norm_po = " ".join(str(state["purchase_order"].get("vendor_name", "")).lower().split())
        norm_inv = " ".join(str(state["invoice"].get("vendor_name", "")).lower().split())
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "DATA_NORMALIZATION",
            "normalized_po_vendor": norm_po,
            "normalized_invoice_vendor": norm_inv,
            "steps": _record_step(state, "DATA_NORMALIZATION", "SUCCEEDED", dt, "Normalized vendor strings and SKUs cleanly."),
        }

    def _node_identity_resolution(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        po_curr = str(state["purchase_order"].get("currency", "")).upper()
        inv_curr = str(state["invoice"].get("currency", "")).upper()
        if po_curr != inv_curr:
            return self._fail(state, "IDENTITY_RESOLUTION", "CURRENCY_MISMATCH", f"Currency mismatch: {po_curr} vs {inv_curr}.")
        if state.get("normalized_po_vendor") != state.get("normalized_invoice_vendor"):
            return self._fail(state, "IDENTITY_RESOLUTION", "VENDOR_MISMATCH", "Supplier identity mismatch between PO and Invoice.")
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "IDENTITY_RESOLUTION",
            "steps": _record_step(state, "IDENTITY_RESOLUTION", "SUCCEEDED", dt, "Confirmed supplier identity and currency parity."),
        }

    def _node_evidence_retrieval(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        refs: list[dict[str, Any]] = []
        for role, doc in (("PURCHASE_ORDER", state["purchase_order"]), ("INVOICE", state["invoice"])):
            refs.append(
                {
                    "role": role,
                    "documentId": doc.get("document_id"),
                    "documentNumber": doc.get("document_number"),
                    "pageSpanCount": len(doc.get("page_spans") or []),
                    "lineItemCount": len(doc.get("line_items") or []),
                }
            )
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "EVIDENCE_RETRIEVAL",
            "evidence_refs": refs,
            "steps": _record_step(state, "EVIDENCE_RETRIEVAL", "SUCCEEDED", dt, f"Collected provenance evidence across {len(refs)} source documents.", "erp_read_po"),
        }

    def _node_deterministic_reconciliation(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        verdict = state.get("deterministic_verdict")
        if not verdict or not verdict.get("decision"):
            return self._fail(
                state,
                "DETERMINISTIC_RUST_RECONCILIATION",
                "MISSING_RUST_VERDICT",
                "Authoritative deterministic reconciliation verdict was not supplied.",
            )
        dt = int((time.perf_counter() - t0) * 1000)
        summary = (
            f"Deterministic decision={verdict.get('decision')} "
            f"mode={verdict.get('execution_mode')} variance={verdict.get('total_variance')}"
        )
        return {
            "current_stage": "DETERMINISTIC_RUST_RECONCILIATION",
            "steps": _record_step(
                state,
                "DETERMINISTIC_RUST_RECONCILIATION",
                "SUCCEEDED",
                dt,
                summary,
                "reconcile_invoice",
                metadata={"reconciliationRunId": verdict.get("reconciliation_run_id")},
            ),
        }

    def _node_discrepancy_classification(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        verdict = state.get("deterministic_verdict") or {}
        exceptions = [str(e).lower() for e in (verdict.get("exceptions") or [])]
        if not exceptions:
            classification = "EXACT_MATCH"
        elif len(exceptions) > 1:
            has_price = any("price" in e for e in exceptions)
            has_qty = any("qty" in e or "quantity" in e for e in exceptions)
            has_tax = any("tax" in e for e in exceptions)
            classification = "MULTI_VARIANCE" if sum((has_price, has_qty, has_tax)) > 1 else (
                "PRICE_VARIANCE" if has_price else "QUANTITY_VARIANCE" if has_qty else "TAX_VARIANCE"
            )
        else:
            only = exceptions[0]
            if "price" in only:
                classification = "PRICE_VARIANCE"
            elif "quantity" in only or "qty" in only:
                classification = "QUANTITY_VARIANCE"
            elif "tax" in only:
                classification = "TAX_VARIANCE"
            else:
                classification = "LINE_MISMATCH"
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "DISCREPANCY_CLASSIFICATION",
            "discrepancy_classification": classification,
            "steps": _record_step(state, "DISCREPANCY_CLASSIFICATION", "SUCCEEDED", dt, f"Classified discrepancy as {classification}.", "flag_exception"),
        }

    def _node_exception_explanation(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        verdict = state.get("deterministic_verdict") or {}
        classification = state.get("discrepancy_classification", "UNKNOWN")
        exceptions = verdict.get("exceptions") or []
        if not exceptions:
            explanation = (
                f"Advisory summary: {state['purchase_order'].get('document_number')} and "
                f"{state['invoice'].get('document_number')} match deterministically "
                f"(variance {verdict.get('total_variance', '0.00')}). Human approval is still required."
            )
        else:
            policy = state.get("policy") or {}
            explanation = self.explanation_fn(
                {
                    "classification": classification,
                    "exceptions": exceptions[:8],
                    "variance": verdict.get("total_variance"),
                    "decision": verdict.get("decision"),
                    "litellm_enabled": bool(policy.get("litellm_enabled")),
                    "litellm_model": str(policy.get("litellm_model") or ""),
                }
            )
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "EXCEPTION_EXPLANATION",
            "exception_summary": explanation,
            "steps": _record_step(state, "EXCEPTION_EXPLANATION", "SUCCEEDED", dt, "Generated advisory explanation for reviewer.", "flag_exception"),
        }

    def _node_recommended_next_action(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        verdict = state.get("deterministic_verdict") or {}
        decision = str(verdict.get("decision", "HOLD_FOR_HUMAN_APPROVAL")).upper()
        classification = state.get("discrepancy_classification", "LINE_MISMATCH")
        if classification == "EXACT_MATCH" and decision in ("AUTO_APPROVE", "APPROVE_WITHIN_TOLERANCE"):
            action = "RECOMMEND_HUMAN_APPROVAL"
        elif classification == "PRICE_VARIANCE":
            action = "REQUEST_SUPPLIER_CREDIT_OR_PRICE_REVIEW"
        elif classification == "QUANTITY_VARIANCE":
            action = "VERIFY_GRN_DELIVERY_QUANTITIES"
        else:
            action = "HOLD_FOR_FINANCE_EXCEPTION_REVIEW"
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "current_stage": "RECOMMENDED_NEXT_ACTION",
            "recommended_next_action": action,
            "steps": _record_step(state, "RECOMMENDED_NEXT_ACTION", "SUCCEEDED", dt, f"Recommended next action: {action}."),
        }

    def _node_human_approval_handoff(self, state: ReconciliationGraphState) -> dict[str, Any]:
        from langgraph.types import interrupt  # type: ignore

        t0 = time.perf_counter()
        # Real LangGraph interrupt: persists checkpoint in PostgreSQL and suspends execution
        # until Command(resume={"decision": "APPROVED"|"REJECTED", ...}) arrives.
        human_payload = interrupt(
            {
                "workflowRunId": state.get("workflow_run_id"),
                "organizationId": state.get("organization_id"),
                "recommendedAction": state.get("recommended_next_action"),
                "discrepancyClassification": state.get("discrepancy_classification"),
                "autoApproved": False,
            }
        )
        decision = ""
        notes = ""
        if isinstance(human_payload, dict):
            decision = str(human_payload.get("decision", "")).strip().upper()
            notes = str(human_payload.get("notes", "")).strip()
        if decision not in ("APPROVED", "REJECTED"):
            raise ValueError("Invalid human decision provided to LangGraph interrupt resume.")
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "approval_decision": decision,
            "approval_notes": notes,
            "current_stage": "HUMAN_APPROVAL_DECIDED",
            "auto_approved": False,
            "steps": _record_step(
                state,
                "HUMAN_APPROVAL_HANDOFF",
                "SUCCEEDED",
                dt,
                f"Human approval decision recorded: {decision}.",
                "human_approval_gate",
                metadata={"approvalDecision": decision},
            ),
        }

    def _node_workflow_completion(self, state: ReconciliationGraphState) -> dict[str, Any]:
        t0 = time.perf_counter()
        decision = state.get("approval_decision") or "REJECTED"
        dt = int((time.perf_counter() - t0) * 1000)
        return {
            "status": "COMPLETED",
            "current_stage": "WORKFLOW_COMPLETION",
            "auto_approved": False,
            "steps": _record_step(
                state,
                "WORKFLOW_COMPLETION",
                "SUCCEEDED",
                dt,
                f"Workflow completed cleanly with human decision {decision}.",
                "human_approval_gate",
                metadata={"approvalDecision": decision},
            ),
        }

    @staticmethod
    def _optional_litellm_explanation(context: dict[str, Any]) -> str:
        exceptions = "; ".join(str(x) for x in context.get("exceptions") or [])
        base = (
            f"Advisory classification={context.get('classification')}, "
            f"Rust decision={context.get('decision')}, variance={context.get('variance')}. "
            f"Exceptions: {exceptions}"
        )
        enabled_by_policy = bool(context.get("litellm_enabled"))
        enabled_by_env = os.getenv("RATVIC_ORCHESTRATOR_USE_LITELLM", "false").lower() == "true"
        if not (enabled_by_policy or enabled_by_env):
            return base[:800]
        litellm_url = os.getenv("RATVIC_LITELLM_URL", "").rstrip("/")
        model = str(context.get("litellm_model") or os.getenv("RATVIC_ORCHESTRATOR_EXPLAIN_MODEL", "")).strip()
        master_key = os.getenv("LITELLM_MASTER_KEY", "")
        if not (litellm_url and model and master_key):
            return base[:800]
        try:
            import httpx

            headers = {"Content-Type": "application/json"}
            if master_key:
                headers["Authorization"] = f"Bearer {master_key}"
            resp = httpx.post(
                f"{litellm_url}/v1/chat/completions",
                headers=headers,
                json={
                    "model": model,
                    "max_tokens": 180,
                    "messages": [
                        {
                            "role": "user",
                            "content": (
                                "Summarize this deterministic PO-to-Invoice reconciliation discrepancy in 2 crisp sentences "
                                "for a finance reviewer without inventing numbers or approving payment:\n" + base
                            ),
                        }
                    ],
                },
                timeout=8.0,
            )
            if resp.status_code == 200:
                content = resp.json().get("choices", [{}])[0].get("message", {}).get("content", "")
                if content and content.strip():
                    return sanitize_text(content.strip(), redact_pii=True)
        except Exception:
            pass
        return base[:800]

    @staticmethod
    def _to_api_response(state: ReconciliationGraphState) -> dict[str, Any]:
        return {
            "workflowRunId": state.get("workflow_run_id"),
            "organizationId": state.get("organization_id"),
            "idempotencyKey": state.get("idempotency_key"),
            "workflowVersion": state.get("workflow_version", WORKFLOW_VERSION),
            "status": state.get("status"),
            "currentStage": state.get("current_stage"),
            "autoApproved": False,
            "approvalDecision": state.get("approval_decision"),
            "discrepancyClassification": state.get("discrepancy_classification"),
            "recommendedAction": state.get("recommended_next_action"),
            "exceptionSummary": state.get("exception_summary"),
            "evidenceRefs": state.get("evidence_refs") or [],
            "steps": state.get("steps") or [],
            "langfuseTraceId": state.get("langfuse_trace_id"),
            "errorCode": state.get("error_code"),
            "errorMessage": state.get("error_message"),
        }
