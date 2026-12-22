// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.SolutionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SolutionRepository extends JpaRepository<SolutionEntity, UUID> {
    List<SolutionEntity> findByPublishedTrueOrderByDisplayOrderAsc();
    Optional<SolutionEntity> findBySlugAndPublishedTrue(String slug);
    List<SolutionEntity> findAllByOrderByDisplayOrderAsc();
    Optional<SolutionEntity> findBySlug(String slug);
}
