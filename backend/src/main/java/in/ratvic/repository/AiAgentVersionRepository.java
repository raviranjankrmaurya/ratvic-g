// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AiAgentVersionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiAgentVersionRepository extends JpaRepository<AiAgentVersionEntity, UUID> {
    List<AiAgentVersionEntity> findByOrganizationIdAndAgentIdOrderByVersionDesc(UUID organizationId, UUID agentId);
    Optional<AiAgentVersionEntity> findByOrganizationIdAndAgentIdAndVersion(UUID organizationId, UUID agentId, int version);
}
