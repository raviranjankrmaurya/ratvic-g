// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AiProviderCredentialService;
import in.ratvic.service.AiProviderGatewayService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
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
            @AuthenticationPrincipal RatvicUserPrincipal principal, @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(gateway.updateGatewayPolicy(principal.getUserId(), body));
    }

    @DeleteMapping
    public ResponseEntity<Map<String, Object>> disconnect(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(service.deleteSettings(principal.getUserId()));
    }
}
