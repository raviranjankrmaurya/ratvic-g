// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmTaskEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmTaskRepository extends JpaRepository<CrmTaskEntity, UUID> {
    List<CrmTaskEntity> findAllByOrderByCreatedAtDesc();
    List<CrmTaskEntity> findByRelatedIdOrderByCreatedAtDesc(UUID relatedId);
}
