// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmContactEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmContactRepository extends JpaRepository<CrmContactEntity, UUID> {
    List<CrmContactEntity> findAllByOrderByCreatedAtDesc();
    Optional<CrmContactEntity> findByEmailIgnoreCase(String email);
    List<CrmContactEntity> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    List<CrmContactEntity> findByMarketingConsentTrueAndSuppressedFalse();
    long countByMarketingConsentTrueAndSuppressedFalse();
}
