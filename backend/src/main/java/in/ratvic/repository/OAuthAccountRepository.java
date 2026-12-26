// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.OAuthAccountEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OAuthAccountRepository extends JpaRepository<OAuthAccountEntity, UUID> {
    Optional<OAuthAccountEntity> findByProviderAndProviderUserId(String provider, String providerUserId);
    List<OAuthAccountEntity> findByUserIdOrderByCreatedAtAsc(UUID userId);
    Optional<OAuthAccountEntity> findByUserIdAndProvider(UUID userId, String provider);
    long countByUserId(UUID userId);
}
