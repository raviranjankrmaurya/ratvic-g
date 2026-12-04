package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.web.dto.ReconcileDtos.ReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.ReconcileResponseDto;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class RustEngineClient {

    private final RestClient restClient;

    public RustEngineClient(RatvicProperties properties, RestClient.Builder builder) {
        String baseUrl = properties.getRustEngine().getBaseUrl().trim();
        if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
            baseUrl = "http://" + baseUrl;
        }
        this.restClient = builder.baseUrl(baseUrl).build();
    }

    public boolean isHealthy() {
        try {
            var res = restClient.get()
                    .uri("/health")
                    .retrieve()
                    .toBodilessEntity();
            return res.getStatusCode().is2xxSuccessful();
        } catch (Exception ex) {
            return false;
        }
    }

    public ReconcileResponseDto reconcile(ReconcileRequestDto request) {
        ReconcileResponseDto response = restClient.post()
                .uri("/api/v1/reconcile")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(ReconcileResponseDto.class);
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

    public java.util.Map<String, Object> evaluatePolicy(java.util.Map<String, Object> policyRequest) {
        @SuppressWarnings("unchecked")
        java.util.Map<String, Object> response = restClient.post()
                .uri("/api/v1/policy-evaluate")
                .contentType(MediaType.APPLICATION_JSON)
                .body(policyRequest)
                .retrieve()
                .body(java.util.Map.class);
        return response != null ? response : java.util.Map.of("verdict", "REQUIRE_HUMAN_APPROVAL");
    }
}
