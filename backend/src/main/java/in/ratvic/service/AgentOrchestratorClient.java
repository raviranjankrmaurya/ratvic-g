// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AiStackProbeSupport.ProbeSnapshot;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Authenticated internal HTTP client for the RATVIC LangGraph Agent Orchestrator service.
 */
@Service
public class AgentOrchestratorClient {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RatvicProperties properties;
    private final RestClient restClient;
    private final RestClient healthRestClient;

    public AgentOrchestratorClient(RatvicProperties properties) {
        this.properties = properties;
        int timeoutMs = Math.max(1000, properties.getAgentOrchestrator().getTimeoutMs());
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(Math.min(timeoutMs, 5000)));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.restClient = RestClient.builder().requestFactory(factory).build();

        SimpleClientHttpRequestFactory healthFactory = new SimpleClientHttpRequestFactory();
        healthFactory.setConnectTimeout(Duration.ofMillis(2500));
        healthFactory.setReadTimeout(Duration.ofMillis(4000));
        this.healthRestClient = RestClient.builder().requestFactory(healthFactory).build();
    }

    public boolean isEnabled() {
        return properties.getAgentOrchestrator().isEnabled()
                && AiStackProbeSupport.isHttpUrlValid(properties.getAgentOrchestrator().getBaseUrl());
    }

    public ProbeSnapshot probeHealth() {
        return probeHealth(properties.getCookies().isSecure());
    }

    public ProbeSnapshot probeHealth(boolean productionEnvironment) {
        var cfg = properties.getAgentOrchestrator();
        Optional<ProbeSnapshot> preCheck = AiStackProbeSupport.validateServiceConfiguration(
                "LangGraph agent orchestrator",
                cfg.isEnabled(),
                cfg.getBaseUrl(),
                cfg.getInternalSecret(),
                "RATVIC_AGENT_ORCHESTRATOR_ENABLED",
                "RATVIC_AGENT_ORCHESTRATOR_URL",
                "RATVIC_AGENT_ORCHESTRATOR_SECRET",
                productionEnvironment);
        if (preCheck.isPresent()) {
            return preCheck.get();
        }

        String baseUrl = cfg.getBaseUrl();
        String deploymentMode = AiStackProbeSupport.classifyDeploymentMode(true, baseUrl);
        long start = System.nanoTime();
        try {
            Map<String, Object> res = AiStackProbeSupport.executeWithBoundedRetry(
                    cfg.getMaxRetries(), 100L, () -> healthRestClient.get()
                            .uri(baseUrl + "/health")
                            .retrieve()
                            .body(MAP_TYPE));
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            if (res == null) {
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_DEGRADED, true, false, baseUrl + "/health", latencyMs,
                        "CONFIGURED", deploymentMode,
                        "LangGraph orchestrator /health returned an empty response body.", Map.of());
            }

            boolean authConfigured = !Boolean.FALSE.equals(res.get("authConfigured"));
            if (!authConfigured) {
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_MISCONFIGURED, true, false, baseUrl + "/health", latencyMs,
                        "REMOTE_AUTH_MISCONFIGURED", deploymentMode,
                        "LangGraph orchestrator is running without RATVIC_AGENT_ORCHESTRATOR_SECRET.",
                        sanitizeDetails(res));
            }

            boolean compiled = Boolean.TRUE.equals(res.get("langgraphCompiled"));
            boolean dbHealthy = !Boolean.FALSE.equals(res.get("databaseHealthy"));
            String backend = String.valueOf(res.getOrDefault("checkpointerBackend", "UNINITIALIZED"));
            String remoteStatus = String.valueOf(res.getOrDefault("status", "DOWN"));
            boolean up = "UP".equalsIgnoreCase(remoteStatus)
                    || "OK".equalsIgnoreCase(remoteStatus)
                    || "HEALTHY".equalsIgnoreCase(remoteStatus);

            if (up && compiled && dbHealthy && !"UNINITIALIZED".equalsIgnoreCase(backend)) {
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_HEALTHY, true, true, baseUrl + "/health", latencyMs,
                        "CONFIGURED", deploymentMode,
                        "LangGraph state machine and durable PostgreSQL checkpointer verified (" + backend + ").",
                        sanitizeDetails(res));
            }

            String degradedReason = !dbHealthy
                    ? "LangGraph PostgreSQL checkpointer database check failed."
                    : (!compiled || "UNINITIALIZED".equalsIgnoreCase(backend))
                            ? "LangGraph compiled graph or checkpointer is uninitialized (" + backend + ")."
                            : "LangGraph orchestrator reported degraded status: " + remoteStatus;
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_DEGRADED, true, false, baseUrl + "/health", latencyMs,
                    "CONFIGURED", deploymentMode, degradedReason, sanitizeDetails(res));
        } catch (RestClientResponseException ex) {
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            int code = ex.getStatusCode().value();
            if (code == 401 || code == 403) {
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_MISCONFIGURED, true, false, baseUrl + "/health", latencyMs,
                        "REMOTE_AUTH_MISCONFIGURED", deploymentMode,
                        "LangGraph orchestrator rejected credentials (HTTP " + code + ").",
                        Map.of("httpStatus", code));
            }
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health", latencyMs,
                    "CONFIGURED", deploymentMode,
                    "LangGraph orchestrator returned HTTP " + code + " from /health.",
                    Map.of("httpStatus", code));
        } catch (Exception ex) {
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health", latencyMs,
                    "CONFIGURED", deploymentMode,
                    "LangGraph orchestrator unreachable at " + baseUrl + " (" + ex.getClass().getSimpleName() + ").",
                    Map.of("errorType", ex.getClass().getSimpleName()));
        }
    }

    public Map<String, Object> health() {
        return probeHealth().toHealthMap();
    }

    public Map<String, Object> runReconciliationWorkflow(Map<String, Object> payload) {
        String secret = requireInternalSecret();
        Map<String, Object> res = AiStackProbeSupport.executeWithBoundedRetry(
                properties.getAgentOrchestrator().getMaxRetries(), 150L, () -> restClient.post()
                        .uri(properties.getAgentOrchestrator().getBaseUrl() + "/api/v1/workflows/reconciliation/run")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Internal-Service-Secret", secret)
                        .body(payload)
                        .retrieve()
                        .body(MAP_TYPE));
        if (res == null) {
            throw new IllegalStateException("Agent orchestrator returned an empty workflow response.");
        }
        return res;
    }

    public Map<String, Object> resumeReconciliationWorkflow(Map<String, Object> payload) {
        String secret = requireInternalSecret();
        Map<String, Object> res = AiStackProbeSupport.executeWithBoundedRetry(
                properties.getAgentOrchestrator().getMaxRetries(), 150L, () -> restClient.post()
                        .uri(properties.getAgentOrchestrator().getBaseUrl() + "/api/v1/workflows/reconciliation/resume")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Internal-Service-Secret", secret)
                        .body(payload)
                        .retrieve()
                        .body(MAP_TYPE));
        if (res == null) {
            throw new IllegalStateException("Agent orchestrator returned an empty resume response.");
        }
        return res;
    }

    private String requireInternalSecret() {
        String secret = properties.getAgentOrchestrator().getInternalSecret();
        if (!StringUtils.hasText(secret)) {
            throw new IllegalStateException(
                    "RATVIC_AGENT_ORCHESTRATOR_SECRET must be configured when agent-orchestrator is enabled.");
        }
        return secret.trim();
    }

    private static Map<String, Object> sanitizeDetails(Map<String, Object> res) {
        Map<String, Object> details = new LinkedHashMap<>();
        for (String key : List.of("service", "authConfigured", "langgraphCompiled", "checkpointerBackend", "databaseHealthy")) {
            if (res.containsKey(key)) {
                details.put(key, res.get(key));
            }
        }
        return details;
    }
}
