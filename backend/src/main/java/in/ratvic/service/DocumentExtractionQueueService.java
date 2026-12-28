// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.DocumentEntity;
import in.ratvic.repository.DocumentRepository;
import in.ratvic.service.DocumentExtractionRouterService.RoutedExtraction;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DocumentExtractionQueueService {

    private final JdbcTemplate jdbc;
    private final DocumentRepository documents;
    private final NeonObjectStorageService objectStorage;
    private final AuditService audit;
    private final ObjectMapper objectMapper;
    private final String workerId;

    public DocumentExtractionQueueService(
            JdbcTemplate jdbc,
            DocumentRepository documents,
            NeonObjectStorageService objectStorage,
            AuditService audit,
            ObjectMapper objectMapper,
            @Value("${RATVIC_DOCUMENT_EXTRACTION_WORKER_ID:}") String configuredWorkerId) {
        this.jdbc = jdbc;
        this.documents = documents;
        this.objectStorage = objectStorage;
        this.audit = audit;
        this.objectMapper = objectMapper;
        this.workerId = configuredWorkerId == null || configuredWorkerId.isBlank()
                ? "worker-" + UUID.randomUUID()
                : configuredWorkerId.trim();
    }

    @Transactional
    public Optional<ClaimedJob> claimNext() {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
        // Jobs that have exhausted their attempt budget must not remain queued forever.
        jdbc.update("""
                UPDATE document_extraction_jobs
                SET status = 'DEAD_LETTER', lease_owner = NULL, lease_expires_at = NULL,
                    last_error = 'Maximum attempts exhausted before a worker could reclaim the lease.',
                    updated_at = NOW()
                WHERE attempt_count >= max_attempts
                  AND ((status IN ('QUEUED', 'RETRY') AND available_at <= NOW())
                       OR (status = 'RUNNING' AND lease_expires_at < NOW()))
                """);
        String sql = """
                WITH candidate AS (
                    SELECT id
                    FROM document_extraction_jobs
                    WHERE (
                        (status IN ('QUEUED', 'RETRY') AND available_at <= NOW())
                        OR (status = 'RUNNING' AND lease_expires_at < NOW())
                    )
                    AND attempt_count < max_attempts
                    ORDER BY available_at, created_at
                    FOR UPDATE SKIP LOCKED
                    LIMIT 1
                )
                UPDATE document_extraction_jobs j
                SET status = 'RUNNING',
                    attempt_count = j.attempt_count + 1,
                    lease_owner = ?,
                    lease_expires_at = NOW() + INTERVAL '10 minutes',
                    updated_at = NOW()
                FROM candidate
                WHERE j.id = candidate.id
                RETURNING j.id, j.organization_id, j.document_id, j.storage_key,
                          j.attempt_count, j.max_attempts
                """;
        List<ClaimedJob> claimed = jdbc.query(sql, (rs, row) -> new ClaimedJob(
                rs.getObject("id", UUID.class),
                rs.getObject("organization_id", UUID.class),
                rs.getObject("document_id", UUID.class),
                rs.getString("storage_key"),
                workerId,
                rs.getInt("attempt_count"),
                rs.getInt("max_attempts")), workerId);
        return claimed.stream().findFirst();
    }

    @Transactional(readOnly = true)
    public SourceDocument loadSource(ClaimedJob job) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        DocumentEntity document = documents.findByIdAndOrganizationId(job.documentId(), job.organizationId())
                .orElseThrow(() -> new DocumentNotProcessableException("Source document no longer exists."));
        if (document.getDeletedAt() != null) {
            throw new DocumentNotProcessableException("Archived documents are not eligible for extraction.");
        }
        if (!job.storageKey().equals(document.getStorageKey())) {
            throw new DocumentNotProcessableException("The queued file version is stale.");
        }
        if (!"CLEAN".equalsIgnoreCase(document.getMalwareScanStatus())) {
            throw new DocumentNotProcessableException("A clean malware scan is required before extraction.");
        }

        byte[] bytes;
        if ("NEON_OBJECT_STORAGE".equals(document.getStorageProvider())) {
            bytes = objectStorage.get(document.getStorageKey());
        } else if ("LEGACY_DB".equals(document.getStorageProvider())) {
            bytes = document.getFileContent();
        } else {
            throw new DocumentNotProcessableException("The document storage provider is unsupported.");
        }
        if (bytes == null || bytes.length == 0) {
            throw new DocumentNotProcessableException("The original source file is unavailable.");
        }
        return new SourceDocument(bytes, document.getContentType());
    }

    @Transactional
    public void complete(ClaimedJob job, PdfTextExtractionService.ExtractionResult result) {
        complete(job, new RoutedExtraction(
                result.pageCount(),
                result.text(),
                result.truncated(),
                false,
                "PDFBOX_TEXT",
                List.of(Map.of("page", 1, "charCount", result.text().length())),
                Map.of("router", "PDFBOX_FAST_PATH")));
    }

    @Transactional
    public void complete(ClaimedJob job, RoutedExtraction result) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        // Fence off a worker whose lease expired or was reclaimed by another instance.
        List<UUID> validLease = jdbc.query("""
                SELECT id FROM document_extraction_jobs
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                FOR UPDATE
                """, (rs, row) -> rs.getObject(1, UUID.class), job.id(), workerId);
        if (validLease.isEmpty()) return;

        DocumentEntity document = documents.findByIdAndOrganizationId(job.documentId(), job.organizationId())
                .orElseThrow(() -> new DocumentNotProcessableException("Source document no longer exists."));
        if (document.getDeletedAt() != null
                || !job.storageKey().equals(document.getStorageKey())
                || !"CLEAN".equalsIgnoreCase(document.getMalwareScanStatus())) {
            block(job, "Source document changed or failed a required safety check before acknowledgement.");
            return;
        }

        String pageSpansJson = toJsonSafe(result.pageSpans(), "[]");
        String metadataJson = toJsonSafe(result.metadata(), "{}");

        jdbc.update("""
                INSERT INTO document_extraction_results
                    (id, organization_id, document_id, storage_key, page_count,
                     extracted_text, text_truncated, extraction_engine, ocr_used,
                     page_spans_json, extraction_metadata_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, NOW())
                ON CONFLICT (organization_id, document_id, storage_key)
                DO UPDATE SET page_count = EXCLUDED.page_count,
                              extracted_text = EXCLUDED.extracted_text,
                              text_truncated = EXCLUDED.text_truncated,
                              extraction_engine = EXCLUDED.extraction_engine,
                              ocr_used = EXCLUDED.ocr_used,
                              page_spans_json = EXCLUDED.page_spans_json,
                              extraction_metadata_json = EXCLUDED.extraction_metadata_json,
                              created_at = NOW()
                """,
                UUID.randomUUID(), job.organizationId(), job.documentId(), job.storageKey(),
                result.pageCount(), result.text(), result.truncated(), result.extractionEngine(),
                result.ocrUsed(), pageSpansJson, metadataJson);

        jdbc.update("""
                UPDATE documents SET extraction_status = 'TEXT_EXTRACTED_REVIEW'
                WHERE id = ? AND organization_id = ? AND storage_key = ?
                """, job.documentId(), job.organizationId(), job.storageKey());

        UUID extractionResultId = jdbc.queryForObject("""
                SELECT id FROM document_extraction_results
                WHERE organization_id = ? AND document_id = ? AND storage_key = ?
                """, UUID.class, job.organizationId(), job.documentId(), job.storageKey());
        jdbc.update("""
                INSERT INTO document_structured_extraction_jobs
                    (organization_id, document_id, storage_key, extraction_result_id, status)
                VALUES (?, ?, ?, ?, 'QUEUED')
                ON CONFLICT (organization_id, document_id, storage_key) DO NOTHING
                """, job.organizationId(), job.documentId(), job.storageKey(), extractionResultId);

        int updated = jdbc.update("""
                UPDATE document_extraction_jobs
                SET status = 'SUCCEEDED', lease_owner = NULL, lease_expires_at = NULL,
                    last_error = NULL, updated_at = NOW()
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                """, job.id(), workerId);
        if (updated == 1) {
            audit.record(job.organizationId(), null, "DOCUMENT_TEXT_EXTRACTION_SUCCEEDED",
                    "DOCUMENT", job.documentId().toString(), "SUCCESS", null,
                    Map.of("jobId", job.id().toString(), "pageCount", result.pageCount(),
                            "textTruncated", result.truncated(), "engine", result.extractionEngine(),
                            "ocrUsed", result.ocrUsed()));
        }
    }

    private String toJsonSafe(Object value, String fallback) {
        if (value == null) return fallback;
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            return fallback;
        }
    }

    @Transactional
    public void block(ClaimedJob job, String safeReason) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        int updated = jdbc.update("""
                UPDATE document_extraction_jobs
                SET status = 'BLOCKED', lease_owner = NULL, lease_expires_at = NULL,
                    last_error = ?, updated_at = NOW()
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                """, limit(safeReason), job.id(), workerId);
        if (updated == 1) {
            audit.record(job.organizationId(), null, "DOCUMENT_EXTRACTION_BLOCKED",
                    "DOCUMENT", job.documentId().toString(), "BLOCKED", null,
                    Map.of("jobId", job.id().toString(), "reason", limit(safeReason)));
        }
    }

    @Transactional
    public void retryOrDeadLetter(ClaimedJob job, String safeReason) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        boolean exhausted = job.attemptCount() >= job.maxAttempts();
        long delaySeconds = Math.min(900L, 15L * (1L << Math.min(job.attemptCount() - 1, 6)));
        int updated = jdbc.update("""
                UPDATE document_extraction_jobs
                SET status = ?, available_at = CASE WHEN ? THEN available_at
                                                    ELSE NOW() + (? * INTERVAL '1 second') END,
                    lease_owner = NULL, lease_expires_at = NULL,
                    last_error = ?, updated_at = NOW()
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                """, exhausted ? "DEAD_LETTER" : "RETRY", exhausted, delaySeconds,
                limit(safeReason), job.id(), workerId);
        if (updated == 1) {
            audit.record(job.organizationId(), null,
                    exhausted ? "DOCUMENT_EXTRACTION_DEAD_LETTER" : "DOCUMENT_EXTRACTION_RETRY",
                    "DOCUMENT", job.documentId().toString(), exhausted ? "FAILED" : "RETRY", null,
                    Map.of("jobId", job.id().toString(), "attempt", job.attemptCount(),
                            "maxAttempts", job.maxAttempts(), "reason", limit(safeReason)));
        }
    }

    private static String limit(String value) {
        if (value == null || value.isBlank()) return "Processing failed.";
        return value.length() <= 900 ? value : value.substring(0, 900);
    }

    public record ClaimedJob(UUID id, UUID organizationId, UUID documentId, String storageKey,
                             String leaseOwner, int attemptCount, int maxAttempts) {}
    public record SourceDocument(byte[] bytes, String contentType) {}

    public static class DocumentNotProcessableException extends RuntimeException {
        public DocumentNotProcessableException(String message) { super(message); }
    }
}
