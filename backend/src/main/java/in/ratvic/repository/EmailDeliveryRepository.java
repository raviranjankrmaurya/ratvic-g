// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.EmailDeliveryEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailDeliveryRepository extends JpaRepository<EmailDeliveryEntity, UUID> {
    List<EmailDeliveryEntity> findByCampaignIdOrderByCreatedAtDesc(UUID campaignId);
    Optional<EmailDeliveryEntity> findByProviderMessageId(String providerMessageId);
}
