// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.ReconciliationService;
import in.ratvic.web.dto.ReconcileDtos.BatchReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.BatchReconcileResponseDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentChecksumRequestDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentChecksumResponseDto;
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

    @PostMapping("/api/v1/public/batch-reconcile-preview")
    public ResponseEntity<BatchReconcileResponseDto> previewBatch(
            @Valid @RequestBody BatchReconcileRequestDto request) {
        return ResponseEntity.ok(reconciliationService.reconcileBatchPreview(request));
    }

    @PostMapping("/api/v1/public/document-checksum")
    public ResponseEntity<DocumentChecksumResponseDto> previewChecksum(
            @Valid @RequestBody DocumentChecksumRequestDto request) {
        return ResponseEntity.ok(reconciliationService.verifyDocumentChecksumPreview(request));
    }

    @PostMapping("/api/v1/reconcile")
    public ResponseEntity<ReconcileResponseDto> reconcile(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody ReconcileRequestDto request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(reconciliationService.reconcileAuthenticated(
                principal.getUserId(), request, ClientIpResolver.resolve(httpRequest)));
    }

    @PostMapping("/api/v1/reconcile/batch")
    public ResponseEntity<BatchReconcileResponseDto> reconcileBatch(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody BatchReconcileRequestDto request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(reconciliationService.reconcileBatchAuthenticated(
                principal.getUserId(), request, ClientIpResolver.resolve(httpRequest)));
    }

    @PostMapping("/api/v1/reconcile/document-checksum")
    public ResponseEntity<DocumentChecksumResponseDto> verifyDocumentChecksum(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody DocumentChecksumRequestDto request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(reconciliationService.verifyDocumentChecksumAuthenticated(
                principal.getUserId(), request, ClientIpResolver.resolve(httpRequest)));
    }
}
