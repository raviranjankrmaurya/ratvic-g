// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "onboarding_profiles")
public class OnboardingProfileEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(name = "company_name", length = 200)
    private String companyName;

    @Column(length = 120)
    private String industry;

    @Column(name = "team_size", length = 60)
    private String teamSize;

    @Column(name = "primary_use_case", length = 160)
    private String primaryUseCase;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "erp_systems", nullable = false, columnDefinition = "jsonb")
    private List<String> erpSystems = List.of();

    @Column(name = "deployment_preference", length = 80)
    private String deploymentPreference;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "compliance_requirements", nullable = false, columnDefinition = "jsonb")
    private List<String> complianceRequirements = List.of();

    @Column(nullable = false)
    private boolean skipped = false;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() { this.updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getIndustry() { return industry; }
    public void setIndustry(String industry) { this.industry = industry; }
    public String getTeamSize() { return teamSize; }
    public void setTeamSize(String teamSize) { this.teamSize = teamSize; }
    public String getPrimaryUseCase() { return primaryUseCase; }
    public void setPrimaryUseCase(String primaryUseCase) { this.primaryUseCase = primaryUseCase; }
    public List<String> getErpSystems() { return erpSystems; }
    public void setErpSystems(List<String> erpSystems) { this.erpSystems = erpSystems; }
    public String getDeploymentPreference() { return deploymentPreference; }
    public void setDeploymentPreference(String deploymentPreference) { this.deploymentPreference = deploymentPreference; }
    public List<String> getComplianceRequirements() { return complianceRequirements; }
    public void setComplianceRequirements(List<String> complianceRequirements) { this.complianceRequirements = complianceRequirements; }
    public boolean isSkipped() { return skipped; }
    public void setSkipped(boolean skipped) { this.skipped = skipped; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
