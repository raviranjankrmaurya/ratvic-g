// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.SupportTicketEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportTicketRepository extends JpaRepository<SupportTicketEntity, UUID> {
    List<SupportTicketEntity> findAllByOrderByCreatedAtDesc();
    List<SupportTicketEntity> findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByCreatedAtDesc(UUID organizationId, String organizationName);
}
