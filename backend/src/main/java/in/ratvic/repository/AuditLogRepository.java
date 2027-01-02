// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AuditLogEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditLogRepository extends JpaRepository<AuditLogEntity, UUID> {
    List<AuditLogEntity> findTop100ByOrderByCreatedAtDesc();
    List<AuditLogEntity> findTop500ByOrderByCreatedAtDesc();
    List<AuditLogEntity> findTop100ByActorUserIdOrderByCreatedAtDesc(UUID actorUserId);
    List<AuditLogEntity> findTop100ByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    List<AuditLogEntity> findTop25ByResourceIdOrderByCreatedAtDesc(String resourceId);
}
