// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workspace_notification_preferences")
public class WorkspaceNotificationPreferenceEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "notify_doc_events", nullable = false)
    private boolean notifyDocEvents = true;

    @Column(name = "notify_reconciliation", nullable = false)
    private boolean notifyReconciliation = true;

    @Column(name = "notify_approvals", nullable = false)
    private boolean notifyApprovals = true;

    @Column(name = "notify_integrations", nullable = false)
    private boolean notifyIntegrations = true;

    @Column(name = "notify_security", nullable = false)
    private boolean notifySecurity = true;

    @Column(name = "email_digest_enabled", nullable = false)
    private boolean emailDigestEnabled = false;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public boolean isNotifyDocEvents() { return notifyDocEvents; }
    public void setNotifyDocEvents(boolean notifyDocEvents) { this.notifyDocEvents = notifyDocEvents; }
    public boolean isNotifyReconciliation() { return notifyReconciliation; }
    public void setNotifyReconciliation(boolean notifyReconciliation) { this.notifyReconciliation = notifyReconciliation; }
    public boolean isNotifyApprovals() { return notifyApprovals; }
    public void setNotifyApprovals(boolean notifyApprovals) { this.notifyApprovals = notifyApprovals; }
    public boolean isNotifyIntegrations() { return notifyIntegrations; }
    public void setNotifyIntegrations(boolean notifyIntegrations) { this.notifyIntegrations = notifyIntegrations; }
    public boolean isNotifySecurity() { return notifySecurity; }
    public void setNotifySecurity(boolean notifySecurity) { this.notifySecurity = notifySecurity; }
    public boolean isEmailDigestEnabled() { return emailDigestEnabled; }
    public void setEmailDigestEnabled(boolean emailDigestEnabled) { this.emailDigestEnabled = emailDigestEnabled; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
