package in.ratvic.repository;

import in.ratvic.domain.EmailCampaignEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailCampaignRepository extends JpaRepository<EmailCampaignEntity, UUID> {
    List<EmailCampaignEntity> findAllByOrderByCreatedAtDesc();
}
