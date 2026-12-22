// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.IndustryEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IndustryRepository extends JpaRepository<IndustryEntity, UUID> {
    List<IndustryEntity> findByPublishedTrueOrderByDisplayOrderAsc();
    Optional<IndustryEntity> findBySlugAndPublishedTrue(String slug);
    List<IndustryEntity> findAllByOrderByDisplayOrderAsc();
    Optional<IndustryEntity> findBySlug(String slug);
}
