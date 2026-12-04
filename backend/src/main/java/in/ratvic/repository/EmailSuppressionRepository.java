package in.ratvic.repository;

import in.ratvic.domain.EmailSuppressionEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailSuppressionRepository extends JpaRepository<EmailSuppressionEntity, UUID> {
    List<EmailSuppressionEntity> findAllByOrderByCreatedAtDesc();
    boolean existsByEmailIgnoreCase(String email);
}
