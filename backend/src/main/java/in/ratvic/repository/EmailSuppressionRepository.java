// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.EmailSuppressionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailSuppressionRepository extends JpaRepository<EmailSuppressionEntity, UUID> {
    List<EmailSuppressionEntity> findAllByOrderByCreatedAtDesc();
    boolean existsByEmailIgnoreCase(String email);
    Optional<EmailSuppressionEntity> findByEmailIgnoreCase(String email);
}
