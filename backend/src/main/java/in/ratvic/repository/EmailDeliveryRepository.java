package in.ratvic.repository;

import in.ratvic.domain.EmailDeliveryEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailDeliveryRepository extends JpaRepository<EmailDeliveryEntity, UUID> {
    List<EmailDeliveryEntity> findByCampaignIdOrderByCreatedAtDesc(UUID campaignId);
}
