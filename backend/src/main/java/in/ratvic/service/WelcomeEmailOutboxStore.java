// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.WelcomeEmailOutboxEntity;
import in.ratvic.repository.WelcomeEmailOutboxRepository;
import jakarta.persistence.EntityManager;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;

/**
 * Transactional persistence coordinator for welcome_email_outbox.
 * Uses PostgreSQL FOR UPDATE SKIP LOCKED leases so multiple application instances never claim
 * the same row concurrently and external Resend HTTP calls never execute inside a DB transaction.
 */
@Service
public class WelcomeEmailOutboxStore {

    private static final Logger log = LoggerFactory.getLogger(WelcomeEmailOutboxStore.class);
    private static final List<String> DUE_STATUSES = List.of("PENDING", "RETRY");

    private final WelcomeEmailOutboxRepository outboxRepository;
    private final AuditService auditService;

    @Autowired(required = false)
    private JdbcTemplate jdbcTemplate;

    @Autowired(required = false)
    private EntityManager entityManager;

    public WelcomeEmailOutboxStore(
            WelcomeEmailOutboxRepository outboxRepository,
            AuditService auditService) {
        this.outboxRepository = outboxRepository;
        this.auditService = auditService;
    }

    @Transactional
    public boolean enqueueIfAbsent(
            UUID userId,
            String cleanEmail,
            String cleanName,
            String cleanOrg) {
        if (jdbcTemplate != null) {
            if (entityManager != null && TransactionSynchronizationManager.isActualTransactionActive()) {
                // Flush pending JPA user inserts before native JDBC FK insert on welcome_email_outbox.
                entityManager.flush();
            }
            int rows = jdbcTemplate.update("""
                    INSERT INTO welcome_email_outbox
                        (id, user_id, recipient_email, full_name, organization_name, status, attempt_count, max_attempts, next_attempt_at, created_at, updated_at)
                    VALUES
                        (?, ?, ?, ?, ?, 'PENDING', 0, 5, NOW(), NOW(), NOW())
                    ON CONFLICT (user_id) DO NOTHING
                    """,
                    UUID.randomUUID(), userId, cleanEmail, cleanName, cleanOrg);
            return rows > 0;
        }
        if (outboxRepository.existsByUserId(userId)) {
            return false;
        }
        WelcomeEmailOutboxEntity entry = new WelcomeEmailOutboxEntity();
        entry.setId(UUID.randomUUID());
        entry.setUserId(userId);
        entry.setRecipientEmail(cleanEmail);
        entry.setFullName(cleanName);
        entry.setOrganizationName(cleanOrg);
        entry.setStatus("PENDING");
        outboxRepository.save(entry);
        return true;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Optional<WelcomeEmailOutboxEntity> claimForUser(
            UUID userId,
            String workerId,
            Instant now,
            Instant staleSendingBefore) {
        if (jdbcTemplate != null) {
            Timestamp nowTs = Timestamp.from(now);
            Timestamp staleTs = Timestamp.from(staleSendingBefore);
            List<UUID> claimedIds = jdbcTemplate.query(
                    """
                    WITH picked AS (
                        SELECT id
                        FROM welcome_email_outbox
                        WHERE user_id = ?
                          AND (
                              (status IN ('PENDING', 'RETRY') AND next_attempt_at <= ?)
                              OR (status = 'SENDING' AND locked_at IS NOT NULL AND locked_at <= ?)
                          )
                        FOR UPDATE SKIP LOCKED
                        LIMIT 1
                    )
                    UPDATE welcome_email_outbox w
                    SET status = 'SENDING',
                        locked_at = ?,
                        locked_by = ?,
                        updated_at = ?
                    FROM picked
                    WHERE w.id = picked.id
                    RETURNING w.id
                    """,
                    (rs, rowNum) -> rs.getObject(1, UUID.class),
                    userId, nowTs, staleTs, nowTs, workerId, nowTs);
            if (claimedIds.isEmpty()) {
                return Optional.empty();
            }
            return outboxRepository.findById(claimedIds.get(0));
        }

        Optional<WelcomeEmailOutboxEntity> existing = outboxRepository.findByUserId(userId);
        if (existing.isEmpty()) {
            return Optional.empty();
        }
        WelcomeEmailOutboxEntity entry = existing.get();
        if (!isClaimable(entry, now, staleSendingBefore)) {
            return Optional.empty();
        }
        entry.setStatus("SENDING");
        entry.setLockedAt(now);
        entry.setLockedBy(workerId);
        return Optional.of(outboxRepository.save(entry));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public List<WelcomeEmailOutboxEntity> claimDueBatch(
            String workerId,
            int limit,
            Instant now,
            Instant staleSendingBefore) {
        int boundedLimit = Math.max(1, Math.min(100, limit));
        if (jdbcTemplate != null) {
            Timestamp nowTs = Timestamp.from(now);
            Timestamp staleTs = Timestamp.from(staleSendingBefore);
            List<UUID> claimedIds = jdbcTemplate.query(
                    """
                    WITH picked AS (
                        SELECT id
                        FROM welcome_email_outbox
                        WHERE (status IN ('PENDING', 'RETRY') AND next_attempt_at <= ?)
                           OR (status = 'SENDING' AND locked_at IS NOT NULL AND locked_at <= ?)
                        ORDER BY next_attempt_at ASC
                        FOR UPDATE SKIP LOCKED
                        LIMIT ?
                    )
                    UPDATE welcome_email_outbox w
                    SET status = 'SENDING',
                        locked_at = ?,
                        locked_by = ?,
                        updated_at = ?
                    FROM picked
                    WHERE w.id = picked.id
                    RETURNING w.id
                    """,
                    (rs, rowNum) -> rs.getObject(1, UUID.class),
                    nowTs, staleTs, boundedLimit, nowTs, workerId, nowTs);
            if (claimedIds.isEmpty()) {
                return List.of();
            }
            return outboxRepository.findAllById(claimedIds);
        }

        List<WelcomeEmailOutboxEntity> due = outboxRepository
                .findTop20ByStatusInAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(DUE_STATUSES, now);
        for (WelcomeEmailOutboxEntity entry : due) {
            entry.setStatus("SENDING");
            entry.setLockedAt(now);
            entry.setLockedBy(workerId);
        }
        return due.isEmpty() ? List.of() : outboxRepository.saveAll(due);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void completeSent(
            UUID outboxId,
            String workerId,
            String providerMessageId,
            Instant now) {
        WelcomeEmailOutboxEntity entry = outboxRepository.findById(outboxId).orElse(null);
        if (entry == null || !"SENDING".equals(entry.getStatus()) || !workerId.equals(entry.getLockedBy())) {
            log.warn("Skipping SENT completion for outbox id={} because lease is no longer held by worker={}",
                    outboxId, workerId);
            return;
        }
        int nextAttempt = entry.getAttemptCount() + 1;
        entry.setAttemptCount(nextAttempt);
        entry.setStatus("SENT");
        entry.setSentAt(now);
        entry.setProviderMessageId(providerMessageId);
        entry.setLastError(null);
        entry.setLockedAt(null);
        entry.setLockedBy(null);
        outboxRepository.save(entry);
        auditService.record(
                entry.getUserId(),
                "WELCOME_EMAIL_SENT",
                "WELCOME_EMAIL",
                entry.getId().toString(),
                "SUCCESS",
                null,
                Map.of("attempt", nextAttempt));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void completeFailure(
            UUID outboxId,
            String workerId,
            String safeError,
            Instant now) {
        WelcomeEmailOutboxEntity entry = outboxRepository.findById(outboxId).orElse(null);
        if (entry == null || !"SENDING".equals(entry.getStatus()) || !workerId.equals(entry.getLockedBy())) {
            log.warn("Skipping failure completion for outbox id={} because lease is no longer held by worker={}",
                    outboxId, workerId);
            return;
        }
        int nextAttempt = entry.getAttemptCount() + 1;
        entry.setAttemptCount(nextAttempt);
        entry.setLastError(truncateError(safeError));
        entry.setLockedAt(null);
        entry.setLockedBy(null);

        if (nextAttempt >= entry.getMaxAttempts()) {
            entry.setStatus("DEAD_LETTER");
            outboxRepository.save(entry);
            auditService.record(
                    entry.getUserId(),
                    "WELCOME_EMAIL_DEAD_LETTER",
                    "WELCOME_EMAIL",
                    entry.getId().toString(),
                    "FAILED",
                    null,
                    Map.of("attempts", nextAttempt, "error", entry.getLastError()));
            return;
        }

        entry.setStatus("RETRY");
        long backoffMinutes = 1L << Math.min(5, nextAttempt - 1);
        entry.setNextAttemptAt(now.plusSeconds(backoffMinutes * 60L));
        outboxRepository.save(entry);
        log.warn("Welcome email delivery deferred for outbox id={} (attempt {}): {}",
                entry.getId(), nextAttempt, entry.getLastError());
    }

    private static boolean isClaimable(WelcomeEmailOutboxEntity entry, Instant now, Instant staleSendingBefore) {
        String st = entry.getStatus();
        if ("PENDING".equals(st) || "RETRY".equals(st)) {
            return entry.getNextAttemptAt() == null || !entry.getNextAttemptAt().isAfter(now);
        }
        if ("SENDING".equals(st)) {
            return entry.getLockedAt() != null && !entry.getLockedAt().isAfter(staleSendingBefore);
        }
        return false;
    }

    private static String truncateError(String err) {
        if (!StringUtils.hasText(err)) return "Unknown delivery failure";
        return err.length() > 300 ? err.substring(0, 300) : err;
    }
}
