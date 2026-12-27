// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AiStackProbeSupport.ProbeSnapshot;
import in.ratvic.service.AiStackProbeSupport.ServiceCircuitBreaker;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Client for the pinned internal LiteLLM gateway. Keeps tenant BYOK keys strictly in request memory
 * without permitting arbitrary caller-supplied outbound URLs (preventing SSRF).
 */
@Service
public class LiteLlmGatewayClient {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RatvicProperties properties;
    private final RestClient restClient;
    private final RestClient healthRestClient;
    private final ServiceCircuitBreaker circuitBreaker =
            new ServiceCircuitBreaker("LITELLM_AI_GATEWAY", 5, 30_000L);

    public LiteLlmGatewayClient(RatvicProperties properties) {
        this.properties = properties;
        int timeoutMs = Math.max(1000, properties.getLiteLlm().getTimeoutMs());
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
        return properties.getLiteLlm().isEnabled()
                && AiStackProbeSupport.isHttpUrlValid(properties.getLiteLlm().getBaseUrl());
    }

    public ProbeSnapshot probeHealth() {
        return probeHealth(properties.getCookies().isSecure());
    }

    public ProbeSnapshot probeHealth(boolean productionEnvironment) {
        var cfg = properties.getLiteLlm();
        Optional<ProbeSnapshot> preCheck = AiStackProbeSupport.validateServiceConfiguration(
                "LiteLLM AI gateway",
                cfg.isEnabled(),
                cfg.getBaseUrl(),
                cfg.getMasterKey(),
                "RATVIC_LITELLM_ENABLED",
                "RATVIC_LITELLM_URL",
                "RATVIC_LITELLM_MASTER_KEY / LITELLM_MASTER_KEY",
                productionEnvironment);
        if (preCheck.isPresent()) {
            return preCheck.get();
        }

        String baseUrl = cfg.getBaseUrl();
        String masterKey = cfg.getMasterKey().trim();
        String deploymentMode = AiStackProbeSupport.classifyDeploymentMode(true, baseUrl);
        if (!circuitBreaker.allowExecution()) {
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health/liveliness", 0L,
                    "CONFIGURED", deploymentMode,
                    "LiteLLM gateway circuit breaker OPEN; cooldown "
                            + circuitBreaker.remainingCooldownSeconds() + "s.",
                    Map.of("circuitBreaker", circuitBreaker.stateName()));
        }
        long start = System.nanoTime();
        try {
            String liveliness = AiStackProbeSupport.executeWithBoundedRetry(
                    cfg.getMaxRetries(), 100L, () -> healthRestClient.get()
                            .uri(baseUrl + "/health/liveliness")
                            .headers(AiStackProbeSupport::applyCorrelationHeader)
                            .retrieve()
                            .body(String.class));

            try {
                Map<String, Object> modelsResponse = healthRestClient.get()
                        .uri(baseUrl + "/v1/models")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + masterKey)
                        .headers(AiStackProbeSupport::applyCorrelationHeader)
                        .retrieve()
                        .body(MAP_TYPE);
                long latencyMs = (System.nanoTime() - start) / 1_000_000L;

                int modelCount = modelsResponse != null && modelsResponse.get("data") instanceof List<?> data
                        ? data.size() : 0;
                Map<String, Object> details = new LinkedHashMap<>();
                details.put("liveliness", liveliness == null ? "OK" : liveliness.trim());
                details.put("configuredModelRoutes", modelCount);
                if (StringUtils.hasText(cfg.getDefaultFallbackModel())) {
                    details.put("defaultFallbackModel", cfg.getDefaultFallbackModel().trim());
                }

                if (modelCount == 0) {
                    return new ProbeSnapshot(
                            AiStackProbeSupport.STATUS_DEGRADED, true, false, baseUrl + "/v1/models", latencyMs,
                            "CONFIGURED", deploymentMode,
                            "LiteLLM gateway authenticated, but zero model routes are registered in config.yaml.",
                            details);
                }

                circuitBreaker.recordSuccess();
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_HEALTHY, true, true, baseUrl + "/v1/models", latencyMs,
                        "CONFIGURED", deploymentMode,
                        "LiteLLM AI gateway authenticated with " + modelCount + " active model route pattern(s).",
                        details);
            } catch (RestClientResponseException authEx) {
                long latencyMs = (System.nanoTime() - start) / 1_000_000L;
                int code = authEx.getStatusCode().value();
                if (code == 401 || code == 403) {
                    return new ProbeSnapshot(
                            AiStackProbeSupport.STATUS_MISCONFIGURED, true, false, baseUrl + "/v1/models", latencyMs,
                            "REMOTE_AUTH_MISCONFIGURED", deploymentMode,
                            "LiteLLM master key rejected by gateway (HTTP " + code + "). Check RATVIC_LITELLM_MASTER_KEY / LITELLM_MASTER_KEY.",
                            Map.of("httpStatus", code));
                }
                if (code >= 500) {
                    circuitBreaker.recordFailure();
                }
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_DEGRADED, true, false, baseUrl + "/v1/models", latencyMs,
                        "CONFIGURED", deploymentMode,
                        "LiteLLM liveliness responded, but /v1/models returned HTTP " + code + ".",
                        Map.of("httpStatus", code, "circuitBreaker", circuitBreaker.stateName()));
            }
        } catch (RestClientResponseException ex) {
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            circuitBreaker.recordFailure();
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health/liveliness", latencyMs,
                    "CONFIGURED", deploymentMode,
                    "LiteLLM gateway returned HTTP " + ex.getStatusCode().value() + " on /health/liveliness.",
                    Map.of("httpStatus", ex.getStatusCode().value(), "circuitBreaker", circuitBreaker.stateName()));
        } catch (Exception ex) {
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            circuitBreaker.recordFailure();
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health/liveliness", latencyMs,
                    "CONFIGURED", deploymentMode,
                    "LiteLLM gateway unreachable at " + baseUrl + " (" + ex.getClass().getSimpleName() + ").",
                    Map.of("errorType", ex.getClass().getSimpleName(), "circuitBreaker", circuitBreaker.stateName()));
        } finally {
            circuitBreaker.releaseHalfOpenProbe();
        }
    }

    public Map<String, Object> health() {
        return probeHealth().toHealthMap();
    }

    public JsonNode complete(
            String provider,
            String model,
            String decryptedTenantApiKey,
            String prompt,
            int maxTokens) {
        String masterKey = properties.getLiteLlm().getMasterKey();
        if (!StringUtils.hasText(masterKey)) {
            throw new IllegalStateException(
                    "RATVIC_LITELLM_MASTER_KEY (or LITELLM_MASTER_KEY) must be configured when LiteLLM is enabled.");
        }
        String qualifiedModel = toLiteLlmModel(provider, model);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", qualifiedModel);
        body.put("messages", List.of(Map.of("role", "user", "content", prompt)));
        body.put("max_tokens", maxTokens);
        body.put("timeout", Math.max(5, properties.getLiteLlm().getTimeoutMs() / 1000));
        if (StringUtils.hasText(decryptedTenantApiKey)) {
            body.put("api_key", decryptedTenantApiKey);
        }

        if (!circuitBreaker.allowExecution()) {
            throw new IllegalStateException(
                    "LiteLLM gateway circuit breaker OPEN; cooldown " + circuitBreaker.remainingCooldownSeconds() + "s.");
        }
        try {
            // Single attempt only so read timeouts surface directly as AMBIGUOUS_TIMEOUT without duplicate upstream billing
            JsonNode result = restClient.post()
                    .uri(properties.getLiteLlm().getBaseUrl() + "/v1/chat/completions")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + masterKey.trim())
                    .headers(AiStackProbeSupport::applyCorrelationHeader)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
            circuitBreaker.recordSuccess();
            return result;
        } catch (RuntimeException ex) {
            if (!(ex instanceof RestClientResponseException rce) || rce.getStatusCode().value() >= 500) {
                circuitBreaker.recordFailure();
            }
            throw ex;
        } finally {
            circuitBreaker.releaseHalfOpenProbe();
        }
    }

    public static String toLiteLlmModel(String provider, String model) {
        String cleanModel = model == null ? "" : model.trim();
        if (cleanModel.contains("/")) {
            return cleanModel;
        }
        String normalizedProvider = provider == null ? "" : provider.trim().toUpperCase(Locale.ROOT);
        return switch (normalizedProvider) {
            case "OPENAI" -> "openai/" + cleanModel;
            case "GEMINI" -> "gemini/" + cleanModel;
            case "ANTHROPIC" -> "anthropic/" + cleanModel;
            default -> cleanModel;
        };
    }
}
