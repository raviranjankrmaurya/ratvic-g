package in.ratvic.web.controller;

import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.ReconciliationService;
import in.ratvic.web.dto.ReconcileDtos.ReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.ReconcileResponseDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class ReconciliationController {

    private final ReconciliationService reconciliationService;

    public ReconciliationController(ReconciliationService reconciliationService) {
        this.reconciliationService = reconciliationService;
    }

    @PostMapping("/api/v1/public/reconcile-preview")
    public ResponseEntity<ReconcileResponseDto> preview(@Valid @RequestBody ReconcileRequestDto request) {
        return ResponseEntity.ok(reconciliationService.reconcilePreview(request));
    }

    @PostMapping("/api/v1/reconcile")
    public ResponseEntity<ReconcileResponseDto> reconcile(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody ReconcileRequestDto request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(reconciliationService.reconcileAuthenticated(
                principal.getUserId(), request, ClientIpResolver.resolve(httpRequest)));
    }
}
