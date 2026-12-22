// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CmsMediaAssetEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CmsMediaAssetRepository extends JpaRepository<CmsMediaAssetEntity, UUID> {
    List<CmsMediaAssetEntity> findAllByOrderByCreatedAtDesc();
}
