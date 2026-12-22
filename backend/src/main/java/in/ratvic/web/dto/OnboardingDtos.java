// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.dto;

import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class OnboardingDtos {
    private OnboardingDtos() {}

    public record OnboardingUpsertRequest(
            @Size(max = 200) String companyName,
            @Size(max = 120) String industry,
            @Size(max = 60) String teamSize,
            @Size(max = 160) String primaryUseCase,
            List<String> erpSystems,
            @Size(max = 80) String deploymentPreference,
            List<String> complianceRequirements,
            boolean skip
    ) {}

    public record OnboardingResponse(
            String companyName,
            String industry,
            String teamSize,
            String primaryUseCase,
            List<String> erpSystems,
            String deploymentPreference,
            List<String> complianceRequirements,
            boolean skipped,
            boolean completed,
            Instant completedAt,
            String redirectUrl
    ) {}
}
