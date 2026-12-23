// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.OrganizationInvitationEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrganizationInvitationRepository extends JpaRepository<OrganizationInvitationEntity, UUID> {
    List<OrganizationInvitationEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<OrganizationInvitationEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<OrganizationInvitationEntity> findByTokenHash(String tokenHash);
    Optional<OrganizationInvitationEntity> findFirstByOrganizationIdAndEmailIgnoreCaseAndStatus(UUID organizationId, String email, String status);
}
