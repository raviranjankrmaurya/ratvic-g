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
@Table(name = "ai_agent_versions")
public class AiAgentVersionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "agent_id", nullable = false)
    private UUID agentId;

    @Column(nullable = false)
    private int version;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 500)
    private String purpose;

    @Column(name = "operational_role", nullable = false, length = 80)
    private String operationalRole;

    @Column(name = "model_provider", nullable = false, length = 80)
    private String modelProvider;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "allowed_tools_json", nullable = false, columnDefinition = "jsonb")
    private List<String> allowedTools = List.of();

    @Column(name = "require_human_approval", nullable = false)
    private boolean requireHumanApproval = true;

    @Column(name = "max_spend_per_run_usd", nullable = false, precision = 12, scale = 2)
    private BigDecimal maxSpendPerRunUsd = new BigDecimal("25.00");

    @Column(name = "timeout_ms", nullable = false)
    private int timeoutMs = 30000;

    @Column(name = "max_retries", nullable = false)
    private int maxRetries = 2;

    @Column(name = "created_by_email", length = 255)
    private String createdByEmail;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getAgentId() { return agentId; }
    public void setAgentId(UUID agentId) { this.agentId = agentId; }
    public int getVersion() { return version; }
    public void setVersion(int version) { this.version = version; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPurpose() { return purpose; }
    public void setPurpose(String purpose) { this.purpose = purpose; }
    public String getOperationalRole() { return operationalRole; }
    public void setOperationalRole(String operationalRole) { this.operationalRole = operationalRole; }
    public String getModelProvider() { return modelProvider; }
    public void setModelProvider(String modelProvider) { this.modelProvider = modelProvider; }
    public List<String> getAllowedTools() { return allowedTools; }
    public void setAllowedTools(List<String> allowedTools) { this.allowedTools = allowedTools; }
    public boolean isRequireHumanApproval() { return requireHumanApproval; }
    public void setRequireHumanApproval(boolean requireHumanApproval) { this.requireHumanApproval = requireHumanApproval; }
    public BigDecimal getMaxSpendPerRunUsd() { return maxSpendPerRunUsd; }
    public void setMaxSpendPerRunUsd(BigDecimal maxSpendPerRunUsd) { this.maxSpendPerRunUsd = maxSpendPerRunUsd; }
    public int getTimeoutMs() { return timeoutMs; }
    public void setTimeoutMs(int timeoutMs) { this.timeoutMs = timeoutMs; }
    public int getMaxRetries() { return maxRetries; }
    public void setMaxRetries(int maxRetries) { this.maxRetries = maxRetries; }
    public String getCreatedByEmail() { return createdByEmail; }
    public void setCreatedByEmail(String createdByEmail) { this.createdByEmail = createdByEmail; }
    public Instant getCreatedAt() { return createdAt; }
}
