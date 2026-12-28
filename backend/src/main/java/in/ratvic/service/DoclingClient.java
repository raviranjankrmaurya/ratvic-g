// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AiStackProbeSupport.ProbeSnapshot;
import in.ratvic.service.AiStackProbeSupport.ServiceCircuitBreaker;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Authenticated internal client for the RATVIC Docling document-intelligence worker.
 * Only clean, malware-verified document bytes from Spring Boot are forwarded; public storage URLs are never used.
 */
@Service
public class DoclingClient {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RatvicProperties properties;
    private final RestClient restClient;
    private final RestClient healthRestClient;
    private final ServiceCircuitBreaker circuitBreaker =
            new ServiceCircuitBreaker("DOCLING_DOCUMENT_WORKER", 5, 30_000L);

    public DoclingClient(RatvicProperties properties) {
        this.properties = properties;
        int timeoutMs = Math.max(1000, properties.getDocling().getTimeoutMs());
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
        return properties.getDocling().isEnabled()
                && AiStackProbeSupport.isHttpUrlValid(properties.getDocling().getBaseUrl());
    }

    public ProbeSnapshot probeHealth() {
        return probeHealth(properties.getCookies().isSecure());
    }

    public ProbeSnapshot probeHealth(boolean productionEnvironment) {
        var cfg = properties.getDocling();
        Optional<ProbeSnapshot> preCheck = AiStackProbeSupport.validateServiceConfiguration(
                "Docling document worker",
                cfg.isEnabled(),
                cfg.getBaseUrl(),
                cfg.getInternalSecret(),
                "RATVIC_DOCLING_ENABLED",
                "RATVIC_DOCLING_URL",
                "RATVIC_DOCLING_INTERNAL_SECRET",
                productionEnvironment);
        if (preCheck.isPresent()) {
            return preCheck.get();
        }

        String baseUrl = cfg.getBaseUrl();
        String deploymentMode = AiStackProbeSupport.classifyDeploymentMode(true, baseUrl);
        if (!circuitBreaker.allowExecution()) {
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health", 0L,
                    "CONFIGURED", deploymentMode,
                    "Docling circuit breaker OPEN after consecutive failures; cooldown "
                            + circuitBreaker.remainingCooldownSeconds() + "s.",
                    Map.of("circuitBreaker", circuitBreaker.stateName()));
        }
        long start = System.nanoTime();
        try {
            Map<String, Object> response = AiStackProbeSupport.executeWithBoundedRetry(
                    cfg.getMaxRetries(), 100L, () -> healthRestClient.get()
                            .uri(baseUrl + "/health")
                            .headers(AiStackProbeSupport::applyCorrelationHeader)
                            .retrieve()
                            .body(MAP_TYPE));
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            if (response == null) {
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_DEGRADED, true, false, baseUrl + "/health", latencyMs,
                        "CONFIGURED", deploymentMode,
                        "Docling /health returned an empty response body.", Map.of("circuitBreaker", circuitBreaker.stateName()));
            }

