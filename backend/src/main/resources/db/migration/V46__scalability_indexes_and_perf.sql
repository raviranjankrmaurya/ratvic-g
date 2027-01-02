-- Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.
-- V46: Composite, partial, and deterministic keyset indexes for high-concurrency queries.

CREATE INDEX IF NOT EXISTS idx_documents_org_active_created
    ON documents (organization_id, created_at DESC, id DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_org_type_number_lower
    ON documents (organization_id, document_type, LOWER(document_number));

CREATE INDEX IF NOT EXISTS idx_recon_org_approval_created
    ON reconciliation_runs (organization_id, approval_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_recon_org_created_id_desc
    ON reconciliation_runs (organization_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_id_desc
    ON audit_logs (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created_id_desc
    ON audit_logs (organization_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_id_created
    ON audit_logs (resource_id, created_at DESC)
    WHERE resource_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_active_exp
    ON refresh_tokens (user_id, expires_at DESC)
    WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_email_deliveries_campaign_created
    ON email_deliveries (campaign_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_deliveries_status
    ON email_deliveries (status);

CREATE INDEX IF NOT EXISTS idx_email_deliveries_provider_msg
    ON email_deliveries (provider_message_id)
    WHERE provider_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_workspace_notifications_org_user_created
    ON workspace_notifications (organization_id, user_id, read_at, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_org_invitations_org_email_status
    ON organization_invitations (organization_id, LOWER(email), status);

CREATE INDEX IF NOT EXISTS idx_automation_exec_org_created
    ON automation_executions (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_integration_sync_logs_org_created
    ON integration_sync_logs (organization_id, integration_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_billing_invoices_subscription
    ON billing_invoices (subscription_id);
