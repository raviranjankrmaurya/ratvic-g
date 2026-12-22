// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.BillingAdjustmentEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillingAdjustmentRepository extends JpaRepository<BillingAdjustmentEntity, UUID> {
    List<BillingAdjustmentEntity> findBySubscriptionIdOrderByCreatedAtDesc(UUID subscriptionId);
    List<BillingAdjustmentEntity> findAllByOrderByCreatedAtDesc();
}
