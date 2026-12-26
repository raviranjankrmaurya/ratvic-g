// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.ReconciliationRunEntity;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReconciliationRunRepository extends JpaRepository<ReconciliationRunEntity, UUID> {
    List<ReconciliationRunEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<ReconciliationRunEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<ReconciliationRunEntity> findByOrganizationIdAndIdempotencyKey(UUID organizationId, String idempotencyKey);
    long countByOrganizationId(UUID organizationId);
    long countByOrganizationIdAndInvoiceNumberIgnoreCase(UUID organizationId, String invoiceNumber);
    long countByOrganizationIdAndApprovalStatus(UUID organizationId, String approvalStatus);
    long countByOrganizationIdAndApprovalStatusAndCreatedAtAfter(
            UUID organizationId, String approvalStatus, Instant createdAt);
}
