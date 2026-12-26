# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import os
import pickle
import sqlite3
import uuid
import pytest
from fastapi.testclient import TestClient
from langgraph.checkpoint.memory import MemorySaver

from app.checkpointer import create_postgres_checkpointer
from app.graph import (
    ApprovalConflictError,
    CheckpointNotFoundError,
    ReconciliationAgentGraph,
    TenantIsolationError,
)
from app.langfuse_hooks import sanitize_metadata
from app.main import create_app
from app.schemas import (
    OrchestrationRunInput,
    PolicyContextInput,
    ReconciliationVerdictInput,
    VerifiedDocumentInput,
)


class _DiskPersistedTestSaver(MemorySaver):
    """Test-only MemorySaver that snapshots storage/writes into an on-disk SQLite file across simulated restarts."""

    def __init__(self, db_path: str) -> None:
        super().__init__()
        self._db_path = db_path
        conn = sqlite3.connect(self._db_path)
        conn.execute("CREATE TABLE IF NOT EXISTS snap (id INTEGER PRIMARY KEY, data BLOB NOT NULL)")
        row = conn.execute("SELECT data FROM snap WHERE id = 1").fetchone()
        conn.close()
        if row:
            loaded_storage, loaded_writes, loaded_blobs = pickle.loads(row[0])
            for thread_id, namespaces in loaded_storage.items():
                for ns, checkpoints in namespaces.items():
                    self.storage[thread_id][ns].update(checkpoints)
            for key, write_map in loaded_writes.items():
                self.writes[key].update(write_map)
            if hasattr(self, "blobs") and isinstance(loaded_blobs, dict):
                self.blobs.update(loaded_blobs)

    def _flush(self) -> None:
        serializable_storage = {
            thread_id: {ns: dict(cps) for ns, cps in namespaces.items()}
            for thread_id, namespaces in self.storage.items()
        }
        serializable_writes = {k: dict(v) for k, v in self.writes.items()}
        serializable_blobs = dict(getattr(self, "blobs", {}))
        payload = pickle.dumps((serializable_storage, serializable_writes, serializable_blobs))
        conn = sqlite3.connect(self._db_path)
        conn.execute("CREATE TABLE IF NOT EXISTS snap (id INTEGER PRIMARY KEY, data BLOB NOT NULL)")
        conn.execute("INSERT OR REPLACE INTO snap (id, data) VALUES (1, ?)", (payload,))
        conn.commit()
        conn.close()

    def put(self, config, checkpoint, metadata, new_versions):
        res = super().put(config, checkpoint, metadata, new_versions)
        self._flush()
        return res

    def put_writes(self, config, writes, task_id, task_path=""):
        res = super().put_writes(config, writes, task_id, task_path)
        self._flush()
        return res


