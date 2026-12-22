// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.CrmCompanyEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CrmCompanyRepository extends JpaRepository<CrmCompanyEntity, UUID> {
    List<CrmCompanyEntity> findAllByOrderByCreatedAtDesc();
    Optional<CrmCompanyEntity> findFirstByNameIgnoreCase(String name);
    Optional<CrmCompanyEntity> findFirstByDomainIgnoreCase(String domain);
}
