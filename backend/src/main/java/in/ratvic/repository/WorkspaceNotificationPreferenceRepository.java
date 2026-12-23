// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.WorkspaceNotificationPreferenceEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkspaceNotificationPreferenceRepository extends JpaRepository<WorkspaceNotificationPreferenceEntity, UUID> {
    Optional<WorkspaceNotificationPreferenceEntity> findByOrganizationIdAndUserId(UUID organizationId, UUID userId);
}
