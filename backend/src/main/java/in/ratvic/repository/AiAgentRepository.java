// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AiAgentEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AiAgentRepository extends JpaRepository<AiAgentEntity, UUID> {
    List<AiAgentEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<AiAgentEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    long countByOrganizationId(UUID organizationId);
    long countByOrganizationIdAndStatus(UUID organizationId, String status);

    @Query("SELECT a.organizationId, COUNT(a) FROM AiAgentEntity a GROUP BY a.organizationId")
    List<Object[]> countGroupedByOrganizationId();
}
