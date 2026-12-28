// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.SecurityAlertEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SecurityAlertRepository extends JpaRepository<SecurityAlertEntity, UUID> {
    Page<SecurityAlertEntity> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);

    long countByStatusIn(List<String> statuses);

    Optional<SecurityAlertEntity> findFirstByAlertTypeAndDedupKeyAndStatusInOrderByCreatedAtDesc(
            String alertType,
            String dedupKey,
            List<String> statuses);
}
