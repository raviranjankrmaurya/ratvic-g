// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "crm_contacts")
public class CrmContactEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "company_id")
    private UUID companyId;

    @Column(name = "company_name", length = 200)
    private String companyName;

    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(length = 40)
    private String phone;

    @Column(name = "job_title", length = 160)
    private String jobTitle;

    @Column(length = 80)
    private String country;

    @Column(length = 80)
    private String city;

    @Column(name = "owner_email", length = 255)
    private String ownerEmail;

    @Column(name = "lifecycle_stage", nullable = false, length = 40)
    private String lifecycleStage = "LEAD";

    @Column(name = "marketing_consent", nullable = false)
    private boolean marketingConsent = false;

    @Column(name = "consent_status", nullable = false, length = 40)
    private String consentStatus = "NOT_CONSENTED";

    @Column(name = "consent_source", length = 120)
    private String consentSource;

    @Column(name = "consent_captured_at")
    private Instant consentCapturedAt;

    @Column(name = "consent_withdrawn_at")
    private Instant consentWithdrawnAt;

    @Column(name = "consent_policy_version", length = 60)
    private String consentPolicyVersion;

    @Column(nullable = false)
    private boolean suppressed = false;

    @Column(columnDefinition = "text")
    private String notes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getCompanyId() { return companyId; }
    public void setCompanyId(UUID companyId) { this.companyId = companyId; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getOwnerEmail() { return ownerEmail; }
    public void setOwnerEmail(String ownerEmail) { this.ownerEmail = ownerEmail; }
    public String getLifecycleStage() { return lifecycleStage; }
    public void setLifecycleStage(String lifecycleStage) { this.lifecycleStage = lifecycleStage; }
    public boolean isMarketingConsent() { return marketingConsent; }
    public void setMarketingConsent(boolean marketingConsent) { this.marketingConsent = marketingConsent; }
    public String getConsentStatus() { return consentStatus; }
    public void setConsentStatus(String consentStatus) { this.consentStatus = consentStatus; }
    public String getConsentSource() { return consentSource; }
    public void setConsentSource(String consentSource) { this.consentSource = consentSource; }
    public Instant getConsentCapturedAt() { return consentCapturedAt; }
    public void setConsentCapturedAt(Instant consentCapturedAt) { this.consentCapturedAt = consentCapturedAt; }
    public Instant getConsentWithdrawnAt() { return consentWithdrawnAt; }
    public void setConsentWithdrawnAt(Instant consentWithdrawnAt) { this.consentWithdrawnAt = consentWithdrawnAt; }
    public String getConsentPolicyVersion() { return consentPolicyVersion; }
    public void setConsentPolicyVersion(String consentPolicyVersion) { this.consentPolicyVersion = consentPolicyVersion; }
    public boolean isSuppressed() { return suppressed; }
    public void setSuppressed(boolean suppressed) { this.suppressed = suppressed; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
