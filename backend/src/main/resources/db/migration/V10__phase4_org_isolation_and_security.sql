-- Phase 4: Organization-scoped audit logging, membership lookup indexes, and RLS hardening

ALTER TABLE audit_logs
    ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_audit_logs_org ON audit_logs (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members (user_id);

-- Enforce Row-Level Security on audit_logs so tenant workspaces only observe their own org events
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_audit_logs ON audit_logs;
CREATE POLICY tenant_isolation_audit_logs ON audit_logs
    USING (
        organization_id IS NULL
        OR COALESCE(current_setting('app.current_org_id', true), '') = ''
        OR organization_id::text = current_setting('app.current_org_id', true)
    );
