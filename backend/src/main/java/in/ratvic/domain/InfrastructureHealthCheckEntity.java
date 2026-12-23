// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.Map;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "infrastructure_health_checks")
public class InfrastructureHealthCheckEntity {
    @Id
    @Column(name = "service_name", nullable = false, length = 80)
    private String serviceName;

    @Column(nullable = false, length = 32)
    private String status;

    @Column(name = "latency_ms")
    private Long latencyMs;

    @Column(name = "endpoint_or_target", length = 255)
    private String endpointOrTarget;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "configuration_status", length = 48)
    private String configurationStatus;

    @Column(name = "deployment_mode", length = 48)
    private String deploymentMode;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "details_json", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> details = Map.of();

    @Column(name = "last_checked_at", nullable = false)
    private Instant lastCheckedAt = Instant.now();

    @Column(name = "last_success_at")
    private Instant lastSuccessAt;

    @Column(name = "last_failure_at")
    private Instant lastFailureAt;

    public String getServiceName() { return serviceName; }
    public void setServiceName(String serviceName) { this.serviceName = serviceName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Long getLatencyMs() { return latencyMs; }
    public void setLatencyMs(Long latencyMs) { this.latencyMs = latencyMs; }
    public String getEndpointOrTarget() { return endpointOrTarget; }
    public void setEndpointOrTarget(String endpointOrTarget) { this.endpointOrTarget = endpointOrTarget; }
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
    public String getConfigurationStatus() { return configurationStatus; }
    public void setConfigurationStatus(String configurationStatus) { this.configurationStatus = configurationStatus; }
    public String getDeploymentMode() { return deploymentMode; }
    public void setDeploymentMode(String deploymentMode) { this.deploymentMode = deploymentMode; }
    public Map<String, Object> getDetails() { return details; }
    public void setDetails(Map<String, Object> details) { this.details = details == null ? Map.of() : details; }
    public Instant getLastCheckedAt() { return lastCheckedAt; }
    public void setLastCheckedAt(Instant lastCheckedAt) { this.lastCheckedAt = lastCheckedAt; }
    public Instant getLastSuccessAt() { return lastSuccessAt; }
    public void setLastSuccessAt(Instant lastSuccessAt) { this.lastSuccessAt = lastSuccessAt; }
    public Instant getLastFailureAt() { return lastFailureAt; }
    public void setLastFailureAt(Instant lastFailureAt) { this.lastFailureAt = lastFailureAt; }
}
