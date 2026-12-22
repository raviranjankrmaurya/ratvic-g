// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.SystemConfigurationEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SystemConfigurationRepository extends JpaRepository<SystemConfigurationEntity, String> {
    List<SystemConfigurationEntity> findAllByOrderByCategoryAscConfigKeyAsc();
}
