// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.EmailDeliveryEventEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailDeliveryEventRepository extends JpaRepository<EmailDeliveryEventEntity, UUID> {
    Optional<EmailDeliveryEventEntity> findBySvixId(String svixId);
    List<EmailDeliveryEventEntity> findByProviderMessageIdOrderByProcessedAtDesc(String providerMessageId);
    List<EmailDeliveryEventEntity> findTop50ByOrderByProcessedAtDesc();
}
