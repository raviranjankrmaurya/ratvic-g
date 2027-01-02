// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.BillingInvoiceEntity;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BillingInvoiceRepository extends JpaRepository<BillingInvoiceEntity, UUID> {
    List<BillingInvoiceEntity> findAllByOrderByCreatedAtDesc();
    List<BillingInvoiceEntity> findBySubscriptionIdOrderByCreatedAtDesc(UUID subscriptionId);

    @Query("SELECT COALESCE(SUM(i.collectedAmount), 0) FROM BillingInvoiceEntity i WHERE i.subscriptionId = :subscriptionId")
    BigDecimal sumCollectedAmountBySubscriptionId(@Param("subscriptionId") UUID subscriptionId);
}
