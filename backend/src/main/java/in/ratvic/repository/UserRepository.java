// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.UserEntity;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<UserEntity, UUID> {
    Optional<UserEntity> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<UserEntity> findAllByIdIn(Collection<UUID> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM UserEntity u WHERE u.id = :id")
    Optional<UserEntity> findLockedById(@Param("id") UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("""
            UPDATE UserEntity u
            SET u.totpLastVerifiedStep = :step,
                u.totpFailedAttempts = 0,
                u.totpLockedUntil = NULL,
                u.updatedAt = :now
            WHERE u.id = :userId
              AND u.totpEnabled = true
              AND (u.totpLastVerifiedStep IS NULL OR u.totpLastVerifiedStep < :step)
            """)
    int advanceTotpStepIfNewer(
            @Param("userId") UUID userId,
            @Param("step") long step,
            @Param("now") Instant now);

    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("""
            UPDATE UserEntity u
            SET u.totpFailedAttempts = u.totpFailedAttempts + 1,
                u.totpLockedUntil = CASE
                    WHEN (u.totpFailedAttempts + 1) >= :maxAttempts THEN :lockedUntil
                    ELSE u.totpLockedUntil
                END,
                u.updatedAt = :now
            WHERE u.id = :userId
            """)
    int incrementTotpFailuresAtomically(
            @Param("userId") UUID userId,
            @Param("maxAttempts") int maxAttempts,
            @Param("lockedUntil") Instant lockedUntil,
            @Param("now") Instant now);
}
