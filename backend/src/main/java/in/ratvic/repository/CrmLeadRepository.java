// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmLeadEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmLeadRepository extends JpaRepository<CrmLeadEntity, UUID> {
    List<CrmLeadEntity> findAllByOrderByCreatedAtDesc();
    Optional<CrmLeadEntity> findFirstByEmailIgnoreCaseOrderByCreatedAtDesc(String email);
    List<CrmLeadEntity> findByCompanyNameIgnoreCaseOrderByCreatedAtDesc(String companyName);
}
