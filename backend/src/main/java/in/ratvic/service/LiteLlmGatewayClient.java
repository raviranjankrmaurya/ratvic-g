// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import in.ratvic.config.RatvicProperties;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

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

    public LiteLlmGatewayClient(RatvicProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeoutMs = Math.max(1000, properties.getLiteLlm().getTimeoutMs());
        factory.setConnectTimeout(Duration.ofMillis(Math.min(timeoutMs, 5000)));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isEnabled() {
        return properties.getLiteLlm().isEnabled()
                && StringUtils.hasText(properties.getLiteLlm().getBaseUrl());
    }

    public Map<String, Object> health() {
        if (!isEnabled()) {
            return Map.of("status", "DISABLED", "enabled", false);
        }
        try {
            var spec = restClient.get().uri(properties.getLiteLlm().getBaseUrl() + "/health/liveliness");
            if (StringUtils.hasText(properties.getLiteLlm().getMasterKey())) {
                spec = spec.header(HttpHeaders.AUTHORIZATION, "Bearer " + properties.getLiteLlm().getMasterKey());
            }
            String body = spec.retrieve().body(String.class);
            return Map.of("status", "UP", "enabled", true, "response", body == null ? "OK" : body);
        } catch (Exception ex) {
            return Map.of("status", "DOWN", "enabled", true, "errorType", ex.getClass().getSimpleName());
        }
    }

    public JsonNode complete(
            String provider,
            String model,
            String decryptedTenantApiKey,
            String prompt,
            int maxTokens) {
        String qualifiedModel = toLiteLlmModel(provider, model);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", qualifiedModel);
        body.put("messages", List.of(Map.of("role", "user", "content", prompt)));
        body.put("max_tokens", maxTokens);
        if (StringUtils.hasText(decryptedTenantApiKey)) {
            body.put("api_key", decryptedTenantApiKey);
        }

        var spec = restClient.post()
                .uri(properties.getLiteLlm().getBaseUrl() + "/v1/chat/completions")
                .contentType(MediaType.APPLICATION_JSON);
        if (StringUtils.hasText(properties.getLiteLlm().getMasterKey())) {
            spec = spec.header(HttpHeaders.AUTHORIZATION, "Bearer " + properties.getLiteLlm().getMasterKey());
        }
        return spec.body(body).retrieve().body(JsonNode.class);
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
