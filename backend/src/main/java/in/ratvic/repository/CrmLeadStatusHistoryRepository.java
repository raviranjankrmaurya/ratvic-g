// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmLeadStatusHistoryEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmLeadStatusHistoryRepository extends JpaRepository<CrmLeadStatusHistoryEntity, UUID> {
    List<CrmLeadStatusHistoryEntity> findByLeadIdOrderByCreatedAtDesc(UUID leadId);
}
