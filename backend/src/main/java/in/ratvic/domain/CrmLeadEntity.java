// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "crm_leads")
public class CrmLeadEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 255)
    private String email;

    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;

    @Column(name = "company_name", nullable = false, length = 200)
    private String companyName;

    @Column(length = 40)
    private String phone;

    @Column(name = "job_title", length = 160)
    private String jobTitle;

    @Column(length = 120)
    private String industry;

    @Column(length = 80)
    private String country;

    @Column(length = 80)
    private String city;

    @Column(name = "lead_source", nullable = false, length = 80)
    private String leadSource = "MANUAL";

    @Column(name = "reference_type", nullable = false, length = 80)
    private String referenceType = "CRM_MANUAL";

    @Column(name = "reference_id", nullable = false)
    private UUID referenceId = UUID.randomUUID();

    @Column(name = "qualification_stage", nullable = false, length = 60)
    private String qualificationStage = "INBOUND_NEW";

    @Column(nullable = false, length = 20)
    private String priority = "MEDIUM";

    @Column(name = "owner_email", length = 255)
    private String ownerEmail;

    @Column(name = "next_followup_at")
    private Instant nextFollowupAt;

    @Column(name = "estimated_value_usd", precision = 14, scale = 2)
    private BigDecimal estimatedValueUsd;

    @Column(nullable = false, length = 10)
    private String currency = "USD";

    @Column(columnDefinition = "text")
    private String notes;

    @Column(name = "converted_contact_id")
    private UUID convertedContactId;

    @Column(name = "converted_company_id")
    private UUID convertedCompanyId;

    @Column(name = "converted_deal_id")
    private UUID convertedDealId;

    @Column(name = "converted_at")
    private Instant convertedAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "metadata_json", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> metadataJson = Map.of();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }
    public String getIndustry() { return industry; }
    public void setIndustry(String industry) { this.industry = industry; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getLeadSource() { return leadSource; }
    public void setLeadSource(String leadSource) { this.leadSource = leadSource; }
    public String getReferenceType() { return referenceType; }
    public void setReferenceType(String referenceType) { this.referenceType = referenceType; }
    public UUID getReferenceId() { return referenceId; }
    public void setReferenceId(UUID referenceId) { this.referenceId = referenceId; }
    public String getQualificationStage() { return qualificationStage; }
    public void setQualificationStage(String qualificationStage) { this.qualificationStage = qualificationStage; }
    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
    public String getOwnerEmail() { return ownerEmail; }
    public void setOwnerEmail(String ownerEmail) { this.ownerEmail = ownerEmail; }
    public Instant getNextFollowupAt() { return nextFollowupAt; }
    public void setNextFollowupAt(Instant nextFollowupAt) { this.nextFollowupAt = nextFollowupAt; }
    public BigDecimal getEstimatedValueUsd() { return estimatedValueUsd; }
    public void setEstimatedValueUsd(BigDecimal estimatedValueUsd) { this.estimatedValueUsd = estimatedValueUsd; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public UUID getConvertedContactId() { return convertedContactId; }
    public void setConvertedContactId(UUID convertedContactId) { this.convertedContactId = convertedContactId; }
    public UUID getConvertedCompanyId() { return convertedCompanyId; }
    public void setConvertedCompanyId(UUID convertedCompanyId) { this.convertedCompanyId = convertedCompanyId; }
    public UUID getConvertedDealId() { return convertedDealId; }
    public void setConvertedDealId(UUID convertedDealId) { this.convertedDealId = convertedDealId; }
    public Instant getConvertedAt() { return convertedAt; }
    public void setConvertedAt(Instant convertedAt) { this.convertedAt = convertedAt; }
    public Map<String, Object> getMetadataJson() { return metadataJson; }
    public void setMetadataJson(Map<String, Object> metadataJson) { this.metadataJson = metadataJson; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
