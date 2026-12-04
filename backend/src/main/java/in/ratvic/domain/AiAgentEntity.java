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

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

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
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
