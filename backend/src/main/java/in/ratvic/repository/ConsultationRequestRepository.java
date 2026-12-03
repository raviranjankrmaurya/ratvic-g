package in.ratvic.repository;

import in.ratvic.domain.ConsultationRequestEntity;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsultationRequestRepository extends JpaRepository<ConsultationRequestEntity, UUID> {
}
