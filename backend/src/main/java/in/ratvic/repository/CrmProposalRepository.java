// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmProposalEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmProposalRepository extends JpaRepository<CrmProposalEntity, UUID> {
    List<CrmProposalEntity> findAllByOrderByCreatedAtDesc();
    List<CrmProposalEntity> findByDealIdOrderByCreatedAtDesc(UUID dealId);
    List<CrmProposalEntity> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);
    Optional<CrmProposalEntity> findByShareTokenHash(String shareTokenHash);
}
