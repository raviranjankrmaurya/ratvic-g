package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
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
        ReconcileResponseDto response;
        try {
            response = executeWithBoundedRetry(() -> callReconcile(restClient, request));
        } catch (Exception ex) {
            if (localFallbackClient == null) {
                throw ex;
            }
            log.debug("Primary Rust engine unavailable ({}); trying loopback engine", ex.getMessage());
            response = executeWithBoundedRetry(() -> callReconcile(localFallbackClient, request));
        }
        if (response == null) {
            throw new IllegalStateException("Rust engine returned an empty reconciliation payload.");
        }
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

    private ReconcileResponseDto callReconcile(RestClient client, ReconcileRequestDto request) {
        return client.post()
                .uri("/api/v1/reconcile")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(ReconcileResponseDto.class);
    }

    public Map<String, Object> evaluatePolicy(Map<String, Object> policyRequest) {
        try {
            return executeWithBoundedRetry(() -> callPolicy(restClient, policyRequest));
        } catch (Exception ex) {
            if (localFallbackClient == null) {
                throw ex;
            }
            return executeWithBoundedRetry(() -> callPolicy(localFallbackClient, policyRequest));
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> callPolicy(RestClient client, Map<String, Object> policyRequest) {
        Map<String, Object> response = client.post()
                .uri("/api/v1/policy-evaluate")
                .contentType(MediaType.APPLICATION_JSON)
                .body(policyRequest)
                .retrieve()
                .body(Map.class);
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
