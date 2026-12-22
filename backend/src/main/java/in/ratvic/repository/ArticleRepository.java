// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.ArticleEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ArticleRepository extends JpaRepository<ArticleEntity, UUID> {
    List<ArticleEntity> findByPublishedTrueOrderByPublishedDateDesc();
    List<ArticleEntity> findByPublishedTrueAndCategoryIgnoreCaseOrderByPublishedDateDesc(String category);
    Optional<ArticleEntity> findBySlugAndPublishedTrue(String slug);
    List<ArticleEntity> findAllByOrderByUpdatedAtDesc();
    Optional<ArticleEntity> findBySlug(String slug);
}
