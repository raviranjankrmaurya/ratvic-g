// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.OnboardingProfileEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.OnboardingProfileRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.web.dto.OnboardingDtos.*;
import in.ratvic.web.exception.ApiException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OnboardingService {

    private final OnboardingProfileRepository onboardingRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final RatvicProperties properties;

    public OnboardingService(
            OnboardingProfileRepository onboardingRepository,
            UserRepository userRepository,
            AuditService auditService,
            RatvicProperties properties) {
        this.onboardingRepository = onboardingRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.properties = properties;
    }

    @Transactional(readOnly = true)
    public OnboardingResponse getForUser(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        OnboardingProfileEntity profile = onboardingRepository.findByUserId(userId)
                .orElseGet(() -> {
                    OnboardingProfileEntity empty = new OnboardingProfileEntity();
                    empty.setUserId(userId);
                    return empty;
                });
        return toResponse(profile, user);
    }

    @Transactional
    public OnboardingResponse saveForUser(UUID userId, OnboardingUpsertRequest req, String ipAddress) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        OnboardingProfileEntity profile = onboardingRepository.findByUserId(userId)
                .orElseGet(() -> {
                    OnboardingProfileEntity created = new OnboardingProfileEntity();
                    created.setUserId(userId);
                    return created;
                });

        if (req.skip()) {
            profile.setSkipped(true);
            profile.setCompletedAt(Instant.now());
        } else {
            profile.setSkipped(false);
            profile.setCompanyName(req.companyName());
            profile.setIndustry(req.industry());
            profile.setTeamSize(req.teamSize());
            profile.setPrimaryUseCase(req.primaryUseCase());
            profile.setErpSystems(req.erpSystems() == null ? List.of() : req.erpSystems());
            profile.setDeploymentPreference(req.deploymentPreference());
            profile.setComplianceRequirements(req.complianceRequirements() == null ? List.of() : req.complianceRequirements());
            profile.setCompletedAt(Instant.now());
        }

        profile = onboardingRepository.save(profile);
        user.setOnboardingCompleted(true);
        userRepository.save(user);

        auditService.record(userId, req.skip() ? "ONBOARDING_SKIPPED" : "ONBOARDING_COMPLETED",
                "ONBOARDING", profile.getId().toString(), "SUCCESS", ipAddress, Map.of());

        return toResponse(profile, user);
    }

    private OnboardingResponse toResponse(OnboardingProfileEntity p, UserEntity user) {
        return new OnboardingResponse(
                p.getCompanyName(),
                p.getIndustry(),
                p.getTeamSize(),
                p.getPrimaryUseCase(),
                p.getErpSystems() == null ? List.of() : p.getErpSystems(),
                p.getDeploymentPreference(),
                p.getComplianceRequirements() == null ? List.of() : p.getComplianceRequirements(),
                p.isSkipped(),
                user.isOnboardingCompleted(),
                p.getCompletedAt(),
                properties.getDashboardUrl());
    }
}
