// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.WebsitePageEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WebsitePageRepository extends JpaRepository<WebsitePageEntity, UUID> {
    List<WebsitePageEntity> findByPublishedTrueOrderBySlugAsc();
    Optional<WebsitePageEntity> findBySlugAndPublishedTrue(String slug);
}
