// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.StructuredDocumentReviewService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/app/documents")
public class StructuredDocumentReviewController {
    private final StructuredDocumentReviewService reviewService;

    public StructuredDocumentReviewController(StructuredDocumentReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/{id}/structured-candidate")
    public ResponseEntity<Map<String, Object>> candidate(
            @AuthenticationPrincipal RatvicUserPrincipal principal, @PathVariable UUID id) {
        return ResponseEntity.ok(reviewService.getCandidate(principal.getUserId(), id));
    }

    @PostMapping("/{id}/structured-candidate/approve")
    public ResponseEntity<Map<String, Object>> approve(
            @AuthenticationPrincipal RatvicUserPrincipal principal, @PathVariable UUID id,
            @RequestBody Map<String, Object> body, HttpServletRequest request) {
        return ResponseEntity.ok(reviewService.approve(
                principal.getUserId(), id, body, ClientIpResolver.resolve(request)));
    }
}
