package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.web.dto.ReconcileDtos.ReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.ReconcileResponseDto;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class RustEngineClient {

    private static final String LOCAL_ENGINE_URL = "http://127.0.0.1:8081";

    private final String configuredBaseUrl;
    private final RestClient restClient;
    private final RestClient localFallbackClient;

    public RustEngineClient(RatvicProperties properties, RestClient.Builder builder) {
        String baseUrl = properties.getRustEngine().getBaseUrl().trim();
        if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
            baseUrl = "http://" + baseUrl;
        }
        this.configuredBaseUrl = baseUrl;
        this.restClient = builder.baseUrl(baseUrl).build();
        this.localFallbackClient = (baseUrl.contains("localhost:8081") || baseUrl.contains("127.0.0.1:8081"))
                ? null
                : builder.baseUrl(LOCAL_ENGINE_URL).build();
    }

    public record RustProbeResult(boolean healthy, String endpoint, long latencyMs, String errorMessage) {}

    public boolean isHealthy() {
        return probeHealth().healthy();
    }

    public RustProbeResult probeHealth() {
        long start = System.nanoTime();
        String primaryError = null;
        try {
            var res = restClient.get().uri("/health").retrieve().toBodilessEntity();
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
                var res = localFallbackClient.get().uri("/health").retrieve().toBodilessEntity();
                if (res.getStatusCode().is2xxSuccessful()) {
                    return new RustProbeResult(true, LOCAL_ENGINE_URL + "/health",
                            (System.nanoTime() - start) / 1_000_000L, null);
                }
            } catch (Exception fallbackEx) {
                primaryError = primaryError + " (local fallback " + LOCAL_ENGINE_URL + " also unreachable)";
            }
        }
        return new RustProbeResult(false, configuredBaseUrl + "/health",
                (System.nanoTime() - start) / 1_000_000L,
                primaryError != null && primaryError.length() > 450 ? primaryError.substring(0, 450) : primaryError);
    }

    public ReconcileResponseDto reconcile(ReconcileRequestDto request) {
        ReconcileResponseDto response;
        try {
            response = callReconcile(restClient, request);
        } catch (Exception ex) {
            if (localFallbackClient == null) {
                throw ex;
            }
            response = callReconcile(localFallbackClient, request);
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

    public java.util.Map<String, Object> evaluatePolicy(java.util.Map<String, Object> policyRequest) {
        try {
            return callPolicy(restClient, policyRequest);
        } catch (Exception ex) {
            if (localFallbackClient == null) {
                throw ex;
            }
            return callPolicy(localFallbackClient, policyRequest);
        }
    }

    @SuppressWarnings("unchecked")
    private java.util.Map<String, Object> callPolicy(RestClient client, java.util.Map<String, Object> policyRequest) {
        java.util.Map<String, Object> response = client.post()
                .uri("/api/v1/policy-evaluate")
                .contentType(MediaType.APPLICATION_JSON)
                .body(policyRequest)
                .retrieve()
                .body(java.util.Map.class);
        return response != null ? response : java.util.Map.of("verdict", "REQUIRE_HUMAN_APPROVAL");
    }
}
