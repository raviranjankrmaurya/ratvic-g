// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "crm_proposals")
public class CrmProposalEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "proposal_number", length = 40)
    private String proposalNumber;

    @Column(name = "deal_id")
    private UUID dealId;

    @Column(name = "company_id")
    private UUID companyId;

    @Column(name = "contact_id")
    private UUID contactId;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 40)
    private String status = "DRAFT";

    @Column(name = "total_value_usd", nullable = false, precision = 14, scale = 2)
    private BigDecimal totalValueUsd = BigDecimal.ZERO;

    @Column(nullable = false, length = 10)
    private String currency = "USD";

    @Column(nullable = false)
    private int version = 1;

    @Column(name = "valid_until")
    private LocalDate validUntil;

    @Column(name = "scope_summary", columnDefinition = "text")
    private String scopeSummary;

    @Column(columnDefinition = "text")
    private String deliverables;

    @Column(name = "payment_terms", columnDefinition = "text")
    private String paymentTerms;

    @Column(name = "owner_email", length = 255)
    private String ownerEmail;

    @Column(name = "sent_at")
    private Instant sentAt;

    @Column(name = "accepted_at")
    private Instant acceptedAt;

    @Column(name = "rejected_reason", columnDefinition = "text")
    private String rejectedReason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "line_items_json", nullable = false, columnDefinition = "jsonb")
    private List<Map<String, Object>> lineItemsJson = List.of();

    @Column(name = "subtotal_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal subtotalAmount = BigDecimal.ZERO;

    @Column(name = "tax_rate_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal taxRatePct = BigDecimal.ZERO;

    @Column(name = "tax_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal taxAmount = BigDecimal.ZERO;

    @Column(name = "approval_status", nullable = false, length = 32)
    private String approvalStatus = "DRAFT";

    @Column(name = "approved_by_email", length = 255)
    private String approvedByEmail;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "share_token_hash", length = 128)
    private String shareTokenHash;

    @Column(name = "viewed_count", nullable = false)
    private int viewedCount = 0;

    @Column(name = "last_viewed_at")
    private Instant lastViewedAt;

    @Column(name = "viewed_at")
    private Instant viewedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getProposalNumber() { return proposalNumber; }
    public void setProposalNumber(String proposalNumber) { this.proposalNumber = proposalNumber; }
    public UUID getDealId() { return dealId; }
    public void setDealId(UUID dealId) { this.dealId = dealId; }
    public UUID getCompanyId() { return companyId; }
    public void setCompanyId(UUID companyId) { this.companyId = companyId; }
    public UUID getContactId() { return contactId; }
    public void setContactId(UUID contactId) { this.contactId = contactId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public BigDecimal getTotalValueUsd() { return totalValueUsd; }
    public void setTotalValueUsd(BigDecimal totalValueUsd) { this.totalValueUsd = totalValueUsd; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public int getVersion() { return version; }
    public void setVersion(int version) { this.version = version; }
    public LocalDate getValidUntil() { return validUntil; }
    public void setValidUntil(LocalDate validUntil) { this.validUntil = validUntil; }
    public String getScopeSummary() { return scopeSummary; }
    public void setScopeSummary(String scopeSummary) { this.scopeSummary = scopeSummary; }
    public String getDeliverables() { return deliverables; }
    public void setDeliverables(String deliverables) { this.deliverables = deliverables; }
    public String getPaymentTerms() { return paymentTerms; }
    public void setPaymentTerms(String paymentTerms) { this.paymentTerms = paymentTerms; }
    public String getOwnerEmail() { return ownerEmail; }
    public void setOwnerEmail(String ownerEmail) { this.ownerEmail = ownerEmail; }
    public Instant getSentAt() { return sentAt; }
    public void setSentAt(Instant sentAt) { this.sentAt = sentAt; }
    public Instant getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(Instant acceptedAt) { this.acceptedAt = acceptedAt; }
    public String getRejectedReason() { return rejectedReason; }
    public void setRejectedReason(String rejectedReason) { this.rejectedReason = rejectedReason; }
    public List<Map<String, Object>> getLineItemsJson() { return lineItemsJson; }
    public void setLineItemsJson(List<Map<String, Object>> lineItemsJson) { this.lineItemsJson = lineItemsJson == null ? List.of() : lineItemsJson; }
    public BigDecimal getSubtotalAmount() { return subtotalAmount; }
    public void setSubtotalAmount(BigDecimal subtotalAmount) { this.subtotalAmount = subtotalAmount; }
    public BigDecimal getTaxRatePct() { return taxRatePct; }
    public void setTaxRatePct(BigDecimal taxRatePct) { this.taxRatePct = taxRatePct; }
    public BigDecimal getTaxAmount() { return taxAmount; }
    public void setTaxAmount(BigDecimal taxAmount) { this.taxAmount = taxAmount; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public String getApprovedByEmail() { return approvedByEmail; }
    public void setApprovedByEmail(String approvedByEmail) { this.approvedByEmail = approvedByEmail; }
    public Instant getApprovedAt() { return approvedAt; }
    public void setApprovedAt(Instant approvedAt) { this.approvedAt = approvedAt; }
    public String getShareTokenHash() { return shareTokenHash; }
    public void setShareTokenHash(String shareTokenHash) { this.shareTokenHash = shareTokenHash; }
    public int getViewedCount() { return viewedCount; }
    public void setViewedCount(int viewedCount) { this.viewedCount = viewedCount; }
    public Instant getLastViewedAt() { return lastViewedAt; }
    public void setLastViewedAt(Instant lastViewedAt) { this.lastViewedAt = lastViewedAt; }
    public Instant getViewedAt() { return viewedAt; }
    public void setViewedAt(Instant viewedAt) { this.viewedAt = viewedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
