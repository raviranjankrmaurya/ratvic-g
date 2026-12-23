// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AutomationExecutionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AutomationExecutionRepository extends JpaRepository<AutomationExecutionEntity, UUID> {
    List<AutomationExecutionEntity> findByOrganizationIdAndAutomationIdOrderByCreatedAtDesc(UUID organizationId, UUID automationId);
    List<AutomationExecutionEntity> findTop50ByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<AutomationExecutionEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<AutomationExecutionEntity> findByOrganizationIdAndIdempotencyKey(UUID organizationId, String idempotencyKey);
}
