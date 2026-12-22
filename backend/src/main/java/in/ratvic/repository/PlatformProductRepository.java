// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.PlatformProductEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformProductRepository extends JpaRepository<PlatformProductEntity, UUID> {
    List<PlatformProductEntity> findAllByOrderByCreatedAtDesc();
    Optional<PlatformProductEntity> findByCode(String code);
}
