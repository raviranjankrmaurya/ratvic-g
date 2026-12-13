package in.ratvic.repository;

import in.ratvic.domain.EmailChangeRequestEntity;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailChangeRequestRepository extends JpaRepository<EmailChangeRequestEntity, UUID> {
    Optional<EmailChangeRequestEntity> findByTokenHash(String tokenHash);
    Optional<EmailChangeRequestEntity> findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(UUID userId);
}
