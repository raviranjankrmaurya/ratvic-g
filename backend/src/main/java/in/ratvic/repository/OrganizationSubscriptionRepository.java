// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.OrganizationSubscriptionEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrganizationSubscriptionRepository extends JpaRepository<OrganizationSubscriptionEntity, UUID> {
    List<OrganizationSubscriptionEntity> findAllByOrderByUpdatedAtDesc();
    long countByProductCodeIgnoreCase(String productCode);
    List<OrganizationSubscriptionEntity> findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByUpdatedAtDesc(UUID organizationId, String organizationName);
}
