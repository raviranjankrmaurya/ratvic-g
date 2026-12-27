// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.DocumentEntity;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentRepository extends JpaRepository<DocumentEntity, UUID> {
    List<DocumentEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    List<DocumentEntity> findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID organizationId);
    List<DocumentEntity> findByOrganizationIdAndDeletedAtIsNotNullOrderByDeletedAtDesc(UUID organizationId);
    Optional<DocumentEntity> findByIdAndOrganizationIdAndDeletedAtIsNull(UUID id, UUID organizationId);
    Optional<DocumentEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<DocumentEntity> findByOrganizationIdAndDocumentTypeAndDocumentNumberIgnoreCase(
            UUID organizationId, String documentType, String documentNumber);
    boolean existsByOrganizationIdAndDocumentTypeAndDocumentNumberIgnoreCase(
            UUID organizationId, String documentType, String documentNumber);
    boolean existsByStorageKeyAndStorageProvider(String storageKey, String storageProvider);
    long countByOrganizationId(UUID organizationId);
    long countByOrganizationIdAndDeletedAtIsNull(UUID organizationId);
    long countByOrganizationIdAndDeletedAtIsNullAndCreatedAtAfter(UUID organizationId, Instant createdAt);
    long countByOrganizationIdAndCreatedAtAfter(UUID organizationId, Instant createdAt);
    List<DocumentEntity> findByOrganizationIdAndLinkedPoDocumentIdAndDeletedAtIsNullOrderByCreatedAtDesc(
            UUID organizationId, UUID linkedPoDocumentId);
}
