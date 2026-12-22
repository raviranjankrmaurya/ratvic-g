// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CmsContentRevisionEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CmsContentRevisionRepository extends JpaRepository<CmsContentRevisionEntity, UUID> {
    List<CmsContentRevisionEntity> findByEntityTypeAndEntityIdOrderByVersionNumberDesc(String entityType, UUID entityId);
    List<CmsContentRevisionEntity> findTop50ByOrderByCreatedAtDesc();
}
