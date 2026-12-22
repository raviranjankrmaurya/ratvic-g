// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmContactConsentRecordEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmContactConsentRecordRepository extends JpaRepository<CrmContactConsentRecordEntity, UUID> {
    List<CrmContactConsentRecordEntity> findByContactIdOrderByCreatedAtDesc(UUID contactId);
}
