// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.TotpLoginChallengeEntity;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TotpLoginChallengeRepository extends JpaRepository<TotpLoginChallengeEntity, UUID> {
    Optional<TotpLoginChallengeEntity> findByTokenHash(String tokenHash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM TotpLoginChallengeEntity c WHERE c.tokenHash = :tokenHash")
    Optional<TotpLoginChallengeEntity> findLockedByTokenHash(@Param("tokenHash") String tokenHash);

    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("""
            UPDATE TotpLoginChallengeEntity c
            SET c.usedAt = :now
            WHERE c.id = :id
              AND c.usedAt IS NULL
              AND c.expiresAt > :now
            """)
    int markUsedIfActive(@Param("id") UUID id, @Param("now") Instant now);

    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("""
            UPDATE TotpLoginChallengeEntity c
            SET c.attempts = c.attempts + 1
            WHERE c.id = :id
              AND c.usedAt IS NULL
              AND c.attempts < c.maxAttempts
            """)
    int incrementAttemptsIfActive(@Param("id") UUID id);

    void deleteByUserIdAndUsedAtIsNull(UUID userId);

    @Modifying
    @Query(value = """
            DELETE FROM totp_login_challenges
            WHERE id IN (
                SELECT id FROM totp_login_challenges
                WHERE (used_at IS NOT NULL AND used_at < :consumedBefore)
                   OR (used_at IS NULL AND expires_at < :expiredBefore)
                ORDER BY created_at ASC
                LIMIT :batchSize
            )
            """, nativeQuery = true)
    int deleteExpiredOrConsumedBatch(
            @Param("consumedBefore") Instant consumedBefore,
            @Param("expiredBefore") Instant expiredBefore,
            @Param("batchSize") int batchSize);
}
