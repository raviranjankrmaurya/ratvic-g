// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "ai_agents")
public class AiAgentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 500)
    private String purpose;

    @Column(name = "model_provider", nullable = false, length = 80)
    private String modelProvider = "OpenAI / Spring AI Gateway";

    @Column(nullable = false, length = 40)
    private String status = "ACTIVE";

    @Column(name = "require_human_approval", nullable = false)
    private boolean requireHumanApproval = true;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "allowed_tools_json", nullable = false, columnDefinition = "jsonb")
    private List<String> allowedTools = List.of("erp_read_po", "reconcile_invoice");

    @Column(name = "max_spend_per_run_usd", nullable = false, precision = 12, scale = 2)
    private BigDecimal maxSpendPerRunUsd = new BigDecimal("25.00");

    @Column(name = "monthly_budget_usd", nullable = false, precision = 14, scale = 2)
    private BigDecimal monthlyBudgetUsd = new BigDecimal("500.00");

    @Column(name = "disabled_reason", length = 320)
    private String disabledReason;

    @Column(name = "disabled_by_email", length = 255)
    private String disabledByEmail;

    @Column(name = "disabled_at")
    private Instant disabledAt;

    @Column(name = "last_run_at")
    private Instant lastRunAt;

    @Column(name = "operational_role", nullable = false, length = 80)
    private String operationalRole = "RECONCILIATION_ANALYST";

    @Column(nullable = false)
    private int version = 1;

    @Column(name = "timeout_ms", nullable = false)
    private int timeoutMs = 30000;

    @Column(name = "max_retries", nullable = false)
    private int maxRetries = 2;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Transient
    private String operationalReadiness = "DISABLED";

    @Transient
    private List<String> readinessReasons = List.of();

    @PreUpdate
    void onUpdate() { this.updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPurpose() { return purpose; }
    public void setPurpose(String purpose) { this.purpose = purpose; }
    public String getModelProvider() { return modelProvider; }
    public void setModelProvider(String modelProvider) { this.modelProvider = modelProvider; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public boolean isRequireHumanApproval() { return requireHumanApproval; }
    public void setRequireHumanApproval(boolean requireHumanApproval) { this.requireHumanApproval = requireHumanApproval; }
    public List<String> getAllowedTools() { return allowedTools; }
    public void setAllowedTools(List<String> allowedTools) { this.allowedTools = allowedTools; }
    public BigDecimal getMaxSpendPerRunUsd() { return maxSpendPerRunUsd; }
    public void setMaxSpendPerRunUsd(BigDecimal maxSpendPerRunUsd) { this.maxSpendPerRunUsd = maxSpendPerRunUsd; }
    public BigDecimal getMonthlyBudgetUsd() { return monthlyBudgetUsd; }
    public void setMonthlyBudgetUsd(BigDecimal monthlyBudgetUsd) { this.monthlyBudgetUsd = monthlyBudgetUsd; }
    public String getDisabledReason() { return disabledReason; }
    public void setDisabledReason(String disabledReason) { this.disabledReason = disabledReason; }
    public String getDisabledByEmail() { return disabledByEmail; }
    public void setDisabledByEmail(String disabledByEmail) { this.disabledByEmail = disabledByEmail; }
    public Instant getDisabledAt() { return disabledAt; }
    public void setDisabledAt(Instant disabledAt) { this.disabledAt = disabledAt; }
    public Instant getLastRunAt() { return lastRunAt; }
    public void setLastRunAt(Instant lastRunAt) { this.lastRunAt = lastRunAt; }
    public String getOperationalRole() { return operationalRole; }
    public void setOperationalRole(String operationalRole) { this.operationalRole = operationalRole; }
    public int getVersion() { return version; }
    public void setVersion(int version) { this.version = version; }
    public int getTimeoutMs() { return timeoutMs; }
    public void setTimeoutMs(int timeoutMs) { this.timeoutMs = timeoutMs; }
    public int getMaxRetries() { return maxRetries; }
    public void setMaxRetries(int maxRetries) { this.maxRetries = maxRetries; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public String getOperationalReadiness() { return operationalReadiness; }
    public void setOperationalReadiness(String operationalReadiness) { this.operationalReadiness = operationalReadiness; }
    public List<String> getReadinessReasons() { return readinessReasons; }
    public void setReadinessReasons(List<String> readinessReasons) { this.readinessReasons = readinessReasons; }
}
