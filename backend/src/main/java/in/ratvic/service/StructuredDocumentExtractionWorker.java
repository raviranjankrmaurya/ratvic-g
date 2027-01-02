// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.service.StructuredExtractionQueueService.ClaimedJob;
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
public class StructuredDocumentExtractionWorker {
    private static final Logger log = LoggerFactory.getLogger(StructuredDocumentExtractionWorker.class);
    private final StructuredExtractionQueueService queue;
    private final StructuredDocumentExtractionService extractor;
    private final boolean enabled;
    private final int batchSize;
    private final AtomicBoolean pollInFlight = new AtomicBoolean(false);
    private Executor workerTaskExecutor;

    public StructuredDocumentExtractionWorker(StructuredExtractionQueueService queue,
            StructuredDocumentExtractionService extractor,
            @Value("${RATVIC_STRUCTURED_EXTRACTION_WORKER_ENABLED:false}") boolean enabled,
            @Value("${RATVIC_STRUCTURED_EXTRACTION_BATCH_SIZE:1}") int batchSize) {
        this.queue = queue;
        this.extractor = extractor;
        this.enabled = enabled;
        this.batchSize = Math.max(1, Math.min(batchSize, 2));
    }

    @Autowired(required = false)
    public void setWorkerTaskExecutor(@Qualifier("workerTaskExecutor") Executor workerTaskExecutor) {
        this.workerTaskExecutor = workerTaskExecutor;
    }

    @Scheduled(fixedDelayString = "${RATVIC_STRUCTURED_EXTRACTION_POLL_MS:10000}",
            initialDelayString = "${RATVIC_STRUCTURED_EXTRACTION_INITIAL_DELAY_MS:30000}")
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
            String sourceText = queue.loadText(job);
            var candidate = extractor.extract(job.organizationId(), sourceText);
            queue.complete(job, candidate.candidateJson(), candidate.provider(), candidate.model());
        } catch (StructuredExtractionQueueService.DocumentSourceChangedException ex) {
            queue.block(job, ex.getMessage());
        } catch (in.ratvic.web.exception.ApiException ex) {
            String code = ex.getCode();
            if ("AI_PROVIDER_NOT_CONFIGURED".equals(code) || "AI_PROVIDER_NOT_VERIFIED".equals(code)
                    || "AI_PROVIDER_AUTH_FAILED".equals(code) || "AI_PROVIDER_NOT_SUPPORTED".equals(code)) {
                queue.block(job, code);
            } else {
                queue.retryOrDeadLetter(job, code);
            }
        } catch (StructuredDocumentExtractionService.InvalidStructuredExtractionException
                 | IllegalArgumentException ex) {
            queue.retryOrDeadLetter(job, ex.getMessage());
        } catch (Exception ex) {
            log.warn("Structured extraction failed: jobId={}, errorType={}",
                    job.id(), ex.getClass().getSimpleName());
            queue.retryOrDeadLetter(job, "Unexpected structured extraction failure.");
        }
    }
}
