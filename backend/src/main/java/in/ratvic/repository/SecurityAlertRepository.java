// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.SecurityAlertEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SecurityAlertRepository extends JpaRepository<SecurityAlertEntity, UUID> {
    List<SecurityAlertEntity> findAllByOrderByCreatedAtDesc();

    long countByStatusIn(List<String> statuses);

    Optional<SecurityAlertEntity> findFirstByAlertTypeAndDedupKeyAndStatusInOrderByCreatedAtDesc(
            String alertType,
            String dedupKey,
            List<String> statuses);
}
