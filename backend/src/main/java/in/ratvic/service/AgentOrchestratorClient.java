// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import java.time.Duration;
import java.util.Map;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

/**
 * Authenticated internal HTTP client for the RATVIC LangGraph Agent Orchestrator service.
 */
@Service
public class AgentOrchestratorClient {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RatvicProperties properties;
    private final RestClient restClient;

    public AgentOrchestratorClient(RatvicProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeoutMs = Math.max(1000, properties.getAgentOrchestrator().getTimeoutMs());
        factory.setConnectTimeout(Duration.ofMillis(Math.min(timeoutMs, 5000)));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isEnabled() {
        return properties.getAgentOrchestrator().isEnabled()
                && StringUtils.hasText(properties.getAgentOrchestrator().getBaseUrl());
    }

    public Map<String, Object> health() {
        if (!isEnabled()) {
            return Map.of("status", "DISABLED", "enabled", false);
        }
        try {
            Map<String, Object> res = restClient.get()
                    .uri(properties.getAgentOrchestrator().getBaseUrl() + "/health")
                    .retrieve()
                    .body(MAP_TYPE);
            return res == null ? Map.of("status", "DOWN", "enabled", true) : res;
        } catch (Exception ex) {
            return Map.of("status", "DOWN", "enabled", true, "errorType", ex.getClass().getSimpleName());
        }
    }

    public Map<String, Object> runReconciliationWorkflow(Map<String, Object> payload) {
        String secret = requireInternalSecret();
        Map<String, Object> res = restClient.post()
                .uri(properties.getAgentOrchestrator().getBaseUrl() + "/api/v1/workflows/reconciliation/run")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Internal-Service-Secret", secret)
                .body(payload)
                .retrieve()
                .body(MAP_TYPE);
        if (res == null) {
            throw new IllegalStateException("Agent orchestrator returned an empty workflow response.");
        }
        return res;
    }

    public Map<String, Object> resumeReconciliationWorkflow(Map<String, Object> payload) {
        String secret = requireInternalSecret();
        Map<String, Object> res = restClient.post()
                .uri(properties.getAgentOrchestrator().getBaseUrl() + "/api/v1/workflows/reconciliation/resume")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Internal-Service-Secret", secret)
                .body(payload)
                .retrieve()
                .body(MAP_TYPE);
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
}
