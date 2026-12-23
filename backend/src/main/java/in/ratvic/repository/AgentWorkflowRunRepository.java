// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AgentWorkflowRunEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AgentWorkflowRunRepository extends JpaRepository<AgentWorkflowRunEntity, UUID> {
    List<AgentWorkflowRunEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<AgentWorkflowRunEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<AgentWorkflowRunEntity> findByOrganizationIdAndIdempotencyKey(UUID organizationId, String idempotencyKey);
    long countByOrganizationIdAndStatus(UUID organizationId, String status);
}
