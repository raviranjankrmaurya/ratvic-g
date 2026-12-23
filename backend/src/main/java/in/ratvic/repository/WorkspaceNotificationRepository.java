// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.WorkspaceNotificationEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkspaceNotificationRepository extends JpaRepository<WorkspaceNotificationEntity, UUID> {
    List<WorkspaceNotificationEntity> findTop50ByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<WorkspaceNotificationEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    long countByOrganizationIdAndReadAtIsNull(UUID organizationId);
}
