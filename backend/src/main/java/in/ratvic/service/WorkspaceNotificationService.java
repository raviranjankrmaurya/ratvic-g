// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.WorkspaceNotificationEntity;
import in.ratvic.domain.WorkspaceNotificationPreferenceEntity;
import in.ratvic.repository.WorkspaceNotificationPreferenceRepository;
import in.ratvic.repository.WorkspaceNotificationRepository;
import in.ratvic.web.exception.ApiException;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Persisted tenant-isolated workspace notification center and delivery preferences. */
@Service
public class WorkspaceNotificationService {

    private final TenantContextService tenantContext;
    private final WorkspaceNotificationRepository notifRepo;
    private final WorkspaceNotificationPreferenceRepository prefRepo;

    public WorkspaceNotificationService(
            TenantContextService tenantContext,
            WorkspaceNotificationRepository notifRepo,
            WorkspaceNotificationPreferenceRepository prefRepo) {
        this.tenantContext = tenantContext;
        this.notifRepo = notifRepo;
        this.prefRepo = prefRepo;
    }

    @Transactional
    public void emit(
            UUID organizationId,
            UUID userId,
            String category,
            String severity,
            String title,
            String message,
            String resourceType,
            String resourceId,
            String actionRoute) {
        String normalizedCategory = category == null ? "SYSTEM" : category.trim().toUpperCase(Locale.ROOT);
        if (userId != null) {
            Optional<WorkspaceNotificationPreferenceEntity> prefOpt =
                    prefRepo.findByOrganizationIdAndUserId(organizationId, userId);
            if (prefOpt.isPresent()) {
                WorkspaceNotificationPreferenceEntity p = prefOpt.get();
                boolean allowed = switch (normalizedCategory) {
                    case "DOCUMENT" -> p.isNotifyDocEvents();
                    case "RECONCILIATION" -> p.isNotifyReconciliation();
                    case "APPROVAL" -> p.isNotifyApprovals();
                    case "INTEGRATION" -> p.isNotifyIntegrations();
                    case "SECURITY" -> p.isNotifySecurity();
                    default -> true;
                };
                if (!allowed) {
                    return;
                }
            }
        }
        WorkspaceNotificationEntity n = new WorkspaceNotificationEntity();
        n.setOrganizationId(organizationId);
        n.setUserId(userId);
        n.setCategory(normalizedCategory);
        n.setSeverity(severity == null ? "INFO" : severity.toUpperCase(Locale.ROOT));
        n.setTitle(limit(title, 220));
        n.setMessage(limit(message, 800));
        n.setResourceType(resourceType);
        n.setResourceId(resourceId);
        n.setActionRoute(actionRoute);
        notifRepo.save(n);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listNotifications(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        List<WorkspaceNotificationEntity> items = notifRepo.findTop50ByOrganizationIdOrderByCreatedAtDesc(orgId);
        long unreadCount = notifRepo.countByOrganizationIdAndReadAtIsNull(orgId);
        WorkspaceNotificationPreferenceEntity prefs = prefRepo.findByOrganizationIdAndUserId(orgId, userId)
                .orElseGet(() -> defaultPreferences(orgId, userId));
        return Map.of(
                "unreadCount", unreadCount,
                "items", items,
                "preferences", prefs);
    }

    @Transactional
    public WorkspaceNotificationEntity markRead(UUID userId, UUID notificationId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        WorkspaceNotificationEntity n = notifRepo.findByIdAndOrganizationId(notificationId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOTIFICATION_NOT_FOUND",
                        "Notification not found in this workspace."));
        if (n.getReadAt() == null) {
            n.setReadAt(Instant.now());
            n = notifRepo.save(n);
        }
        return n;
    }

    @Transactional
    public Map<String, Object> markAllRead(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        Instant now = Instant.now();
        List<WorkspaceNotificationEntity> items = notifRepo.findTop50ByOrganizationIdOrderByCreatedAtDesc(orgId);
        int marked = 0;
        for (WorkspaceNotificationEntity n : items) {
            if (n.getReadAt() == null) {
                n.setReadAt(now);
                notifRepo.save(n);
                marked++;
            }
        }
        return Map.of("markedRead", marked, "unreadCount", 0);
    }

    @Transactional
    public WorkspaceNotificationPreferenceEntity updatePreferences(UUID userId, Map<String, Object> body) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        WorkspaceNotificationPreferenceEntity pref = prefRepo.findByOrganizationIdAndUserId(orgId, userId)
                .orElseGet(() -> defaultPreferences(orgId, userId));
        if (body.containsKey("notifyDocEvents")) pref.setNotifyDocEvents(Boolean.parseBoolean(String.valueOf(body.get("notifyDocEvents"))));
        if (body.containsKey("notifyReconciliation")) pref.setNotifyReconciliation(Boolean.parseBoolean(String.valueOf(body.get("notifyReconciliation"))));
        if (body.containsKey("notifyApprovals")) pref.setNotifyApprovals(Boolean.parseBoolean(String.valueOf(body.get("notifyApprovals"))));
        if (body.containsKey("notifyIntegrations")) pref.setNotifyIntegrations(Boolean.parseBoolean(String.valueOf(body.get("notifyIntegrations"))));
        if (body.containsKey("notifySecurity")) pref.setNotifySecurity(Boolean.parseBoolean(String.valueOf(body.get("notifySecurity"))));
        if (body.containsKey("emailDigestEnabled")) pref.setEmailDigestEnabled(Boolean.parseBoolean(String.valueOf(body.get("emailDigestEnabled"))));
        pref.setUpdatedAt(Instant.now());
        return prefRepo.save(pref);
    }

    private WorkspaceNotificationPreferenceEntity defaultPreferences(UUID orgId, UUID userId) {
        WorkspaceNotificationPreferenceEntity p = new WorkspaceNotificationPreferenceEntity();
        p.setOrganizationId(orgId);
        p.setUserId(userId);
        return p;
    }

    private static String limit(String v, int max) {
        if (v == null || v.isBlank()) return "";
        String t = v.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }
}
