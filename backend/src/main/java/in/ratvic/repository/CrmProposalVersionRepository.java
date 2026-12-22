// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmProposalVersionEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmProposalVersionRepository extends JpaRepository<CrmProposalVersionEntity, UUID> {
    List<CrmProposalVersionEntity> findByProposalIdOrderByVersionDesc(UUID proposalId);
}
