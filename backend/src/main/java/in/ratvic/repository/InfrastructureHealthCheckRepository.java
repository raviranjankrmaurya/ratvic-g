package in.ratvic.repository;

import in.ratvic.domain.InfrastructureHealthCheckEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InfrastructureHealthCheckRepository extends JpaRepository<InfrastructureHealthCheckEntity, String> {
    List<InfrastructureHealthCheckEntity> findAllByOrderByServiceNameAsc();
}
