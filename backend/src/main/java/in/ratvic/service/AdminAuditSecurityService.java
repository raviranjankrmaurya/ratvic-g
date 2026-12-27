// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.AuditLogEntity;
import in.ratvic.domain.SecurityAlertEntity;
import in.ratvic.repository.AuditLogRepository;
import in.ratvic.repository.OrganizationRepository;
import in.ratvic.repository.SecurityAlertRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.RlsContextHelper;
import in.ratvic.web.exception.ApiException;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AdminAuditSecurityService {

    private final AuditLogRepository auditRepo;
    private final SecurityAlertRepository alertRepo;
    private final OrganizationRepository orgRepo;
    private final UserRepository userRepo;
    private final AuditService auditService;
    private RlsContextHelper rlsContext;

    public AdminAuditSecurityService(
            AuditLogRepository auditRepo,
            SecurityAlertRepository alertRepo,
            OrganizationRepository orgRepo,
            UserRepository userRepo,
            AuditService auditService) {
        this.auditRepo = auditRepo;
        this.alertRepo = alertRepo;
        this.orgRepo = orgRepo;
        this.userRepo = userRepo;
        this.auditService = auditService;
    }

    @Autowired(required = false)
    public void setRlsContext(RlsContextHelper rlsContext) {
        this.rlsContext = rlsContext;
    }

    private void enableAdminBypass() {
        if (rlsContext != null) {
            rlsContext.enableAdminBypass();
        }
    }

    @Transactional(readOnly = true)
    public List<AuditLogEntity> getLegacyTop100() {
        enableAdminBypass();
        return auditRepo.findTop100ByOrderByCreatedAtDesc().stream()
                .map(this::withRedactedMetadata)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> queryLedger(
            String q,
            String eventType,
            String outcome,
            String severity,
            UUID organizationId,
            String actorEmail,
            Instant fromDate,
            Instant toDate,
            int page,
            int size) {
        enableAdminBypass();
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));

        Map<UUID, String> orgNames = new HashMap<>();
        orgRepo.findAll().forEach(o -> orgNames.put(o.getId(), o.getName()));

        Map<UUID, String> userEmails = new HashMap<>();
        userRepo.findAll().forEach(u -> userEmails.put(u.getId(), u.getEmail()));

        List<AuditLogEntity> raw = auditRepo.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        List<Map<String, Object>> filtered = new ArrayList<>();

        String qLower = StringUtils.hasText(q) ? q.trim().toLowerCase(Locale.ROOT) : null;
        String evFilter = StringUtils.hasText(eventType) ? eventType.trim().toUpperCase(Locale.ROOT) : null;
        String outFilter = StringUtils.hasText(outcome) ? outcome.trim().toUpperCase(Locale.ROOT) : null;
        String sevFilter = StringUtils.hasText(severity) ? severity.trim().toUpperCase(Locale.ROOT) : null;
        String actorFilter = StringUtils.hasText(actorEmail) ? actorEmail.trim().toLowerCase(Locale.ROOT) : null;

        for (AuditLogEntity row : raw) {
            if (organizationId != null && !organizationId.equals(row.getOrganizationId())) continue;
            if (evFilter != null && (row.getEventType() == null || !row.getEventType().toUpperCase(Locale.ROOT).contains(evFilter))) continue;
            if (outFilter != null && (row.getOutcome() == null || !row.getOutcome().toUpperCase(Locale.ROOT).equals(outFilter))) continue;
            String effectiveSeverity = StringUtils.hasText(row.getSeverity())
                    ? row.getSeverity()
                    : AuditService.classifySeverity(row.getEventType(), row.getOutcome());
            if (sevFilter != null && !effectiveSeverity.equalsIgnoreCase(sevFilter)) continue;

            String resolvedActor = StringUtils.hasText(row.getActorEmail())
                    ? row.getActorEmail()
                    : (row.getActorUserId() != null ? userEmails.getOrDefault(row.getActorUserId(), null) : null);
            if (actorFilter != null && (resolvedActor == null || !resolvedActor.toLowerCase(Locale.ROOT).contains(actorFilter))) continue;
            if (fromDate != null && row.getCreatedAt().isBefore(fromDate)) continue;
            if (toDate != null && row.getCreatedAt().isAfter(toDate)) continue;

            String orgName = row.getOrganizationId() != null ? orgNames.getOrDefault(row.getOrganizationId(), null) : null;
            if (qLower != null) {
                String haystack = String.join(" ",
                        safe(row.getEventType()),
                        safe(row.getResourceType()),
                        safe(row.getResourceId()),
                        safe(row.getOutcome()),
                        safe(row.getIpAddress()),
                        safe(resolvedActor),
                        safe(orgName)).toLowerCase(Locale.ROOT);
                if (!haystack.contains(qLower)) continue;
            }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", row.getId());
            item.put("organizationId", row.getOrganizationId());
            item.put("organizationName", orgName);
            item.put("actorUserId", row.getActorUserId());
            item.put("actorEmail", resolvedActor);
            item.put("eventType", row.getEventType());
            item.put("resourceType", row.getResourceType());
            item.put("resourceId", row.getResourceId());
            item.put("outcome", row.getOutcome());
            item.put("severity", effectiveSeverity);
            item.put("ipAddress", row.getIpAddress());
            item.put("correlationId", row.getCorrelationId());
            item.put("metadataJson", AuditService.redactMetadata(row.getMetadataJson()));
            item.put("createdAt", row.getCreatedAt());
            filtered.add(item);
        }

        int total = filtered.size();
        int fromIdx = Math.min(safePage * safeSize, total);
        int toIdx = Math.min(fromIdx + safeSize, total);
        List<Map<String, Object>> pageItems = filtered.subList(fromIdx, toIdx);

        List<SecurityAlertEntity> alerts = alertRepo.findAllByOrderByCreatedAtDesc();
        long openAlerts = alerts.stream().filter(a -> "OPEN".equals(a.getStatus())).count();
        long criticalCount = filtered.stream().filter(i -> "CRITICAL".equals(i.get("severity"))).count();
        long highCount = filtered.stream().filter(i -> "HIGH".equals(i.get("severity"))).count();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", pageItems);
        response.put("totalCount", total);
        response.put("page", safePage);
        response.put("size", safeSize);
        response.put("openAlertsCount", openAlerts);
        response.put("criticalEventsCount", criticalCount);
        response.put("highSeverityEventsCount", highCount);
        response.put("ledgerGuaranteeNote", "PostgreSQL append-only operational audit ledger (non-destructive; no cryptographic notarization claimed).");
        response.put("alerts", alerts);
        return response;
    }

    @Transactional
    public SecurityAlertEntity updateAlertStatus(
            UUID actorUserId, String actorEmail, UUID alertId, String nextStatus, String resolutionNote, String ip) {
        enableAdminBypass();
        SecurityAlertEntity alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ALERT_NOT_FOUND", "Security alert not found."));
        String normalized = nextStatus == null ? "" : nextStatus.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("OPEN", "ACKNOWLEDGED", "INVESTIGATING", "RESOLVED").contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ALERT_STATUS",
                    "Alert status must be OPEN, ACKNOWLEDGED, INVESTIGATING, or RESOLVED.");
        }

        Instant now = Instant.now();
        alert.setStatus(normalized);
        alert.setUpdatedAt(now);
        if ("ACKNOWLEDGED".equals(normalized) || "INVESTIGATING".equals(normalized)) {
            alert.setAcknowledgedByEmail(actorEmail);
            alert.setAcknowledgedAt(now);
        } else if ("RESOLVED".equals(normalized)) {
            if (alert.getAcknowledgedAt() == null) {
                alert.setAcknowledgedByEmail(actorEmail);
                alert.setAcknowledgedAt(now);
            }
            alert.setResolvedByEmail(actorEmail);
            alert.setResolvedAt(now);
            alert.setResolutionNote(StringUtils.hasText(resolutionNote) ? resolutionNote.trim() : "Resolved via Audit & Security Center");
        }
        alert = alertRepo.save(alert);

        // Append a separate audit event — NEVER mutating existing audit_logs rows!
        auditService.record(actorUserId, "SECURITY_ALERT_" + normalized, "SECURITY_ALERT", alert.getId().toString(),
                "SUCCESS", ip, Map.of("alertType", alert.getAlertType(), "status", normalized));
        return alert;
    }

    private AuditLogEntity withRedactedMetadata(AuditLogEntity src) {
        src.setMetadataJson(AuditService.redactMetadata(src.getMetadataJson()));
        return src;
    }

    private String safe(String s) {
        return s == null ? "" : s;
    }
}
