// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AiProviderCredentialService;
import in.ratvic.service.AiProviderGatewayService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/app/ai-settings")
public class AiProviderSettingsController {
    private final AiProviderCredentialService service;
    private final AiProviderGatewayService gateway;

    public AiProviderSettingsController(AiProviderCredentialService service, AiProviderGatewayService gateway) {
        this.service = service;
        this.gateway = gateway;
    }

    public record ByokRequest(
            @NotBlank @Size(max = 40) String provider,
            @Size(max = 120) String model,
            @Size(max = 4096) String apiKey,
            @Size(max = 500) String customEndpoint,
            List<String> allowedFallbackProviders,
            Boolean isDefault) {}

    public record CompletionRequest(
            @NotBlank @Size(max = 12000) String prompt,
            Integer maxOutputTokens,
            @Size(max = 120) String requestId) {}

    public record GatewayPolicyRequest(
            @Size(max = 32) String routingMode,
            @Size(max = 120) String preferredModel,
            @Size(max = 120) String fallbackModel,
            @DecimalMin("0.00") BigDecimal dailyBudgetUsd,
            @Min(1) @Max(5000) Integer maxRequestsPerMinute,
            Boolean allowFallbackModels,
            Boolean redactPiiInTraces) {}

    @GetMapping
    public ResponseEntity<Map<String, Object>> get(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(service.getSettings(principal.getUserId()));
    }

    @PutMapping("/byok")
    public ResponseEntity<Map<String, Object>> save(
            @AuthenticationPrincipal RatvicUserPrincipal principal, @Valid @RequestBody ByokRequest body) {
        return ResponseEntity.ok(service.saveByok(
                principal.getUserId(),
                body.provider(),
                body.model(),
                body.apiKey(),
                body.customEndpoint(),
                body.allowedFallbackProviders(),
                body.isDefault()));
    }

    @PostMapping("/verify")
    public ResponseEntity<Map<String, Object>> verify(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(gateway.verify(principal.getUserId()));
    }

    @GetMapping("/usage")
    public ResponseEntity<Map<String, Object>> usage(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(gateway.getUsage(principal.getUserId(), from, to, page, size));
    }

    @PostMapping("/complete")
    public ResponseEntity<Map<String, Object>> complete(
            @AuthenticationPrincipal RatvicUserPrincipal principal, @Valid @RequestBody CompletionRequest body) {
        return ResponseEntity.ok(gateway.complete(
                principal.getUserId(), body.prompt(), body.maxOutputTokens(), body.requestId()));
    }

    @GetMapping("/policy")
    public ResponseEntity<Map<String, Object>> getPolicy(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(gateway.getGatewayPolicy(principal.getUserId()));
    }

    @PutMapping("/policy")
    public ResponseEntity<Map<String, Object>> updatePolicy(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody GatewayPolicyRequest body) {
        Map<String, Object> payload = new LinkedHashMap<>();
        if (body.routingMode() != null) payload.put("routingMode", body.routingMode());
        if (body.preferredModel() != null) payload.put("preferredModel", body.preferredModel());
        if (body.fallbackModel() != null) payload.put("fallbackModel", body.fallbackModel());
        if (body.dailyBudgetUsd() != null) payload.put("dailyBudgetUsd", body.dailyBudgetUsd());
        if (body.maxRequestsPerMinute() != null) payload.put("maxRequestsPerMinute", body.maxRequestsPerMinute());
        if (body.allowFallbackModels() != null) payload.put("allowFallbackModels", body.allowFallbackModels());
        if (body.redactPiiInTraces() != null) payload.put("redactPiiInTraces", body.redactPiiInTraces());
        return ResponseEntity.ok(gateway.updateGatewayPolicy(principal.getUserId(), payload));
    }

    @DeleteMapping
    public ResponseEntity<Map<String, Object>> disconnect(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(service.deleteSettings(principal.getUserId()));
    }
}
