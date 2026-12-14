package in.ratvic.web.controller;

import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AiProviderCredentialService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/app/ai-settings")
public class AiProviderSettingsController {
    private final AiProviderCredentialService service;

    public AiProviderSettingsController(AiProviderCredentialService service) {
        this.service = service;
    }

    public record ByokRequest(
            @NotBlank @Size(max = 40) String provider,
            @Size(max = 120) String model,
            @NotBlank @Size(min = 12, max = 4096) String apiKey) {}

    @GetMapping
    public ResponseEntity<Map<String, Object>> get(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(service.getSettings(principal.getUserId()));
    }

    @PutMapping("/byok")
    public ResponseEntity<Map<String, Object>> save(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody ByokRequest body) {
        return ResponseEntity.ok(service.saveByok(
                principal.getUserId(), body.provider(), body.model(), body.apiKey()));
    }

    @DeleteMapping
    public ResponseEntity<Map<String, Object>> disconnect(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(service.deleteSettings(principal.getUserId()));
    }
}
