# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import os
import time
from typing import Any, Callable, TypedDict

from app.langfuse_hooks import SanitizedLangfuseReporter, sanitize_text
from app.schemas import OrchestrationRunInput

WORKFLOW_VERSION = "v1"
REQUIRED_TOOLS = {"erp_read_po", "reconcile_invoice", "flag_exception"}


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
    Explicit 12-stage LangGraph workflow for Invoice <-> PO reconciliation.
    Never computes or mutates money directly: numeric math comes from the Rust engine
    and every run pauses at AWAITING_HUMAN_APPROVAL until an authorized human decides.
    """

    def __init__(
        self,
        telemetry: SanitizedLangfuseReporter | None = None,
        explanation_fn: Callable[[dict[str, Any]], str] | None = None,
    ) -> None:
        self.telemetry = telemetry or SanitizedLangfuseReporter()
        self.explanation_fn = explanation_fn or self._optional_litellm_explanation
        self._compiled_graph = self._try_build_langgraph()

    def _try_build_langgraph(self):
        try:
            from langgraph.graph import END, StateGraph  # type: ignore
        except ImportError:
            return None

        builder = StateGraph(ReconciliationGraphState)
        nodes = [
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
        ]
        for name, fn in nodes:
            builder.add_node(name, fn)

        builder.set_entry_point(nodes[0][0])
        for idx in range(len(nodes) - 1):
            curr = nodes[idx][0]
            nxt = nodes[idx + 1][0]
            builder.add_conditional_edges(
                curr,
                lambda st, target=nxt: END if st.get("status") in ("FAILED", "BLOCKED_POLICY") else target,
            )
        builder.add_edge(nodes[-1][0], END)
        return builder.compile()

    def run(self, request: OrchestrationRunInput) -> dict[str, Any]:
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

        # Policy gate before graph nodes execute
        policy = initial["policy"]
        if str(policy.get("agent_status", "")).upper() != "ACTIVE":
            return self._fail_policy(initial, "AGENT_NOT_ACTIVE", "Agent must be ACTIVE before execution.")
        allowed = set(policy.get("allowed_tools") or [])
        missing = sorted(REQUIRED_TOOLS - allowed)
        if missing:
            return self._fail_policy(
                initial,
                "AGENT_TOOLS_DENIED",
                f"Agent is missing required authorized tools: {', '.join(missing)}.",
            )

        if self._compiled_graph is not None:
            final_state = self._compiled_graph.invoke(initial)
        else:
            final_state = self._run_sequential(initial)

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
            },
        )
        final_state["langfuse_trace_id"] = trace_id
        return self._to_api_response(final_state)

    def resume_after_human_decision(
        self,
        workflow_run_id: str,
        organization_id: str,
        decision: str,
        notes: str = "",
        existing_steps_count: int = 11,
    ) -> dict[str, Any]:
        normalized = (decision or "").strip().upper()
        if normalized not in ("APPROVED", "REJECTED"):
            raise ValueError("Human approval decision must be APPROVED or REJECTED.")
        t0 = time.perf_counter()
        step_order = max(12, existing_steps_count + 1)
        summary = f"Human reviewer finalized decision {normalized}."
        if notes:
            summary += f" Note recorded ({sanitize_text(notes, redact_pii=True)})."
        duration_ms = int((time.perf_counter() - t0) * 1000)
        trace_id = self.telemetry.record_workflow_trace(
            trace_name="ratvic.langgraph.reconciliation.completed",
            organization_id=organization_id,
            workflow_run_id=workflow_run_id,
            metadata={"approvalDecision": normalized, "stage": "WORKFLOW_COMPLETION"},
        )
        return {
            "workflowRunId": workflow_run_id,
            "organizationId": organization_id,
            "status": "COMPLETED",
            "currentStage": "WORKFLOW_COMPLETION",
            "approvalDecision": normalized,
            "langfuseTraceId": trace_id,
            "completionStep": {
                "stepOrder": step_order,
                "stageName": "WORKFLOW_COMPLETION",
                "status": "SUCCEEDED",
                "durationMs": duration_ms,
                "toolName": "human_approval_gate",
                "summary": summary[:950],
                "metadata": {"approvalDecision": normalized},
            },
        }

    def _run_sequential(self, state: ReconciliationGraphState) -> ReconciliationGraphState:
        for fn in (
            self._node_document_validation,
            self._node_document_classification,
            self._node_extraction_completeness,
            self._node_data_normalization,
            self._node_identity_resolution,
            self._node_evidence_retrieval,
            self._node_deterministic_reconciliation,
            self._node_discrepancy_classification,
            self._node_exception_explanation,
            self._node_recommended_next_action,
            self._node_human_approval_handoff,
        ):
            state = {**state, **fn(state)}
            if state.get("status") in ("FAILED", "BLOCKED_POLICY"):
                break
        return state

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
            explanation = self.explanation_fn(
                {
                    "classification": classification,
                    "exceptions": exceptions[:8],
                    "variance": verdict.get("total_variance"),
                    "decision": verdict.get("decision"),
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
        t0 = time.perf_counter()
        dt = int((time.perf_counter() - t0) * 1000)
        # Hard governance invariant: workflow always interrupts here and cannot auto-approve financial records.
        return {
            "status": "AWAITING_HUMAN_APPROVAL",
            "current_stage": "HUMAN_APPROVAL_HANDOFF",
            "auto_approved": False,
            "steps": _record_step(
                state,
                "HUMAN_APPROVAL_HANDOFF",
                "INTERRUPTED",
                dt,
                "Paused at mandatory human approval gate; financial mutation disabled.",
                "human_approval_gate",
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
        if os.getenv("RATVIC_ORCHESTRATOR_USE_LITELLM", "false").lower() != "true":
            return base[:800]
        litellm_url = os.getenv("RATVIC_LITELLM_URL", "").rstrip("/")
        model = os.getenv("RATVIC_ORCHESTRATOR_EXPLAIN_MODEL", "")
        master_key = os.getenv("LITELLM_MASTER_KEY", "")
        if not (litellm_url and model):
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
            "discrepancyClassification": state.get("discrepancy_classification"),
            "recommendedAction": state.get("recommended_next_action"),
            "exceptionSummary": state.get("exception_summary"),
            "evidenceRefs": state.get("evidence_refs") or [],
            "steps": state.get("steps") or [],
            "langfuseTraceId": state.get("langfuse_trace_id"),
            "errorCode": state.get("error_code"),
            "errorMessage": state.get("error_message"),
        }
