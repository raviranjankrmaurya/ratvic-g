// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Authoritative PostgreSQL state for governed LangGraph reconciliation workflow runs.
 * Financial approval and canonical ledger mutations remain exclusively gated behind human sign-off.
 */
@Entity
@Table(name = "agent_workflow_runs")
public class AgentWorkflowRunEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "agent_id", nullable = false)
    private UUID agentId;

    @Column(name = "purchase_order_document_id", nullable = false)
    private UUID purchaseOrderDocumentId;

    @Column(name = "invoice_document_id", nullable = false)
    private UUID invoiceDocumentId;

    @Column(name = "reconciliation_run_id")
    private UUID reconciliationRunId;

    @Column(name = "idempotency_key", nullable = false, length = 128)
    private String idempotencyKey;

    @Column(name = "workflow_name", nullable = false, length = 80)
    private String workflowName = "INVOICE_PO_RECONCILIATION";

    @Column(name = "workflow_version", nullable = false, length = 32)
    private String workflowVersion = "v1";

    @Column(nullable = false, length = 40)
    private String status = "QUEUED";

    @Column(name = "current_stage", nullable = false, length = 80)
    private String currentStage = "DOCUMENT_VALIDATION";

    @Column(name = "execution_mode", nullable = false, length = 40)
    private String executionMode = "LANGGRAPH_RUST";

    @Column(name = "discrepancy_classification", length = 60)
    private String discrepancyClassification;

    @Column(name = "recommended_action", length = 80)
    private String recommendedAction;

    @Column(name = "exception_summary", columnDefinition = "text")
    private String exceptionSummary;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "evidence_refs_json", nullable = false, columnDefinition = "jsonb")
    private List<Map<String, Object>> evidenceRefs = List.of();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "state_snapshot_json", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> stateSnapshot = Map.of();

    @Column(name = "langfuse_trace_id", length = 128)
    private String langfuseTraceId;

    @Column(name = "estimated_cost_usd", nullable = false, precision = 12, scale = 4)
    private BigDecimal estimatedCostUsd = BigDecimal.ZERO;

    @Column(name = "error_code", length = 80)
    private String errorCode;

    @Column(name = "error_message", length = 1000)
    private String errorMessage;

    @Column(name = "triggered_by_user_id")
    private UUID triggeredByUserId;

    @Column(name = "approved_by_user_id")
    private UUID approvedByUserId;

    @Column(name = "approval_decision", length = 32)
    private String approvalDecision;

    @Column(name = "approval_notes", columnDefinition = "text")
    private String approvalNotes;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "resume_status", nullable = false, length = 32)
    private String resumeStatus = "NOT_REQUIRED";

    @Column(name = "resume_attempts", nullable = false)
    private int resumeAttempts = 0;

    @Column(name = "resume_last_error", length = 1000)
    private String resumeLastError;

    @Column(name = "resume_dispatched_at")
    private Instant resumeDispatchedAt;

    @Column(name = "resume_next_attempt_at")
    private Instant resumeNextAttemptAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() { this.updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getAgentId() { return agentId; }
    public void setAgentId(UUID agentId) { this.agentId = agentId; }
    public UUID getPurchaseOrderDocumentId() { return purchaseOrderDocumentId; }
    public void setPurchaseOrderDocumentId(UUID purchaseOrderDocumentId) { this.purchaseOrderDocumentId = purchaseOrderDocumentId; }
    public UUID getInvoiceDocumentId() { return invoiceDocumentId; }
    public void setInvoiceDocumentId(UUID invoiceDocumentId) { this.invoiceDocumentId = invoiceDocumentId; }
    public UUID getReconciliationRunId() { return reconciliationRunId; }
    public void setReconciliationRunId(UUID reconciliationRunId) { this.reconciliationRunId = reconciliationRunId; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public String getWorkflowName() { return workflowName; }
    public void setWorkflowName(String workflowName) { this.workflowName = workflowName; }
    public String getWorkflowVersion() { return workflowVersion; }
    public void setWorkflowVersion(String workflowVersion) { this.workflowVersion = workflowVersion; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCurrentStage() { return currentStage; }
    public void setCurrentStage(String currentStage) { this.currentStage = currentStage; }
    public String getExecutionMode() { return executionMode; }
    public void setExecutionMode(String executionMode) { this.executionMode = executionMode; }
    public String getDiscrepancyClassification() { return discrepancyClassification; }
    public void setDiscrepancyClassification(String discrepancyClassification) { this.discrepancyClassification = discrepancyClassification; }
    public String getRecommendedAction() { return recommendedAction; }
    public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
    public String getExceptionSummary() { return exceptionSummary; }
    public void setExceptionSummary(String exceptionSummary) { this.exceptionSummary = exceptionSummary; }
    public List<Map<String, Object>> getEvidenceRefs() { return evidenceRefs; }
    public void setEvidenceRefs(List<Map<String, Object>> evidenceRefs) { this.evidenceRefs = evidenceRefs; }
    public Map<String, Object> getStateSnapshot() { return stateSnapshot; }
    public void setStateSnapshot(Map<String, Object> stateSnapshot) { this.stateSnapshot = stateSnapshot; }
    public String getLangfuseTraceId() { return langfuseTraceId; }
    public void setLangfuseTraceId(String langfuseTraceId) { this.langfuseTraceId = langfuseTraceId; }
    public BigDecimal getEstimatedCostUsd() { return estimatedCostUsd; }
    public void setEstimatedCostUsd(BigDecimal estimatedCostUsd) { this.estimatedCostUsd = estimatedCostUsd; }
    public String getErrorCode() { return errorCode; }
    public void setErrorCode(String errorCode) { this.errorCode = errorCode; }
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
    public UUID getTriggeredByUserId() { return triggeredByUserId; }
    public void setTriggeredByUserId(UUID triggeredByUserId) { this.triggeredByUserId = triggeredByUserId; }
    public UUID getApprovedByUserId() { return approvedByUserId; }
    public void setApprovedByUserId(UUID approvedByUserId) { this.approvedByUserId = approvedByUserId; }
    public String getApprovalDecision() { return approvalDecision; }
    public void setApprovalDecision(String approvalDecision) { this.approvalDecision = approvalDecision; }
    public String getApprovalNotes() { return approvalNotes; }
    public void setApprovalNotes(String approvalNotes) { this.approvalNotes = approvalNotes; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public String getResumeStatus() { return resumeStatus; }
    public void setResumeStatus(String resumeStatus) { this.resumeStatus = resumeStatus; }
    public int getResumeAttempts() { return resumeAttempts; }
    public void setResumeAttempts(int resumeAttempts) { this.resumeAttempts = resumeAttempts; }
    public String getResumeLastError() { return resumeLastError; }
    public void setResumeLastError(String resumeLastError) { this.resumeLastError = resumeLastError; }
    public Instant getResumeDispatchedAt() { return resumeDispatchedAt; }
    public void setResumeDispatchedAt(Instant resumeDispatchedAt) { this.resumeDispatchedAt = resumeDispatchedAt; }
    public Instant getResumeNextAttemptAt() { return resumeNextAttemptAt; }
    public void setResumeNextAttemptAt(Instant resumeNextAttemptAt) { this.resumeNextAttemptAt = resumeNextAttemptAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
