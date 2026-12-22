// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AudienceSegmentEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AudienceSegmentRepository extends JpaRepository<AudienceSegmentEntity, UUID> {
    List<AudienceSegmentEntity> findAllByOrderByCreatedAtDesc();
}
