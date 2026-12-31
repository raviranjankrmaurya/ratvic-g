// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.WelcomeEmailOutboxEntity;
import in.ratvic.repository.WelcomeEmailOutboxRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;

@Service
public class WelcomeEmailService {

    private static final Logger log = LoggerFactory.getLogger(WelcomeEmailService.class);
    private static final List<String> DUE_STATUSES = List.of("PENDING", "RETRY");

    private final WelcomeEmailOutboxRepository outboxRepository;
    private final EmailService emailService;
    private final AuditService auditService;

    @Autowired(required = false)
    private JdbcTemplate jdbcTemplate;

    public WelcomeEmailService(
            WelcomeEmailOutboxRepository outboxRepository,
            EmailService emailService,
            AuditService auditService) {
        this.outboxRepository = outboxRepository;
        this.emailService = emailService;
        this.auditService = auditService;
    }

    /**
     * Enqueue at most one welcome email per verified user inside the activating transaction,
     * and trigger post-commit dispatch so verification transactions never hold DB locks across network calls.
     */
    @Transactional
    public void enqueueOnVerificationCommit(
            UUID userId,
            String email,
            String fullName,
            String organizationName) {
        if (userId == null || !StringUtils.hasText(email)) {
            return;
        }
        String cleanEmail = email.trim();
        String cleanName = StringUtils.hasText(fullName) ? fullName.trim() : "there";
        String cleanOrg = StringUtils.hasText(organizationName) ? organizationName.trim() : null;

        boolean inserted = false;
        if (jdbcTemplate != null) {
            int rows = jdbcTemplate.update("""
                    INSERT INTO welcome_email_outbox
                        (id, user_id, recipient_email, full_name, organization_name, status, attempt_count, max_attempts, next_attempt_at, created_at, updated_at)
                    VALUES
                        (?, ?, ?, ?, ?, 'PENDING', 0, 5, NOW(), NOW(), NOW())
                    ON CONFLICT (user_id) DO NOTHING
                    """,
                    UUID.randomUUID(), userId, cleanEmail, cleanName, cleanOrg);
            inserted = rows > 0;
        } else if (!outboxRepository.existsByUserId(userId)) {
            WelcomeEmailOutboxEntity entry = new WelcomeEmailOutboxEntity();
            entry.setId(UUID.randomUUID());
            entry.setUserId(userId);
            entry.setRecipientEmail(cleanEmail);
            entry.setFullName(cleanName);
            entry.setOrganizationName(cleanOrg);
            entry.setStatus("PENDING");
            outboxRepository.save(entry);
            inserted = true;
        }

        if (!inserted) {
            return;
        }

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    dispatchByUserId(userId);
                }
            });
        } else {
            dispatchByUserId(userId);
        }
    }

    @Transactional
    public void dispatchByUserId(UUID userId) {
        outboxRepository.findByUserId(userId).ifPresent(entry -> {
            if ("PENDING".equals(entry.getStatus()) || "RETRY".equals(entry.getStatus())) {
                attemptDelivery(entry);
            }
        });
    }

    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void retryPendingWelcomeEmails() {
        List<WelcomeEmailOutboxEntity> due = outboxRepository
                .findTop20ByStatusInAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(
                        DUE_STATUSES, Instant.now());
        for (WelcomeEmailOutboxEntity entry : due) {
            attemptDelivery(entry);
        }
    }

    private void attemptDelivery(WelcomeEmailOutboxEntity entry) {
        Instant now = Instant.now();
        int nextAttempt = entry.getAttemptCount() + 1;
        entry.setAttemptCount(nextAttempt);

        EmailService.SendEmailResult result = emailService.sendWelcomeEmailDetailed(
                entry.getRecipientEmail(),
                entry.getFullName(),
                entry.getOrganizationName());

        if (result.accepted()) {
            entry.setStatus("SENT");
            entry.setSentAt(now);
            entry.setProviderMessageId(result.providerMessageId());
            entry.setLastError(null);
            outboxRepository.save(entry);
            auditService.record(
                    entry.getUserId(),
                    "WELCOME_EMAIL_SENT",
                    "WELCOME_EMAIL",
                    entry.getId().toString(),
                    "SUCCESS",
                    null,
                    Map.of("attempt", nextAttempt));
            return;
        }

        String safeError = truncateError(result.errorDetail());
        entry.setLastError(safeError);
        if (nextAttempt >= entry.getMaxAttempts()) {
            entry.setStatus("DEAD_LETTER");
            auditService.record(
                    entry.getUserId(),
                    "WELCOME_EMAIL_DEAD_LETTER",
                    "WELCOME_EMAIL",
                    entry.getId().toString(),
                    "FAILED",
                    null,
                    Map.of("attempts", nextAttempt, "error", safeError));
        } else {
            entry.setStatus("RETRY");
            long backoffMinutes = 1L << Math.min(5, nextAttempt - 1);
            entry.setNextAttemptAt(now.plusSeconds(backoffMinutes * 60L));
            log.warn("Welcome email delivery deferred for outbox id={} (attempt {}): {}",
                    entry.getId(), nextAttempt, safeError);
        }
        outboxRepository.save(entry);
    }

    private static String truncateError(String err) {
        if (!StringUtils.hasText(err)) return "Unknown delivery failure";
        return err.length() > 300 ? err.substring(0, 300) : err;
    }
}
