// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.IntegrationSyncLogEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IntegrationSyncLogRepository extends JpaRepository<IntegrationSyncLogEntity, UUID> {
    List<IntegrationSyncLogEntity> findTop50ByOrganizationIdAndIntegrationIdOrderByCreatedAtDesc(UUID organizationId, UUID integrationId);
}
