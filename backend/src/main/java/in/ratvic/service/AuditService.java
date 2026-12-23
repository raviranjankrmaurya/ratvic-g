// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.AuditLogEntity;
import in.ratvic.domain.SecurityAlertEntity;
import in.ratvic.repository.AuditLogRepository;
import in.ratvic.repository.SecurityAlertRepository;
import in.ratvic.repository.UserRepository;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private static final Set<String> SECRET_KEY_MARKERS = Set.of(
            "password", "secret", "token", "apikey", "api_key", "privatekey", "private_key",
            "authorization", "cookie", "credential", "otp", "passphrase");
    private static final List<String> ACTIVE_ALERT_STATUSES = List.of("OPEN", "ACKNOWLEDGED", "INVESTIGATING");

    private final AuditLogRepository auditLogRepository;
    private final SecurityAlertRepository securityAlertRepository;
    private final UserRepository userRepository;

    public AuditService(
            AuditLogRepository auditLogRepository,
            SecurityAlertRepository securityAlertRepository,
            UserRepository userRepository) {
        this.auditLogRepository = auditLogRepository;
        this.securityAlertRepository = securityAlertRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void record(
            UUID actorUserId,
            String eventType,
            String resourceType,
            String resourceId,
            String outcome,
            String ipAddress,
            Map<String, Object> metadata) {
        record(null, actorUserId, eventType, resourceType, resourceId, outcome, ipAddress, metadata);
    }

    @Transactional
    public void record(
            UUID organizationId,
            UUID actorUserId,
            String eventType,
            String resourceType,
            String resourceId,
            String outcome,
            String ipAddress,
            Map<String, Object> metadata) {
        AuditLogEntity entry = new AuditLogEntity();
        entry.setOrganizationId(organizationId);
        entry.setActorUserId(actorUserId);
        entry.setEventType(eventType);
        entry.setResourceType(resourceType);
        entry.setResourceId(resourceId);
        entry.setOutcome(outcome);
        entry.setIpAddress(ipAddress);

        String actorEmail = null;
        if (actorUserId != null) {
            actorEmail = userRepository.findById(actorUserId).map(u -> u.getEmail()).orElse(null);
        } else if (metadata != null && metadata.get("email") != null) {
            actorEmail = String.valueOf(metadata.get("email"));
        }
        entry.setActorEmail(actorEmail);

        String severity = classifySeverity(eventType, outcome);
        entry.setSeverity(severity);
        String mdcCorr = MDC.get("correlationId");
        entry.setCorrelationId((mdcCorr != null && !mdcCorr.isBlank()) ? mdcCorr : UUID.randomUUID().toString().substring(0, 12));

        Map<String, Object> sanitized = redactMetadata(metadata);
        entry.setMetadataJson(sanitized);
        AuditLogEntity saved = auditLogRepository.save(entry);

        if ("HIGH".equals(severity) || "CRITICAL".equals(severity)) {
            Instant now = Instant.now();
            String dedupKey = buildDedupKey(eventType, resourceType, resourceId, actorEmail);
            Optional<SecurityAlertEntity> existingActive = dedupKey == null
                    ? Optional.empty()
                    : securityAlertRepository.findFirstByAlertTypeAndDedupKeyAndStatusInOrderByCreatedAtDesc(
                            eventType, dedupKey, ACTIVE_ALERT_STATUSES);

            if (existingActive.isPresent()) {
                SecurityAlertEntity existing = existingActive.get();
                int nextCount = existing.getOccurrenceCount() + 1;
                existing.setOccurrenceCount(nextCount);
                existing.setLastSeenAt(now);
                existing.setUpdatedAt(now);
                existing.setAuditLogId(saved.getId());
                existing.setSummary(buildAlertSummary(eventType, outcome, resourceType, resourceId)
                        + " (" + nextCount + " occurrences)");
                Map<String, Object> mergedDetails = new LinkedHashMap<>(sanitized);
                mergedDetails.put("occurrenceCount", nextCount);
                mergedDetails.put("lastCorrelationId", entry.getCorrelationId());
                existing.setDetailsJson(mergedDetails);
                securityAlertRepository.save(existing);
            } else {
                SecurityAlertEntity alert = new SecurityAlertEntity();
                alert.setAuditLogId(saved.getId());
                alert.setAlertType(eventType);
                alert.setSeverity(severity);
                alert.setStatus("OPEN");
                alert.setOrganizationId(organizationId);
                alert.setActorEmail(actorEmail);
                alert.setDedupKey(dedupKey);
                alert.setOccurrenceCount(1);
                alert.setFirstSeenAt(now);
                alert.setLastSeenAt(now);
                alert.setSummary(buildAlertSummary(eventType, outcome, resourceType, resourceId));
                alert.setDetailsJson(sanitized);
                securityAlertRepository.save(alert);
            }
        }
    }

    private String buildDedupKey(String eventType, String resourceType, String resourceId, String actorEmail) {
        String ev = eventType == null ? "" : eventType.toUpperCase(Locale.ROOT);
        if (resourceId != null && !resourceId.isBlank()) {
            return ev + ":" + (resourceType != null ? resourceType : "RESOURCE") + ":" + resourceId;
        }
        if (actorEmail != null && !actorEmail.isBlank()) {
            return ev + ":ACTOR:" + actorEmail.toLowerCase(Locale.ROOT);
        }
        return null;
    }

    public static String classifySeverity(String eventType, String outcome) {
        String ev = eventType == null ? "" : eventType.toUpperCase(Locale.ROOT);
        String out = outcome == null ? "" : outcome.toUpperCase(Locale.ROOT);

        if (ev.contains("EMERGENCY_DISABLE")
                || ev.contains("TOKEN_REUSE")
                || ev.contains("PRIVILEGE_ESCALATION")
                || ev.contains("SELF_ESCALATION")) {
            return "CRITICAL";
        }
        if (ev.contains("LOGIN_FAILED")
                || ev.contains("OTP_FAILED")
                || ev.contains("ROLE_CHANGED")
                || ev.contains("SUSPEND")
                || ev.contains("SYSTEM_CONFIG")
                || "DENY".equals(out)
                || "FAILURE".equals(out)
                || "FAILED".equals(out)
                || "BLOCKED".equals(out)) {
            return "HIGH";
        }
        if (ev.contains("REVOKED")
                || ev.contains("DISABLED")
                || ev.contains("PAUSED")
                || ev.contains("RESET")
                || ev.contains("ARCHIVED")) {
            return "MEDIUM";
        }
        return "INFO";
    }

    public static Map<String, Object> redactMetadata(Map<String, Object> input) {
        if (input == null || input.isEmpty()) {
            return Map.of();
        }
        Map<String, Object> out = new LinkedHashMap<>();
        for (Map.Entry<String, Object> e : input.entrySet()) {
            String keyLower = e.getKey() == null ? "" : e.getKey().toLowerCase(Locale.ROOT);
            boolean sensitive = SECRET_KEY_MARKERS.stream().anyMatch(keyLower::contains);
            if (sensitive) {
                out.put(e.getKey(), "[REDACTED]");
            } else if (e.getValue() instanceof Map<?, ?> nested) {
                Map<String, Object> cast = new LinkedHashMap<>();
                nested.forEach((k, v) -> cast.put(String.valueOf(k), v));
                out.put(e.getKey(), redactMetadata(cast));
            } else {
                out.put(e.getKey(), e.getValue());
            }
        }
        return out;
    }

    private String buildAlertSummary(String eventType, String outcome, String resourceType, String resourceId) {
        String target = (resourceType != null ? resourceType : "RESOURCE")
                + (resourceId != null ? ":" + resourceId : "");
        return eventType + " (" + outcome + ") on " + target;
    }
}
