// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

/**
 * Fail-open Langfuse ingestion client with strict secret/PII sanitization.
 * Never logs or forwards API keys, bearer tokens, cookies, or unredacted sensitive payloads.
 */
@Service
public class LangfuseTelemetryService {

    private static final Logger log = LoggerFactory.getLogger(LangfuseTelemetryService.class);
    private static final Pattern SECRET_PATTERN = Pattern.compile(
            "(?i)(sk-[A-Za-z0-9_-]{8,}|AIza[A-Za-z0-9_-]{12,}|bearer\\s+[A-Za-z0-9._-]+|x-api-key\\s*[:=]\\s*\\S+|ratvic_live_[A-Za-z0-9_-]+)");
    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");

    private final RatvicProperties properties;
    private final RestClient restClient;

    public LangfuseTelemetryService(RatvicProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeoutMs = Math.max(500, Math.min(properties.getLangfuse().getTimeoutMs(), 5000));
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isEnabled() {
        var cfg = properties.getLangfuse();
        return cfg.isEnabled()
                && StringUtils.hasText(cfg.getBaseUrl())
                && StringUtils.hasText(cfg.getPublicKey())
                && StringUtils.hasText(cfg.getSecretKey());
    }

    public String recordAiSpan(
            UUID organizationId,
            String traceName,
            String provider,
            String model,
            int inputTokens,
            int outputTokens,
            boolean success,
            Map<String, Object> extraMetadata) {
        return recordAiSpan(organizationId, traceName, provider, model, inputTokens, outputTokens,
                success, properties.getLangfuse().isRedactPrompts(), extraMetadata);
    }

    public String recordAiSpan(
            UUID organizationId,
            String traceName,
            String provider,
            String model,
            int inputTokens,
            int outputTokens,
            boolean success,
            boolean redactPii,
            Map<String, Object> extraMetadata) {
        String traceId = UUID.randomUUID().toString();
        if (!isEnabled()) {
            return traceId;
        }
        try {
            boolean effectiveRedact = redactPii || properties.getLangfuse().isRedactPrompts();
            Map<String, Object> sanitizedMeta = sanitizeMetadata(extraMetadata, effectiveRedact);
            sanitizedMeta.put("organizationId", organizationId == null ? "" : organizationId.toString());
            sanitizedMeta.put("provider", provider == null ? "" : provider);
            sanitizedMeta.put("model", model == null ? "" : model);
            sanitizedMeta.put("success", success);

            String now = Instant.now().toString();
            Map<String, Object> payload = Map.of(
                    "batch", List.of(
                            Map.of(
                                    "id", UUID.randomUUID().toString(),
                                    "type", "trace-create",
                                    "timestamp", now,
                                    "body", Map.of(
                                            "id", traceId,
                                            "name", traceName == null ? "ratvic.ai.call" : traceName,
                                            "metadata", sanitizedMeta,
                                            "tags", List.of("ratvic", provider == null ? "unknown" : provider)
                                    )
                            ),
                            Map.of(
                                    "id", UUID.randomUUID().toString(),
                                    "type", "generation-create",
                                    "timestamp", now,
                                    "body", Map.of(
                                            "id", UUID.randomUUID().toString(),
                                            "traceId", traceId,
                                            "name", "llm.completion",
                                            "model", model == null ? "unknown" : model,
                                            "usage", Map.of(
                                                    "input", Math.max(0, inputTokens),
                                                    "output", Math.max(0, outputTokens)
                                            ),
                                            "metadata", sanitizedMeta
                                    )
                            )
                    )
            );

            String basic = Base64.getEncoder().encodeToString(
                    (properties.getLangfuse().getPublicKey() + ":" + properties.getLangfuse().getSecretKey())
                            .getBytes(StandardCharsets.UTF_8));
            restClient.post()
                    .uri(properties.getLangfuse().getBaseUrl() + "/api/public/ingestion")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header(HttpHeaders.AUTHORIZATION, "Basic " + basic)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            // Telemetry is strictly fail-open so observability outages never disrupt workflows.
            log.debug("Langfuse trace ingestion skipped: errorType={}", ex.getClass().getSimpleName());
        }
        return traceId;
    }

    public Map<String, Object> sanitizeMetadata(Map<String, Object> raw) {
        return sanitizeMetadata(raw, properties.getLangfuse().isRedactPrompts());
    }

    public Map<String, Object> sanitizeMetadata(Map<String, Object> raw, boolean redactPii) {
        Map<String, Object> safe = new LinkedHashMap<>();
        if (raw == null) {
            return safe;
        }
        for (var entry : raw.entrySet()) {
            String key = String.valueOf(entry.getKey());
            String lower = key.toLowerCase();
            if (lower.contains("key") || lower.contains("secret") || lower.contains("token")
                    || lower.contains("password") || lower.contains("authorization") || lower.contains("cookie")) {
                safe.put(key, "[REDACTED]");
                continue;
            }
            Object val = entry.getValue();
            if (val instanceof String str) {
                safe.put(key, sanitizeText(str, redactPii));
            } else {
                safe.put(key, val);
            }
        }
        return safe;
    }

    public static String sanitizeText(String input, boolean redactPii) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String sanitized = SECRET_PATTERN.matcher(input).replaceAll("[REDACTED_SECRET]");
        if (redactPii) {
            sanitized = EMAIL_PATTERN.matcher(sanitized).replaceAll("[REDACTED_EMAIL]");
        }
        return sanitized.length() > 512 ? sanitized.substring(0, 512) + "..." : sanitized;
    }
}
