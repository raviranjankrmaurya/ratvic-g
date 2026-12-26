// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.IntegrationEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface IntegrationRepository extends JpaRepository<IntegrationEntity, UUID> {
    List<IntegrationEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<IntegrationEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    long countByOrganizationId(UUID organizationId);
    long countByOrganizationIdAndStatus(UUID organizationId, String status);

    @Query("SELECT i.organizationId, COUNT(i) FROM IntegrationEntity i GROUP BY i.organizationId")
    List<Object[]> countGroupedByOrganizationId();
}
