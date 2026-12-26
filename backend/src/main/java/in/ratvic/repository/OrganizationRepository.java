// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.OrganizationEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrganizationRepository extends JpaRepository<OrganizationEntity, UUID> {
    Optional<OrganizationEntity> findBySlug(String slug);
    Optional<OrganizationEntity> findByNameIgnoreCase(String name);
    Optional<OrganizationEntity> findFirstByNameIgnoreCaseOrderByCreatedAtAsc(String name);
    Optional<OrganizationEntity> findFirstByOwnerUserIdAndDefaultPersonalTrue(UUID ownerUserId);
}
