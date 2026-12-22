// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmDealEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmDealRepository extends JpaRepository<CrmDealEntity, UUID> {
    List<CrmDealEntity> findAllByOrderByCreatedAtDesc();
    List<CrmDealEntity> findByArchivedFalseOrderByCreatedAtDesc();
    List<CrmDealEntity> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);
}
