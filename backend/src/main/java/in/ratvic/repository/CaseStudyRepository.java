// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CaseStudyEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CaseStudyRepository extends JpaRepository<CaseStudyEntity, UUID> {
    List<CaseStudyEntity> findByPublishedTrueOrderByDisplayOrderAsc();
    Optional<CaseStudyEntity> findBySlugAndPublishedTrue(String slug);
    List<CaseStudyEntity> findAllByOrderByDisplayOrderAsc();
    Optional<CaseStudyEntity> findBySlug(String slug);
}