def _sample_input(
    workflow_run_id: str | None = None,
    organization_id: str = "org-1",
    agent_status: str = "ACTIVE",
    exceptions: list[str] | None = None,
) -> OrchestrationRunInput:
    wf_id = workflow_run_id or f"wf-{uuid.uuid4()}"
    return OrchestrationRunInput(
        workflow_run_id=wf_id,
        organization_id=organization_id,
        idempotency_key=f"idem-{wf_id}",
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


def test_startup_fails_closed_without_secret_or_postgres(monkeypatch):
    monkeypatch.delenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", raising=False)
    monkeypatch.delenv("LANGGRAPH_POSTGRES_URI", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with pytest.raises(RuntimeError, match="RATVIC_AGENT_ORCHESTRATOR_SECRET"):
        with TestClient(create_app()):
            pass

    monkeypatch.setenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", "orchestrator-secret-123")
    with pytest.raises(RuntimeError, match="LANGGRAPH_POSTGRES_URI"):
        with TestClient(create_app()):
            pass


def test_auth_matrix_fail_closed_and_health_open(monkeypatch, tmp_path):
    graph = ReconciliationAgentGraph(
        checkpointer=_DiskPersistedTestSaver(str(tmp_path / "auth.db")),
        backend_name="SQLITE_TEST",
    )

    monkeypatch.delenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", raising=False)
    client = TestClient(create_app(graph=graph))
    r503 = client.post(
        "/api/v1/workflows/reconciliation/resume",
        headers={"X-Internal-Service-Secret": "anything"},
        json={"workflowRunId": "wf-x", "organizationId": "org-1", "decision": "APPROVED"},
    )
    assert r503.status_code == 503

    monkeypatch.setenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", "")
    r503_empty = client.post(
        "/api/v1/workflows/reconciliation/resume",
        headers={"X-Internal-Service-Secret": ""},
        json={"workflowRunId": "wf-x", "organizationId": "org-1", "decision": "APPROVED"},
    )
    assert r503_empty.status_code == 503

    monkeypatch.setenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", "orchestrator-secret-123")
    with TestClient(create_app(graph=graph)) as authed_client:
        health = authed_client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "UP"
        assert health.json()["authConfigured"] is True

        for headers in ({}, {"X-Internal-Service-Secret": ""}, {"X-Internal-Service-Secret": "bad-secret"}):
            res = authed_client.post(
                "/api/v1/workflows/reconciliation/resume",
                headers=headers,
                json={"workflowRunId": "wf-x", "organizationId": "org-1", "decision": "APPROVED"},
            )
            assert res.status_code == 401


def test_real_interrupt_survives_restart_and_prevents_stage_reexecution(tmp_path):
    db_file = str(tmp_path / "durable_wf.db")
    node_calls = {"count": 0}

    def counted_explain(ctx):
        node_calls["count"] += 1
        return f"Classification={ctx['classification']}"

    graph1 = ReconciliationAgentGraph(
        checkpointer=_DiskPersistedTestSaver(db_file),
        explanation_fn=counted_explain,
        backend_name="SQLITE_TEST",
    )
    wf_id = f"wf-restart-{uuid.uuid4()}"
    paused = graph1.run(_sample_input(workflow_run_id=wf_id, organization_id="org-alpha", exceptions=["SKU price variance 5%"]))
    assert paused["status"] == "AWAITING_HUMAN_APPROVAL"
    assert paused["pausedAtInterrupt"] is True
    assert paused["autoApproved"] is False
    assert paused["discrepancyClassification"] == "PRICE_VARIANCE"
    assert node_calls["count"] == 1

    # Simulated service restart: brand-new graph loading checkpoint from disk
    graph2 = ReconciliationAgentGraph(
        checkpointer=_DiskPersistedTestSaver(db_file),
        explanation_fn=counted_explain,
        backend_name="SQLITE_TEST",
    )
    persisted = graph2.get_workflow_state(wf_id, "org-alpha")
    assert persisted["status"] == "AWAITING_HUMAN_APPROVAL"
    assert persisted["pausedAtInterrupt"] is True

    # Replay start idempotently does NOT re-execute pre-interrupt nodes
    replay_run = graph2.run(_sample_input(workflow_run_id=wf_id, organization_id="org-alpha", exceptions=["SKU price variance 5%"]))
    assert replay_run["idempotentReplay"] is True
    assert node_calls["count"] == 1

    # Resume using Command(resume=...) — pre-interrupt nodes MUST NOT re-execute!
    resumed = graph2.resume_after_human_decision(
        workflow_run_id=wf_id,
        organization_id="org-alpha",
        decision="APPROVED",
        notes="Finance controller approved variance",
        reviewer_user_id="user-fin-1",
    )
    assert resumed["status"] == "COMPLETED"
    assert resumed["currentStage"] == "WORKFLOW_COMPLETION"
    assert resumed["approvalDecision"] == "APPROVED"
    assert resumed["idempotentReplay"] is False
    assert node_calls["count"] == 1

    replay_done = graph2.resume_after_human_decision(wf_id, "org-alpha", "APPROVED", "again")
    assert replay_done["idempotentReplay"] is True
    assert replay_done["status"] == "COMPLETED"

    with pytest.raises(ApprovalConflictError):
        graph2.resume_after_human_decision(wf_id, "org-alpha", "REJECTED", "too late")


def test_rejected_decision_completes_cleanly_and_blocks_cross_tenant_access(tmp_path):
    graph = ReconciliationAgentGraph(
        checkpointer=_DiskPersistedTestSaver(str(tmp_path / "tenant.db")),
        backend_name="SQLITE_TEST",
    )
    wf_id = f"wf-reject-{uuid.uuid4()}"
    graph.run(_sample_input(workflow_run_id=wf_id, organization_id="org-owner"))

    with pytest.raises((CheckpointNotFoundError, TenantIsolationError)):
        graph.resume_after_human_decision(wf_id, "org-intruder", "APPROVED", "steal")

    rejected = graph.resume_after_human_decision(wf_id, "org-owner", "REJECTED", "Invoice disputed")
    assert rejected["status"] == "COMPLETED"
    assert rejected["approvalDecision"] == "REJECTED"


def test_postgres_checkpointer_restart_recovery_when_postgres_configured():
    pg_uri = os.getenv("LANGGRAPH_POSTGRES_URI") or os.getenv("DATABASE_URL") or ""
    if not pg_uri:
        pytest.skip("LANGGRAPH_POSTGRES_URI not set in local non-Docker shell; verified in CI with postgres:16 service.")

    os.environ["RATVIC_AGENT_ORCHESTRATOR_SECRET"] = "ci-postgres-secret-value"
    wf_id = f"wf-pg-{uuid.uuid4()}"
    pg_explain_calls = {"count": 0}

    def pg_counted_explain(ctx):
        pg_explain_calls["count"] += 1
        return f"Postgres summary: {ctx['classification']}"

    handle1 = create_postgres_checkpointer(pg_uri)
    try:
        graph1 = ReconciliationAgentGraph(
            checkpointer=handle1.saver,
            explanation_fn=pg_counted_explain,
            backend_name=handle1.backend_name,
        )
        paused = graph1.run(_sample_input(workflow_run_id=wf_id, organization_id="org-pg-1", exceptions=["Tax delta 12.00"]))
        assert paused["status"] == "AWAITING_HUMAN_APPROVAL"
        assert paused["pausedAtInterrupt"] is True
        assert paused["checkpointerBackend"] == "POSTGRES_SAVER"
        assert pg_explain_calls["count"] == 1
    finally:
        handle1.close()

    # Fresh ConnectionPool + fresh graph simulating process restart
    handle2 = create_postgres_checkpointer(pg_uri)
    try:
        graph2 = ReconciliationAgentGraph(
            checkpointer=handle2.saver,
            explanation_fn=pg_counted_explain,
            backend_name=handle2.backend_name,
        )
        with TestClient(create_app(graph=graph2)) as client:
            res_state = client.get(
                f"/api/v1/workflows/reconciliation/{wf_id}",
                params={"organization_id": "org-pg-1"},
                headers={"X-Internal-Service-Secret": "ci-postgres-secret-value"},
            )
            assert res_state.status_code == 200
            assert res_state.json()["status"] == "AWAITING_HUMAN_APPROVAL"

            # Cross-tenant lookup must fail with 404/403
            res_other = client.get(
                f"/api/v1/workflows/reconciliation/{wf_id}",
                params={"organization_id": "org-pg-2"},
                headers={"X-Internal-Service-Secret": "ci-postgres-secret-value"},
            )
            assert res_other.status_code in (403, 404)

            res_resume = client.post(
                "/api/v1/workflows/reconciliation/resume",
                headers={"X-Internal-Service-Secret": "ci-postgres-secret-value"},
                json={
                    "workflowRunId": wf_id,
                    "organizationId": "org-pg-1",
                    "decision": "APPROVED",
                    "notes": "Recovered from PostgreSQL checkpoint after restart",
                    "reviewerUserId": "auditor-1",
                },
            )
            assert res_resume.status_code == 200
            body = res_resume.json()
            assert body["status"] == "COMPLETED"
            assert body["approvalDecision"] == "APPROVED"
            assert body["checkpointerBackend"] == "POSTGRES_SAVER"
            assert pg_explain_calls["count"] == 1
    finally:
        handle2.close()


def test_emergency_disabled_agent_is_blocked_at_policy_gate(tmp_path):
    graph = ReconciliationAgentGraph(
        checkpointer=_DiskPersistedTestSaver(str(tmp_path / "policy.db")),
        backend_name="SQLITE_TEST",
    )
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


def test_policy_blocks_autonomous_approval_zero_spend_and_missing_total(tmp_path):
    graph = ReconciliationAgentGraph(
        checkpointer=_DiskPersistedTestSaver(str(tmp_path / "gov_strict.db")),
        backend_name="SQLITE_TEST",
    )

    no_human = _sample_input(workflow_run_id="wf-no-human")
    no_human.policy.require_human_approval = False
    res_human = graph.run(no_human)
    assert res_human["status"] == "BLOCKED_POLICY"
    assert res_human["errorCode"] == "HUMAN_APPROVAL_REQUIRED"
    assert res_human["autoApproved"] is False

    zero_spend = _sample_input(workflow_run_id="wf-zero-spend")
    zero_spend.policy.max_spend_per_run_usd = "0"
    res_spend = graph.run(zero_spend)
    assert res_spend["status"] == "BLOCKED_POLICY"
    assert res_spend["errorCode"] == "SPEND_CAP_INVALID"

    missing_total = _sample_input(workflow_run_id="wf-missing-total")
    missing_total.invoice.total_amount = "MISSING"
    res_total = graph.run(missing_total)
    assert res_total["status"] == "FAILED"
    assert res_total["errorCode"] == "MISSING_TOTAL_AMOUNT"


def test_health_reports_degraded_when_database_ping_fails(monkeypatch):
    class _BrokenHandle:
        saver = MemorySaver()
        backend_name = "POSTGRES_SAVER"

        def ping(self) -> bool:
            return False

        def close(self) -> None:
            pass

    monkeypatch.setenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", "orchestrator-secret-123")
    monkeypatch.setattr("app.main.create_postgres_checkpointer", lambda: _BrokenHandle())

    with TestClient(create_app()) as client:
        res = client.get("/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "DEGRADED"
        assert body["databaseHealthy"] is False
        assert body["langgraphCompiled"] is True


def test_liveness_readiness_disabled_docs_correlation_and_rate_limit(monkeypatch, tmp_path):
    class _BrokenHandle:
        saver = MemorySaver()
        backend_name = "POSTGRES_SAVER"

        def ping(self) -> bool:
            return False

        def close(self) -> None:
            pass

    monkeypatch.setenv("RATVIC_AGENT_ORCHESTRATOR_SECRET", "orchestrator-secret-123")
    monkeypatch.setenv("RATVIC_ENABLE_API_DOCS", "false")
    monkeypatch.setenv("RATVIC_RATE_LIMIT_RPM", "2")

    graph = ReconciliationAgentGraph(
        checkpointer=_DiskPersistedTestSaver(str(tmp_path / "rl.db")),
        backend_name="SQLITE_TEST",
    )
    with TestClient(create_app(graph=graph)) as client:
        assert client.get("/docs").status_code == 404
        assert client.get("/openapi.json").status_code == 404
        live = client.get("/health/live", headers={"X-Correlation-Id": "cid-orch-456"})
        assert live.status_code == 200
        assert live.headers["X-Correlation-Id"] == "cid-orch-456"
        assert client.get("/health/ready").status_code == 200

        for _ in range(2):
            res = client.get(
                "/api/v1/workflows/reconciliation/missing-wf",
                params={"organization_id": "org-1"},
                headers={"X-Internal-Service-Secret": "orchestrator-secret-123"},
            )
            assert res.status_code == 404
        throttled = client.get(
            "/api/v1/workflows/reconciliation/missing-wf",
            params={"organization_id": "org-1"},
            headers={"X-Internal-Service-Secret": "orchestrator-secret-123"},
        )
        assert throttled.status_code == 429

    # /health/ready returns 503 when PostgreSQL ping fails
    monkeypatch.setenv("RATVIC_RATE_LIMIT_RPM", "240")
    monkeypatch.setattr("app.main.create_postgres_checkpointer", lambda: _BrokenHandle())
    with TestClient(create_app()) as degraded_client:
        assert degraded_client.get("/health/live").status_code == 200
        assert degraded_client.get("/health/ready").status_code == 503
