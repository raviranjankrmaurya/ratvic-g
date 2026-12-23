// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AiGatewayPolicyEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiGatewayPolicyRepository extends JpaRepository<AiGatewayPolicyEntity, UUID> {
    Optional<AiGatewayPolicyEntity> findByOrganizationId(UUID organizationId);
}
