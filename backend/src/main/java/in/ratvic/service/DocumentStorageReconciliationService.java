// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.repository.DocumentRepository;
import in.ratvic.security.RlsContextHelper;
import java.time.Duration;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Removes only old objects under the application's generated document prefix
 * that have no committed document metadata row. A 24-hour grace period avoids
 * racing uploads whose database transaction has not completed.
 */
@Service
public class DocumentStorageReconciliationService {

    private static final Logger log = LoggerFactory.getLogger(DocumentStorageReconciliationService.class);

    private final NeonObjectStorageService storage;
    private final DocumentRepository documents;
    private final boolean enabled;
    private final Duration gracePeriod;
    private RlsContextHelper rlsContext;

    public DocumentStorageReconciliationService(
            NeonObjectStorageService storage,
            DocumentRepository documents,
            @Value("${RATVIC_OBJECT_STORAGE_ORPHAN_CLEANUP_ENABLED:false}") boolean enabled,
            @Value("${RATVIC_OBJECT_STORAGE_ORPHAN_GRACE_HOURS:24}") long graceHours) {
        this.storage = storage;
        this.documents = documents;
        this.enabled = enabled;
        this.gracePeriod = Duration.ofHours(Math.max(24, Math.min(graceHours, 24L * 30)));
    }

    @Autowired(required = false)
    public void setRlsContext(RlsContextHelper rlsContext) {
        this.rlsContext = rlsContext;
    }

    @Scheduled(fixedDelayString = "${RATVIC_OBJECT_STORAGE_ORPHAN_CLEANUP_INTERVAL_MS:86400000}",
            initialDelayString = "${RATVIC_OBJECT_STORAGE_ORPHAN_CLEANUP_INITIAL_DELAY_MS:300000}")
    @Transactional(readOnly = true)
    public void reconcileOrphanObjects() {
        if (!enabled || !storage.isEnabled()) return;
        if (rlsContext != null) {
            rlsContext.enableAdminBypass();
        }

        Instant cutoff = Instant.now().minus(gracePeriod);
        int deleted = 0;
        int retained = 0;
        try {
            for (NeonObjectStorageService.StoredObjectCandidate candidate : storage.listDocumentObjectsOlderThan(cutoff)) {
                if (documents.existsByStorageKeyAndStorageProvider(candidate.key(), "NEON_OBJECT_STORAGE")) {
                    retained++;
                    continue;
                }
                try {
                    storage.delete(candidate.key());
                    deleted++;
                } catch (RuntimeException ex) {
                    log.error("Unable to delete orphan document object key={}", candidate.key(), ex);
                }
            }
            log.info("Document object reconciliation completed: deleted={}, retained={}, cutoff={}",
                    deleted, retained, cutoff);
        } catch (RuntimeException ex) {
            log.error("Document object reconciliation failed; no metadata rows were changed", ex);
        }
    }
}
