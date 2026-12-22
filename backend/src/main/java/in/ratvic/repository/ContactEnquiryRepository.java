// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.ContactEnquiryEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactEnquiryRepository extends JpaRepository<ContactEnquiryEntity, UUID> {
    Optional<ContactEnquiryEntity> findTopByWorkEmailIgnoreCaseAndTopicOrderByCreatedAtDesc(
            String workEmail,
            String topic);
}
