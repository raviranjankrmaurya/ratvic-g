// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AutomationEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AutomationRepository extends JpaRepository<AutomationEntity, UUID> {
    List<AutomationEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<AutomationEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
