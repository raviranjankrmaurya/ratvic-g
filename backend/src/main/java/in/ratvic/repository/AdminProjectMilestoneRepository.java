// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AdminProjectMilestoneEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdminProjectMilestoneRepository extends JpaRepository<AdminProjectMilestoneEntity, UUID> {
    List<AdminProjectMilestoneEntity> findByProjectIdOrderByDueDateAscCreatedAtAsc(UUID projectId);
}
