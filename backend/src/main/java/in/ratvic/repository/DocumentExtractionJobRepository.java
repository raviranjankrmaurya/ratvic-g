// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.DocumentExtractionJobEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentExtractionJobRepository extends JpaRepository<DocumentExtractionJobEntity, UUID> {
    Optional<DocumentExtractionJobEntity> findByOrganizationIdAndDocumentIdAndStorageKey(
            UUID organizationId, UUID documentId, String storageKey);
}