// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmActivityEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmActivityRepository extends JpaRepository<CrmActivityEntity, UUID> {
    List<CrmActivityEntity> findTop100ByOrderByCreatedAtDesc();
    List<CrmActivityEntity> findByRelatedIdOrderByCreatedAtDesc(UUID relatedId);
}
