// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AiProviderCredentialEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiProviderCredentialRepository extends JpaRepository<AiProviderCredentialEntity, UUID> {
    Optional<AiProviderCredentialEntity> findByOrganizationId(UUID organizationId);
    void deleteByOrganizationId(UUID organizationId);
}