            boolean authConfigured = !Boolean.FALSE.equals(response.get("authConfigured"));
            if (!authConfigured) {
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_MISCONFIGURED, true, false, baseUrl + "/health", latencyMs,
                        "REMOTE_AUTH_MISCONFIGURED", deploymentMode,
                        "Docling worker is running without RATVIC_DOCLING_INTERNAL_SECRET configured.",
                        sanitizeDetails(response));
            }

            boolean doclingReady = !Boolean.FALSE.equals(response.get("doclingReady"));
            String remoteStatus = String.valueOf(response.getOrDefault("status", "DOWN"));
            boolean remoteUp = "UP".equalsIgnoreCase(remoteStatus)
                    || "OK".equalsIgnoreCase(remoteStatus)
                    || "HEALTHY".equalsIgnoreCase(remoteStatus);

            if (remoteUp && doclingReady) {
                circuitBreaker.recordSuccess();
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_HEALTHY, true, true, baseUrl + "/health", latencyMs,
                        "CONFIGURED", deploymentMode,
                        "Docling OCR & hybrid PDF extraction runtime verified.",
                        sanitizeDetails(response));
            }
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_DEGRADED, true, false, baseUrl + "/health", latencyMs,
                    "CONFIGURED", deploymentMode,
                    !doclingReady
                            ? "Docling worker process is up, but the Docling OCR/parser engine is not ready."
                            : "Docling worker reported degraded status: " + remoteStatus,
                    sanitizeDetails(response));
        } catch (RestClientResponseException ex) {
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            int code = ex.getStatusCode().value();
            if (code == 401 || code == 403) {
                return new ProbeSnapshot(
                        AiStackProbeSupport.STATUS_MISCONFIGURED, true, false, baseUrl + "/health", latencyMs,
                        "REMOTE_AUTH_MISCONFIGURED", deploymentMode,
                        "Docling worker rejected health check credentials (HTTP " + code + ").",
                        Map.of("httpStatus", code));
            }
            circuitBreaker.recordFailure();
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health", latencyMs,
                    "CONFIGURED", deploymentMode,
                    "Docling worker returned HTTP " + code + " from /health.",
                    Map.of("httpStatus", code, "circuitBreaker", circuitBreaker.stateName()));
        } catch (Exception ex) {
            long latencyMs = (System.nanoTime() - start) / 1_000_000L;
            circuitBreaker.recordFailure();
            return new ProbeSnapshot(
                    AiStackProbeSupport.STATUS_UNAVAILABLE, true, false, baseUrl + "/health", latencyMs,
                    "CONFIGURED", deploymentMode,
                    "Docling worker unreachable at " + baseUrl + " (" + ex.getClass().getSimpleName() + ").",
                    Map.of("errorType", ex.getClass().getSimpleName(), "circuitBreaker", circuitBreaker.stateName()));
        } finally {
            circuitBreaker.releaseHalfOpenProbe();
        }
    }

    public Map<String, Object> health() {
        return probeHealth().toHealthMap();
    }

    public DoclingExtractionResponse extract(
            UUID organizationId,
            UUID documentId,
            String fileName,
            String contentType,
            byte[] bytes) {
        if (!isEnabled()) {
            throw new IllegalStateException("Docling sidecar is not enabled.");
        }
        if (bytes == null || bytes.length == 0) {
            throw new IllegalArgumentException("Document bytes must not be empty.");
        }
        int maxBytes = properties.getDocling().getMaxFileBytes();
        if (bytes.length > maxBytes) {
            throw new IllegalArgumentException("Document exceeds Docling maximum byte size limit.");
        }

        String secret = properties.getDocling().getInternalSecret();
        if (!StringUtils.hasText(secret)) {
            throw new IllegalStateException("RATVIC_DOCLING_INTERNAL_SECRET must be configured when Docling is enabled.");
        }

        String safeFileName = StringUtils.hasText(fileName) ? fileName : "document";
        MultiValueMap<String, Object> multipart = new LinkedMultiValueMap<>();
        multipart.add("file", new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return safeFileName;
            }
        });
        multipart.add("content_type", StringUtils.hasText(contentType) ? contentType : "application/pdf");
        if (organizationId != null) {
            multipart.add("organization_id", organizationId.toString());
        }
        if (documentId != null) {
            multipart.add("document_id", documentId.toString());
        }

        if (!circuitBreaker.allowExecution()) {
            throw new IllegalStateException(
                    "Docling worker circuit breaker is OPEN; cooldown " + circuitBreaker.remainingCooldownSeconds() + "s.");
        }
        final String trimmedSecret = secret.trim();
        Map<String, Object> body;
        try {
            body = AiStackProbeSupport.executeWithBoundedRetry(
                    properties.getDocling().getMaxRetries(), 150L, () -> restClient.post()
                            .uri(properties.getDocling().getBaseUrl() + "/api/v1/extract")
                            .contentType(MediaType.MULTIPART_FORM_DATA)
                            .header("X-Internal-Service-Secret", trimmedSecret)
                            .headers(AiStackProbeSupport::applyCorrelationHeader)
                            .body(multipart)
                            .retrieve()
                            .body(MAP_TYPE));
            circuitBreaker.recordSuccess();
        } catch (RuntimeException ex) {
            circuitBreaker.recordFailure();
            throw ex;
        }
        if (body == null || body.get("extractedText") == null) {
            throw new IllegalStateException("Docling returned an empty extraction response.");
        }

        int pageCount = body.get("pageCount") instanceof Number num ? Math.max(1, num.intValue()) : 1;
        String text = String.valueOf(body.get("extractedText"));
        boolean truncated = Boolean.TRUE.equals(body.get("textTruncated"));
        boolean ocrUsed = Boolean.TRUE.equals(body.get("ocrUsed"));
        String engine = body.get("engine") == null ? "DOCLING_OCR" : String.valueOf(body.get("engine"));

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> pageSpans = body.get("pageSpans") instanceof List<?> spans
                ? (List<Map<String, Object>>) spans : List.of();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> tables = body.get("tables") instanceof List<?> tbls
                ? (List<Map<String, Object>>) tbls : List.of();
        @SuppressWarnings("unchecked")
        Map<String, Object> metadata = body.get("metadata") instanceof Map<?, ?> meta
                ? (Map<String, Object>) meta : Map.of();

        return new DoclingExtractionResponse(pageCount, text, truncated, ocrUsed, engine, pageSpans, tables, metadata);
    }

    private static Map<String, Object> sanitizeDetails(Map<String, Object> response) {
        Map<String, Object> details = new LinkedHashMap<>();
        for (String key : List.of("service", "doclingReady", "authConfigured", "maxFileBytes", "maxPages", "supportedMimeTypes", "ocrAvailable")) {
            if (response.containsKey(key)) {
                details.put(key, response.get(key));
            }
        }
        return details;
    }

    public record DoclingExtractionResponse(
            int pageCount,
            String extractedText,
            boolean textTruncated,
            boolean ocrUsed,
            String engine,
            List<Map<String, Object>> pageSpans,
            List<Map<String, Object>> tables,
            Map<String, Object> metadata) {}
}
