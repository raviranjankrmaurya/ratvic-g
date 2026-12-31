// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.UserTotpRecoveryCodeEntity;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserTotpRecoveryCodeRepository extends JpaRepository<UserTotpRecoveryCodeEntity, UUID> {
    List<UserTotpRecoveryCodeEntity> findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(UUID userId);
    long countByUserIdAndUsedAtIsNull(UUID userId);
    void deleteByUserId(UUID userId);

    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("""
            UPDATE UserTotpRecoveryCodeEntity r
            SET r.usedAt = :now
            WHERE r.id = :id
              AND r.userId = :userId
              AND r.usedAt IS NULL
            """)
    int consumeUnusedCode(
            @Param("id") UUID id,
            @Param("userId") UUID userId,
            @Param("now") Instant now);
}
