// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.ConfigurationChangeHistoryEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConfigurationChangeHistoryRepository extends JpaRepository<ConfigurationChangeHistoryEntity, UUID> {
    List<ConfigurationChangeHistoryEntity> findByConfigKeyOrderByChangedAtDesc(String configKey);
    List<ConfigurationChangeHistoryEntity> findTop100ByOrderByChangedAtDesc();
}
