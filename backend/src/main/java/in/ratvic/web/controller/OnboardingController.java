// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.OnboardingService;
import in.ratvic.web.dto.OnboardingDtos.OnboardingResponse;
import in.ratvic.web.dto.OnboardingDtos.OnboardingUpsertRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/onboarding")
public class OnboardingController {

    private final OnboardingService onboardingService;

    public OnboardingController(OnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    @GetMapping
    public ResponseEntity<OnboardingResponse> getOnboarding(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(onboardingService.getForUser(principal.getUserId()));
    }

    @PostMapping
    public ResponseEntity<OnboardingResponse> saveOnboarding(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody OnboardingUpsertRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(onboardingService.saveForUser(principal.getUserId(), request, ClientIpResolver.resolve(httpRequest)));
    }

    @PutMapping
    public ResponseEntity<OnboardingResponse> updateOnboarding(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody OnboardingUpsertRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(onboardingService.saveForUser(principal.getUserId(), request, ClientIpResolver.resolve(httpRequest)));
    }
}
