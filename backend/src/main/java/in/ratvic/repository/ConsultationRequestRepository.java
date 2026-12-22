// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.ConsultationRequestEntity;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsultationRequestRepository extends JpaRepository<ConsultationRequestEntity, UUID> {
    Optional<ConsultationRequestEntity> findTopByWorkEmailIgnoreCaseAndPreferredDateAndPreferredTimeSlotOrderByCreatedAtDesc(
            String workEmail,
            LocalDate preferredDate,
            String preferredTimeSlot);
}
