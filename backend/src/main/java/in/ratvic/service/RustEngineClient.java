// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.web.dto.ReconcileDtos.AuditDigestRequestDto;
import in.ratvic.web.dto.ReconcileDtos.AuditDigestResponseDto;
import in.ratvic.web.dto.ReconcileDtos.BatchReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.BatchReconcileResponseDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentChecksumRequestDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentChecksumResponseDto;
import in.ratvic.web.dto.ReconcileDtos.ReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.ReconcileResponseDto;
import java.time.Duration;
import java.util.Map;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

@Component
public class RustEngineClient {

    private static final Logger log = LoggerFactory.getLogger(RustEngineClient.class);
    private static final String LOCAL_ENGINE_URL = "http://127.0.0.1:8081";
    private static final int MAX_ATTEMPTS = 2;
    private static final long RETRY_DELAY_MS = 50L;

    private final String configuredBaseUrl;
    private final RestClient restClient;
    private final RestClient localFallbackClient;

    public RustEngineClient(RatvicProperties properties, RestClient.Builder builder) {
        int rawTimeoutMs = properties.getRustEngine().getTimeoutMs();
        int readTimeoutMs = Math.max(500, Math.min(rawTimeoutMs, 15_000));
        int connectTimeoutMs = Math.min(readTimeoutMs, 1_500);

        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(connectTimeoutMs));
        requestFactory.setReadTimeout(Duration.ofMillis(readTimeoutMs));

        RestClient.Builder configuredBuilder = builder.requestFactory(requestFactory);

