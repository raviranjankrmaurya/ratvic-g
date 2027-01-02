// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.service.DocumentExtractionQueueService.ClaimedJob;
import in.ratvic.service.DocumentExtractionQueueService.SourceDocument;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class DocumentExtractionWorker {

    private static final Logger log = LoggerFactory.getLogger(DocumentExtractionWorker.class);
    private final DocumentExtractionQueueService queue;
    private final DocumentExtractionRouterService router;
    private final boolean enabled;
    private final int batchSize;
    private final AtomicBoolean pollInFlight = new AtomicBoolean(false);
    private Executor workerTaskExecutor;

    public DocumentExtractionWorker(
            DocumentExtractionQueueService queue,
            DocumentExtractionRouterService router,
            @Value("${RATVIC_DOCUMENT_EXTRACTION_WORKER_ENABLED:false}") boolean enabled,
            @Value("${RATVIC_DOCUMENT_EXTRACTION_BATCH_SIZE:2}") int batchSize) {
        this.queue = queue;
        this.router = router;
        this.enabled = enabled;
        this.batchSize = Math.max(1, Math.min(batchSize, 5));
    }

    @Autowired(required = false)
    public void setWorkerTaskExecutor(@Qualifier("workerTaskExecutor") Executor workerTaskExecutor) {
        this.workerTaskExecutor = workerTaskExecutor;
    }

    @Scheduled(fixedDelayString = "${RATVIC_DOCUMENT_EXTRACTION_POLL_MS:5000}",
            initialDelayString = "${RATVIC_DOCUMENT_EXTRACTION_INITIAL_DELAY_MS:15000}")
    public void poll() {
        if (!enabled) return;
        if (workerTaskExecutor != null) {
            if (!pollInFlight.compareAndSet(false, true)) return;
            workerTaskExecutor.execute(() -> {
                try {
                    runBatch();
                } finally {
                    pollInFlight.set(false);
                }
            });
            return;
        }
        runBatch();
    }

    private void runBatch() {
        for (int i = 0; i < batchSize; i++) {
            var claimed = queue.claimNext();
            if (claimed.isEmpty()) return;
            process(claimed.get());
        }
    }

    private void process(ClaimedJob job) {
        try {
            SourceDocument source = queue.loadSource(job);
            DocumentExtractionRouterService.RoutedExtraction result = router.extract(
                    job.organizationId(), job.documentId(), job.storageKey(), source.contentType(), source.bytes());
            queue.complete(job, result);
        } catch (PdfTextExtractionService.OcrRequiredException
                 | DocumentExtractionQueueService.DocumentNotProcessableException
                 | IllegalArgumentException ex) {
            queue.block(job, ex.getMessage());
        } catch (Exception ex) {
            // Never log document bytes, extracted text, supplier data, or raw exception messages.
            log.warn("Document extraction attempt failed: jobId={}, attempt={}, errorType={}",
                    job.id(), job.attemptCount(), ex.getClass().getSimpleName());
            queue.retryOrDeadLetter(job, "Transient extraction/storage failure: " + ex.getClass().getSimpleName());
        }
    }
}
