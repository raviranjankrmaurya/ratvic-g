// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.OrganizationMemberEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OrganizationMemberRepository extends JpaRepository<OrganizationMemberEntity, UUID> {
    List<OrganizationMemberEntity> findByUserId(UUID userId);
    List<OrganizationMemberEntity> findByUserIdOrderByCreatedAtAsc(UUID userId);
    List<OrganizationMemberEntity> findByOrganizationId(UUID organizationId);
    Optional<OrganizationMemberEntity> findByOrganizationIdAndUserId(UUID organizationId, UUID userId);
    long countByUserId(UUID userId);
    long countByOrganizationId(UUID organizationId);

    @Query("SELECT m.organizationId, COUNT(m) FROM OrganizationMemberEntity m GROUP BY m.organizationId")
    List<Object[]> countGroupedByOrganizationId();
}