        String baseUrl = normalizeBaseUrl(properties.getRustEngine().getBaseUrl());
        this.configuredBaseUrl = baseUrl;
        this.restClient = configuredBuilder.clone().baseUrl(baseUrl).build();
        this.localFallbackClient = (!properties.getRustEngine().isLocalFallbackEnabled()
                || baseUrl.contains("localhost:8081")
                || baseUrl.contains("127.0.0.1:8081"))
                ? null
                : configuredBuilder.clone().baseUrl(LOCAL_ENGINE_URL).build();
    }

    private static String normalizeBaseUrl(String raw) {
        String baseUrl = StringUtils.hasText(raw) ? raw.trim() : "http://localhost:8081";
        if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
            baseUrl = "http://" + baseUrl;
        }
        return baseUrl.replaceAll("/+$", "");
    }

    public record RustProbeResult(boolean healthy, String endpoint, long latencyMs, String errorMessage) {}

    public boolean isHealthy() {
        return probeHealth().healthy();
    }

    public RustProbeResult probeHealth() {
        long start = System.nanoTime();
        String primaryError = null;
        try {
            var res = executeWithBoundedRetry(() -> restClient.get().uri("/health").retrieve().toBodilessEntity());
            if (res.getStatusCode().is2xxSuccessful()) {
                return new RustProbeResult(true, configuredBaseUrl + "/health",
                        (System.nanoTime() - start) / 1_000_000L, null);
            }
            primaryError = "HTTP " + res.getStatusCode().value();
        } catch (Exception ex) {
            primaryError = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
        }

        if (localFallbackClient != null) {
            try {
                var res = executeWithBoundedRetry(
                        () -> localFallbackClient.get().uri("/health").retrieve().toBodilessEntity());
                if (res.getStatusCode().is2xxSuccessful()) {
                    return new RustProbeResult(true, LOCAL_ENGINE_URL + "/health",
                            (System.nanoTime() - start) / 1_000_000L, null);
                }
            } catch (Exception fallbackEx) {
                primaryError = primaryError + " (local fallback " + LOCAL_ENGINE_URL + " also unreachable)";
            }
        }
        String diagnostic = primaryError != null && primaryError.length() > 450
                ? primaryError.substring(0, 450) : primaryError;
        log.warn("Rust engine health probe failed: endpoint={}, reason={}",
                configuredBaseUrl + "/health", diagnostic);
        return new RustProbeResult(false, configuredBaseUrl + "/health",
                (System.nanoTime() - start) / 1_000_000L, diagnostic);
    }

    public ReconcileResponseDto reconcile(ReconcileRequestDto request) {
        ReconcileResponseDto response = postToRustEngine("/api/v1/reconcile", request, ReconcileResponseDto.class);
        return new ReconcileResponseDto(
                response.purchaseOrderNumber(),
                response.invoiceNumber(),
                response.currency(),
                response.decision(),
                response.poSubtotal(),
                response.invoiceSubtotal(),
                response.poTaxTotal(),
                response.invoiceTaxTotal(),
                response.poGrandTotal(),
                response.invoiceGrandTotal(),
                response.totalVariance(),
                response.exceptions(),
                response.lineComparisons(),
                response.auditDigestSha256(),
                response.evaluatedAtUtc(),
                response.engineVersion(),
                "RUST_ENGINE");
    }

    public BatchReconcileResponseDto reconcileBatch(BatchReconcileRequestDto request) {
        BatchReconcileResponseDto response =
                postToRustEngine("/api/v1/batch-reconcile", request, BatchReconcileResponseDto.class);
        var taggedResults = response.results().stream()
                .map(r -> new ReconcileResponseDto(
                        r.purchaseOrderNumber(), r.invoiceNumber(), r.currency(), r.decision(),
                        r.poSubtotal(), r.invoiceSubtotal(), r.poTaxTotal(), r.invoiceTaxTotal(),
                        r.poGrandTotal(), r.invoiceGrandTotal(), r.totalVariance(),
                        r.exceptions(), r.lineComparisons(), r.auditDigestSha256(),
                        r.evaluatedAtUtc(), r.engineVersion(), "RUST_ENGINE"))
                .toList();
        return new BatchReconcileResponseDto(
                response.totalItems(),
                response.autoApprovedCount(),
                response.approveWithinToleranceCount(),
                response.holdForHumanApprovalCount(),
                response.totalPoGrandSum(),
                response.totalInvoiceGrandSum(),
                response.totalNetVarianceSum(),
                response.currencies(),
                taggedResults,
                response.batchDigestSha256(),
                response.evaluatedAtUtc(),
                response.engineVersion(),
                "RUST_ENGINE");
    }

    public DocumentChecksumResponseDto verifyDocumentChecksum(DocumentChecksumRequestDto request) {
        DocumentChecksumResponseDto response =
                postToRustEngine("/api/v1/document-checksum", request, DocumentChecksumResponseDto.class);
        return new DocumentChecksumResponseDto(
                response.documentNumber(),
                response.documentType(),
                response.currency(),
                response.arithmeticValid(),
                response.lineCount(),
                response.computedSubtotal(),
                response.claimedSubtotal(),
                response.subtotalDelta(),
                response.computedTaxFromLines(),
                response.claimedTaxTotal(),
                response.taxDelta(),
                response.computedGrandTotal(),
                response.claimedGrandTotal(),
                response.grandTotalDelta(),
                response.warnings(),
                response.canonicalSha256(),
                response.evaluatedAtUtc(),
                response.engineVersion(),
                "RUST_ENGINE");
    }

    public AuditDigestResponseDto computeAuditDigest(AuditDigestRequestDto request) {
        return postToRustEngine("/api/v1/audit/digest", request, AuditDigestResponseDto.class);
    }

    private <T> T postToRustEngine(String path, Object body, Class<T> responseType) {
        T response;
        try {
            response = executeWithBoundedRetry(() -> postJson(restClient, path, body, responseType));
        } catch (Exception ex) {
            if (localFallbackClient == null) {
                throw ex;
            }
            log.debug("Primary Rust engine unavailable for {} ({}); trying loopback engine", path, ex.getMessage());
            response = executeWithBoundedRetry(() -> postJson(localFallbackClient, path, body, responseType));
        }
        if (response == null) {
            throw new IllegalStateException("Rust engine returned an empty payload for " + path + ".");
        }
        return response;
    }

    private <T> T postJson(RestClient client, String path, Object body, Class<T> responseType) {
        return client.post()
                .uri(path)
                .contentType(MediaType.APPLICATION_JSON)
                .headers(AiStackProbeSupport::applyCorrelationHeader)
                .body(body)
                .retrieve()
                .body(responseType);
    }

    public Map<String, Object> evaluatePolicy(Map<String, Object> policyRequest) {
        @SuppressWarnings("unchecked")
        Map<String, Object> response = postToRustEngine("/api/v1/policy-evaluate", policyRequest, Map.class);
        return response != null ? response : Map.of("verdict", "REQUIRE_HUMAN_APPROVAL");
    }

    private <T> T executeWithBoundedRetry(Supplier<T> action) {
        RuntimeException lastEx = null;
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                return action.get();
            } catch (ResourceAccessException | HttpServerErrorException transientEx) {
                lastEx = transientEx;
                if (attempt < MAX_ATTEMPTS) {
                    try {
                        Thread.sleep(RETRY_DELAY_MS);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw transientEx;
                    }
                }
            }
        }
        throw lastEx != null ? lastEx : new IllegalStateException("Rust engine request failed.");
    }
}
