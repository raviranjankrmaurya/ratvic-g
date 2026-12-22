// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import in.ratvic.web.dto.ReconcileDtos.LineComparisonDto;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "reconciliation_runs")
public class ReconciliationRunEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "purchase_order_number", nullable = false, length = 120)
    private String purchaseOrderNumber;

    @Column(name = "invoice_number", nullable = false, length = 120)
    private String invoiceNumber;

    @Column(nullable = false, length = 12)
    private String currency = "INR";

    @Column(nullable = false, length = 60)
    private String decision;

    @Column(name = "approval_status", nullable = false, length = 40)
    private String approvalStatus = "PENDING_APPROVAL";

    @Column(name = "po_grand_total", nullable = false, precision = 16, scale = 2)
    private BigDecimal poGrandTotal;

    @Column(name = "invoice_grand_total", nullable = false, precision = 16, scale = 2)
    private BigDecimal invoiceGrandTotal;

    @Column(name = "total_variance", nullable = false, precision = 16, scale = 2)
    private BigDecimal totalVariance;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "exceptions_json", nullable = false, columnDefinition = "jsonb")
    private List<String> exceptions = List.of();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "line_comparisons_json", nullable = false, columnDefinition = "jsonb")
    private List<LineComparisonDto> lineComparisons = List.of();

    @Column(name = "audit_digest_sha256", nullable = false, length = 128)
    private String auditDigestSha256;

    @Column(name = "execution_mode", nullable = false, length = 40)
    private String executionMode = "RUST_ENGINE";

    @Column(name = "purchase_order_document_id")
    private UUID purchaseOrderDocumentId;

    @Column(name = "invoice_document_id")
    private UUID invoiceDocumentId;

    @Column(name = "purchase_order_storage_key", length = 512)
    private String purchaseOrderStorageKey;

    @Column(name = "invoice_storage_key", length = 512)
    private String invoiceStorageKey;

    @Column(name = "reviewed_by_user_id")
    private UUID reviewedByUserId;

    @Column(name = "reviewed_by_email", length = 255)
    private String reviewedByEmail;

    @Column(name = "review_notes", columnDefinition = "text")
    private String reviewNotes;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public String getPurchaseOrderNumber() { return purchaseOrderNumber; }
    public void setPurchaseOrderNumber(String purchaseOrderNumber) { this.purchaseOrderNumber = purchaseOrderNumber; }
    public String getInvoiceNumber() { return invoiceNumber; }
    public void setInvoiceNumber(String invoiceNumber) { this.invoiceNumber = invoiceNumber; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getDecision() { return decision; }
    public void setDecision(String decision) { this.decision = decision; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public BigDecimal getPoGrandTotal() { return poGrandTotal; }
    public void setPoGrandTotal(BigDecimal poGrandTotal) { this.poGrandTotal = poGrandTotal; }
    public BigDecimal getInvoiceGrandTotal() { return invoiceGrandTotal; }
    public void setInvoiceGrandTotal(BigDecimal invoiceGrandTotal) { this.invoiceGrandTotal = invoiceGrandTotal; }
    public BigDecimal getTotalVariance() { return totalVariance; }
    public void setTotalVariance(BigDecimal totalVariance) { this.totalVariance = totalVariance; }
    public List<String> getExceptions() { return exceptions; }
    public void setExceptions(List<String> exceptions) { this.exceptions = exceptions; }
    public List<LineComparisonDto> getLineComparisons() { return lineComparisons; }
    public void setLineComparisons(List<LineComparisonDto> lineComparisons) { this.lineComparisons = lineComparisons; }
    public String getAuditDigestSha256() { return auditDigestSha256; }
    public void setAuditDigestSha256(String auditDigestSha256) { this.auditDigestSha256 = auditDigestSha256; }
    public String getExecutionMode() { return executionMode; }
    public void setExecutionMode(String executionMode) { this.executionMode = executionMode; }
    public UUID getPurchaseOrderDocumentId() { return purchaseOrderDocumentId; }
    public void setPurchaseOrderDocumentId(UUID value) { this.purchaseOrderDocumentId = value; }
    public UUID getInvoiceDocumentId() { return invoiceDocumentId; }
    public void setInvoiceDocumentId(UUID value) { this.invoiceDocumentId = value; }
    public String getPurchaseOrderStorageKey() { return purchaseOrderStorageKey; }
    public void setPurchaseOrderStorageKey(String value) { this.purchaseOrderStorageKey = value; }
    public String getInvoiceStorageKey() { return invoiceStorageKey; }
    public void setInvoiceStorageKey(String value) { this.invoiceStorageKey = value; }
    public UUID getReviewedByUserId() { return reviewedByUserId; }
    public void setReviewedByUserId(UUID reviewedByUserId) { this.reviewedByUserId = reviewedByUserId; }
    public String getReviewedByEmail() { return reviewedByEmail; }
    public void setReviewedByEmail(String reviewedByEmail) { this.reviewedByEmail = reviewedByEmail; }
    public String getReviewNotes() { return reviewNotes; }
    public void setReviewNotes(String reviewNotes) { this.reviewNotes = reviewNotes; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant reviewedAt) { this.reviewedAt = reviewedAt; }
    public Instant getCreatedAt() { return createdAt; }
}
