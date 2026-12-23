// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StructuredExtractionQueueService {
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final String workerId;

    public StructuredExtractionQueueService(JdbcTemplate jdbc, AuditService audit,
            @Value("${RATVIC_STRUCTURED_EXTRACTION_WORKER_ID:}") String configuredWorkerId) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.workerId = configuredWorkerId == null || configuredWorkerId.isBlank()
                ? "structured-worker-" + UUID.randomUUID() : configuredWorkerId.trim();
    }

    @Transactional
    public Optional<ClaimedJob> claimNext() {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
        jdbc.update("""
                UPDATE document_structured_extraction_jobs
                SET status = 'DEAD_LETTER', lease_owner = NULL, lease_expires_at = NULL,
                    last_error = 'Maximum attempts exhausted before lease recovery.', updated_at = NOW()
                WHERE attempt_count >= max_attempts
                  AND ((status IN ('QUEUED', 'RETRY') AND available_at <= NOW())
                       OR (status = 'RUNNING' AND lease_expires_at < NOW()))
                """);
        String sql = """
                WITH candidate AS (
                    SELECT id FROM document_structured_extraction_jobs
                    WHERE ((status IN ('QUEUED', 'RETRY') AND available_at <= NOW())
                           OR (status = 'RUNNING' AND lease_expires_at < NOW()))
                      AND attempt_count < max_attempts
                    ORDER BY available_at, created_at
                    FOR UPDATE SKIP LOCKED LIMIT 1
                )
                UPDATE document_structured_extraction_jobs j
                SET status = 'RUNNING', attempt_count = j.attempt_count + 1,
                    lease_owner = ?, lease_expires_at = NOW() + INTERVAL '10 minutes',
                    updated_at = NOW()
                FROM candidate
                WHERE j.id = candidate.id
                RETURNING j.id, j.organization_id, j.document_id, j.storage_key,
                          j.extraction_result_id, j.attempt_count, j.max_attempts
                """;
        List<ClaimedJob> rows = jdbc.query(sql, (rs, row) -> new ClaimedJob(
                rs.getObject("id", UUID.class), rs.getObject("organization_id", UUID.class),
                rs.getObject("document_id", UUID.class), rs.getString("storage_key"),
                rs.getObject("extraction_result_id", UUID.class), workerId,
                rs.getInt("attempt_count"), rs.getInt("max_attempts")), workerId);
        return rows.stream().findFirst();
    }

    @Transactional(readOnly = true)
    public String loadText(ClaimedJob job) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        List<String> rows = jdbc.query("""
                SELECT r.extracted_text
                FROM document_extraction_results r
                JOIN documents d ON d.id = r.document_id AND d.organization_id = r.organization_id
                WHERE r.id = ? AND r.organization_id = ? AND r.document_id = ?
                  AND r.storage_key = ? AND d.storage_key = ? AND d.deleted_at IS NULL
                  AND d.malware_scan_status = 'CLEAN'
                """, (rs, row) -> rs.getString(1), job.extractionResultId(),
                job.organizationId(), job.documentId(), job.storageKey(), job.storageKey());
        if (rows.isEmpty() || rows.get(0) == null || rows.get(0).isBlank()) {
            throw new DocumentSourceChangedException("The source document or extracted text is no longer eligible.");
        }
        return rows.get(0);
    }

    @Transactional
    public void complete(ClaimedJob job, String candidateJson, String provider, String model) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        if (!hasValidLease(job)) return;
        jdbc.update("""
                INSERT INTO document_structured_extraction_results
                    (organization_id, document_id, storage_key, extraction_result_id,
                     candidate_json, provider, model_id)
                VALUES (?, ?, ?, ?, ?::jsonb, ?, ?)
                ON CONFLICT (organization_id, document_id, storage_key)
                DO UPDATE SET extraction_result_id = EXCLUDED.extraction_result_id,
                              candidate_json = EXCLUDED.candidate_json,
                              provider = EXCLUDED.provider, model_id = EXCLUDED.model_id,
                              created_at = NOW()
                """, job.organizationId(), job.documentId(), job.storageKey(),
                job.extractionResultId(), candidateJson, provider, model);
        int updated = jdbc.update("""
                UPDATE document_structured_extraction_jobs
                SET status = 'SUCCEEDED', lease_owner = NULL, lease_expires_at = NULL,
                    last_error = NULL, updated_at = NOW()
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                """, job.id(), workerId);
        if (updated == 1) {
            audit.record(job.organizationId(), null, "DOCUMENT_STRUCTURED_CANDIDATES_CREATED",
                    "DOCUMENT", job.documentId().toString(), "AWAITING_HUMAN_REVIEW", null,
                    Map.of("jobId", job.id().toString(), "provider", provider, "model", model,
                            "humanApprovalRequired", true));
        }
    }

    @Transactional
    public void block(ClaimedJob job, String reason) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        int updated = jdbc.update("""
                UPDATE document_structured_extraction_jobs
                SET status = 'BLOCKED', lease_owner = NULL, lease_expires_at = NULL,
                    last_error = ?, updated_at = NOW()
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                """, limit(reason), job.id(), workerId);
        if (updated == 1) {
            audit.record(job.organizationId(), null, "DOCUMENT_STRUCTURED_EXTRACTION_BLOCKED",
                    "DOCUMENT", job.documentId().toString(), "BLOCKED", null,
                    Map.of("jobId", job.id().toString(), "reason", limit(reason)));
        }
    }

    @Transactional
    public void retryOrDeadLetter(ClaimedJob job, String reason) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                job.organizationId().toString());
        boolean exhausted = job.attemptCount() >= job.maxAttempts();
        long delay = Math.min(900L, 20L * (1L << Math.min(job.attemptCount() - 1, 5)));
        int updated = jdbc.update("""
                UPDATE document_structured_extraction_jobs
                SET status = ?, available_at = CASE WHEN ? THEN available_at
                    ELSE NOW() + (? * INTERVAL '1 second') END,
                    lease_owner = NULL, lease_expires_at = NULL, last_error = ?, updated_at = NOW()
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                """, exhausted ? "DEAD_LETTER" : "RETRY", exhausted, delay,
                limit(reason), job.id(), workerId);
        if (updated == 1) {
            audit.record(job.organizationId(), null,
                    exhausted ? "DOCUMENT_STRUCTURED_EXTRACTION_DEAD_LETTER" : "DOCUMENT_STRUCTURED_EXTRACTION_RETRY",
                    "DOCUMENT", job.documentId().toString(), exhausted ? "FAILED" : "RETRY", null,
                    Map.of("jobId", job.id().toString(), "attempt", job.attemptCount(),
                            "maxAttempts", job.maxAttempts()));
        }
    }

    private boolean hasValidLease(ClaimedJob job) {
        return !jdbc.query("""
                SELECT id FROM document_structured_extraction_jobs
                WHERE id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_expires_at > NOW()
                FOR UPDATE
                """, (rs, row) -> rs.getObject(1, UUID.class), job.id(), workerId).isEmpty();
    }

    private static String limit(String value) {
        if (value == null || value.isBlank()) return "Structured extraction failed.";
        return value.length() <= 900 ? value : value.substring(0, 900);
    }

    public record ClaimedJob(UUID id, UUID organizationId, UUID documentId, String storageKey,
            UUID extractionResultId, String leaseOwner, int attemptCount, int maxAttempts) {}

    public static class DocumentSourceChangedException extends RuntimeException {
        public DocumentSourceChangedException(String message) { super(message); }
    }
}
