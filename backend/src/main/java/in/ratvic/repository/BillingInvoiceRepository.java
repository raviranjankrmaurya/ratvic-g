// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.BillingInvoiceEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillingInvoiceRepository extends JpaRepository<BillingInvoiceEntity, UUID> {
    List<BillingInvoiceEntity> findAllByOrderByCreatedAtDesc();
    List<BillingInvoiceEntity> findBySubscriptionIdOrderByCreatedAtDesc(UUID subscriptionId);
}
