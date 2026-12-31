// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.UserTotpRecoveryCodeEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserTotpRecoveryCodeRepository extends JpaRepository<UserTotpRecoveryCodeEntity, UUID> {
    List<UserTotpRecoveryCodeEntity> findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(UUID userId);
    long countByUserIdAndUsedAtIsNull(UUID userId);
    void deleteByUserId(UUID userId);
}
