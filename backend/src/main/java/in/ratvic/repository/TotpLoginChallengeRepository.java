// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.TotpLoginChallengeEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TotpLoginChallengeRepository extends JpaRepository<TotpLoginChallengeEntity, UUID> {
    Optional<TotpLoginChallengeEntity> findByTokenHash(String tokenHash);
    void deleteByUserIdAndUsedAtIsNull(UUID userId);
}
