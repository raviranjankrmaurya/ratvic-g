// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Tenant-scoped AI model routing and budget policy controlling LiteLLM and Langfuse behavior.
 */
@Entity
@Table(name = "ai_gateway_policies")
public class AiGatewayPolicyEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false, unique = true)
    private UUID organizationId;

    @Column(name = "routing_mode", nullable = false, length = 32)
    private String routingMode = "DIRECT";

    @Column(name = "preferred_model", length = 120)
    private String preferredModel;

    @Column(name = "fallback_model", length = 120)
    private String fallbackModel;

    @Column(name = "daily_budget_usd", nullable = false, precision = 12, scale = 4)
    private BigDecimal dailyBudgetUsd = new BigDecimal("25.0000");

    @Column(name = "max_requests_per_minute", nullable = false)
    private int maxRequestsPerMinute = 60;

    @Column(name = "allow_fallback_models", nullable = false)
    private boolean allowFallbackModels = true;

    @Column(name = "redact_pii_in_traces", nullable = false)
    private boolean redactPiiInTraces = true;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() { this.updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public String getRoutingMode() { return routingMode; }
    public void setRoutingMode(String routingMode) { this.routingMode = routingMode; }
    public String getPreferredModel() { return preferredModel; }
    public void setPreferredModel(String preferredModel) { this.preferredModel = preferredModel; }
    public String getFallbackModel() { return fallbackModel; }
    public void setFallbackModel(String fallbackModel) { this.fallbackModel = fallbackModel; }
    public BigDecimal getDailyBudgetUsd() { return dailyBudgetUsd; }
    public void setDailyBudgetUsd(BigDecimal dailyBudgetUsd) { this.dailyBudgetUsd = dailyBudgetUsd; }
    public int getMaxRequestsPerMinute() { return maxRequestsPerMinute; }
    public void setMaxRequestsPerMinute(int maxRequestsPerMinute) { this.maxRequestsPerMinute = maxRequestsPerMinute; }
    public boolean isAllowFallbackModels() { return allowFallbackModels; }
    public void setAllowFallbackModels(boolean allowFallbackModels) { this.allowFallbackModels = allowFallbackModels; }
    public boolean isRedactPiiInTraces() { return redactPiiInTraces; }
    public void setRedactPiiInTraces(boolean redactPiiInTraces) { this.redactPiiInTraces = redactPiiInTraces; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
