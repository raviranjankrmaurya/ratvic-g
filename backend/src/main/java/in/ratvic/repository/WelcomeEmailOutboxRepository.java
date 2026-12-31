// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.WelcomeEmailOutboxEntity;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WelcomeEmailOutboxRepository extends JpaRepository<WelcomeEmailOutboxEntity, UUID> {
    Optional<WelcomeEmailOutboxEntity> findByUserId(UUID userId);
    boolean existsByUserId(UUID userId);
    long countByStatus(String status);
    List<WelcomeEmailOutboxEntity> findTop20ByStatusInAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(
            Collection<String> statuses, Instant now);
}
