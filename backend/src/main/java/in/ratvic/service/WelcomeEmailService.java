// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.WelcomeEmailOutboxEntity;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;

@Service
public class WelcomeEmailService {

    static final Duration SENDING_LEASE_TIMEOUT = Duration.ofMinutes(2);
    private static final int BATCH_SIZE = 20;

    private final WelcomeEmailOutboxStore outboxStore;
    private final EmailService emailService;
    private final String instanceId = "worker-" + UUID.randomUUID().toString().substring(0, 8);

    public WelcomeEmailService(
            WelcomeEmailOutboxStore outboxStore,
            EmailService emailService) {
        this.outboxStore = outboxStore;
        this.emailService = emailService;
    }

    /**
     * Enqueue at most one welcome email per verified user inside the activating transaction,
     * and trigger post-commit dispatch via separate REQUIRES_NEW claim/send/complete transactions
     * so DB locks are never held across external Resend HTTP calls.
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

        boolean inserted = outboxStore.enqueueIfAbsent(userId, cleanEmail, cleanName, cleanOrg);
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

    /**
     * Executes claim -> external HTTP send (non-transactional) -> completion across short isolated transactions.
     */
    public void dispatchByUserId(UUID userId) {
        Instant now = Instant.now();
        String workerId = instanceId + "-" + Thread.currentThread().getId();
        outboxStore.claimForUser(userId, workerId, now, now.minus(SENDING_LEASE_TIMEOUT))
                .ifPresent(entry -> deliverClaimed(entry, workerId));
    }

    @Scheduled(fixedDelay = 60000)
    public void retryPendingWelcomeEmails() {
        Instant now = Instant.now();
        String workerId = instanceId + "-" + Thread.currentThread().getId();
        List<WelcomeEmailOutboxEntity> claimed = outboxStore.claimDueBatch(
                workerId, BATCH_SIZE, now, now.minus(SENDING_LEASE_TIMEOUT));
        for (WelcomeEmailOutboxEntity entry : claimed) {
            deliverClaimed(entry, workerId);
        }
    }

    private void deliverClaimed(WelcomeEmailOutboxEntity entry, String workerId) {
        EmailService.SendEmailResult result;
        try {
            result = emailService.sendWelcomeEmailDetailed(
                    entry.getRecipientEmail(),
                    entry.getFullName(),
                    entry.getOrganizationName());
        } catch (Exception ex) {
            String safeErr = ex.getClass().getSimpleName() + ": " + (ex.getMessage() != null ? ex.getMessage() : "Unexpected send error");
            outboxStore.completeFailure(entry.getId(), workerId, safeErr, Instant.now());
            return;
        }

        if (result.accepted()) {
            outboxStore.completeSent(entry.getId(), workerId, result.providerMessageId(), Instant.now());
        } else {
            outboxStore.completeFailure(entry.getId(), workerId, result.errorDetail(), Instant.now());
        }
    }
}
