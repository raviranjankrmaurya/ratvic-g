// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.ServiceEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceRepository extends JpaRepository<ServiceEntity, UUID> {
    List<ServiceEntity> findByPublishedTrueOrderByDisplayOrderAsc();
    Optional<ServiceEntity> findBySlugAndPublishedTrue(String slug);
    List<ServiceEntity> findAllByOrderByDisplayOrderAsc();
    Optional<ServiceEntity> findBySlug(String slug);
}
