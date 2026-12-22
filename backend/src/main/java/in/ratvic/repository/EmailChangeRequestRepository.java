// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.EmailChangeRequestEntity;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmailChangeRequestRepository extends JpaRepository<EmailChangeRequestEntity, UUID> {
    Optional<EmailChangeRequestEntity> findByTokenHash(String tokenHash);
    Optional<EmailChangeRequestEntity> findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(UUID userId);

    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("UPDATE EmailChangeRequestEntity e SET e.usedAt = :now WHERE e.userId = :userId AND e.usedAt IS NULL")
    int expireActiveForUser(@Param("userId") UUID userId, @Param("now") Instant now);
}
