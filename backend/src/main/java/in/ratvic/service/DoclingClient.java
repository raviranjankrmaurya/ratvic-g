// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import java.time.Duration;
import java.util.List;
import java.util.Map;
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

/**
 * Authenticated internal client for the RATVIC Docling document-intelligence sidecar.
 * Only clean, malware-verified document bytes from Spring Boot are forwarded; public storage URLs are never used.
 */
@Service
public class DoclingClient {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RatvicProperties properties;
    private final RestClient restClient;

    public DoclingClient(RatvicProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeoutMs = Math.max(1000, properties.getDocling().getTimeoutMs());
        factory.setConnectTimeout(Duration.ofMillis(Math.min(timeoutMs, 5000)));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isEnabled() {
        return properties.getDocling().isEnabled()
                && StringUtils.hasText(properties.getDocling().getBaseUrl());
    }

    public Map<String, Object> health() {
        if (!isEnabled()) {
            return Map.of("status", "DISABLED", "enabled", false);
        }
        try {
            Map<String, Object> response = restClient.get()
                    .uri(properties.getDocling().getBaseUrl() + "/health")
                    .retrieve()
                    .body(MAP_TYPE);
            return response == null ? Map.of("status", "DOWN", "enabled", true) : response;
        } catch (Exception ex) {
            return Map.of("status", "DOWN", "enabled", true, "errorType", ex.getClass().getSimpleName());
        }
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

        var spec = restClient.post()
                .uri(properties.getDocling().getBaseUrl() + "/api/v1/extract")
                .contentType(MediaType.MULTIPART_FORM_DATA);
        String secret = properties.getDocling().getInternalSecret();
        if (!StringUtils.hasText(secret)) {
            throw new IllegalStateException("RATVIC_DOCLING_INTERNAL_SECRET must be configured when Docling is enabled.");
        }
        spec = spec.header("X-Internal-Service-Secret", secret.trim());
        Map<String, Object> body = spec.body(multipart).retrieve().body(MAP_TYPE);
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
