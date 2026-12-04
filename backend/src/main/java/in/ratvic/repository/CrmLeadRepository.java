package in.ratvic.repository;

import in.ratvic.domain.CrmLeadEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmLeadRepository extends JpaRepository<CrmLeadEntity, UUID> {
    List<CrmLeadEntity> findAllByOrderByCreatedAtDesc();
}
