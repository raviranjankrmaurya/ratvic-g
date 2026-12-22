// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AdminProjectEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdminProjectRepository extends JpaRepository<AdminProjectEntity, UUID> {
    List<AdminProjectEntity> findAllByOrderByUpdatedAtDesc();
    List<AdminProjectEntity> findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByUpdatedAtDesc(UUID organizationId, String organizationName);
}
