// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.EmailCampaignEntity;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailCampaignRepository extends JpaRepository<EmailCampaignEntity, UUID> {
    List<EmailCampaignEntity> findAllByOrderByCreatedAtDesc();
    List<EmailCampaignEntity> findByStatusAndScheduledForBefore(String status, Instant cutoff);
}
