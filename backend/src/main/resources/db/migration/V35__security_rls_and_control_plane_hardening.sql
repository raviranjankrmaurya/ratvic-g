-- Phase 9: Security Alert Deduplication, Integration Verification/Retry Metadata,
-- Baseline Configuration Change History, and Fail-Closed PostgreSQL RLS Hardening

-- 1. Security Alert deduplication and clustering support (preserve all historical alerts)
ALTER TABLE security_alerts
    ADD COLUMN IF NOT EXISTS dedup_key VARCHAR(160),
    ADD COLUMN IF NOT EXISTS occurrence_count INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE security_alerts
SET first_seen_at = created_at,
    last_seen_at = updated_at
WHERE first_seen_at IS NULL OR last_seen_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_security_alerts_dedup
    ON security_alerts (alert_type, dedup_key, status, created_at DESC)
    WHERE dedup_key IS NOT NULL;

-- 2. ERP / External Integration verification and retry/DLQ tracking
ALTER TABLE integrations
    ADD COLUMN IF NOT EXISTS verification_status VARCHAR(32) NOT NULL DEFAULT 'UNVERIFIED',
    ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS dlq_status VARCHAR(32);

-- Downgrade any unverified seeded CONNECTED connector that lacks both endpoint URL and secret ref
-- so dashboard counts never report fabricated ERP connections.
UPDATE integrations
SET status = 'NOT_CONNECTED',
    verification_status = 'UNVERIFIED'
WHERE status = 'CONNECTED'
  AND (endpoint_url IS NULL OR BTRIM(endpoint_url) = '')
  AND (secret_ref IS NULL OR BTRIM(secret_ref) = '');

-- 3. Backfill initial baseline records into configuration_change_history where empty
INSERT INTO configuration_change_history (
    config_key, previous_value, new_value, changed_by_email, reason, correlation_id, changed_at
)
SELECT
    sc.config_key,
    CASE WHEN sc.is_sensitive THEN '[REDACTED]' ELSE COALESCE(sc.default_value, sc.config_value) END,
    CASE WHEN sc.is_sensitive THEN '[REDACTED]' ELSE sc.config_value END,
    COALESCE(sc.updated_by_email, 'system@ratvic.in'),
    'Baseline configuration snapshot recorded',
    'baseline-' || SUBSTRING(MD5(sc.config_key), 1, 8),
    sc.updated_at
FROM system_configurations sc
WHERE NOT EXISTS (
    SELECT 1 FROM configuration_change_history h WHERE h.config_key = sc.config_key
);

-- 4. Tighten PostgreSQL Row-Level Security policies from fail-open (app.current_org_id = '')
-- to fail-closed (requires matching app.current_org_id OR explicit transaction-local app.rls_bypass = 'true').
ALTER TABLE ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_agents FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_ai_agents ON ai_agents;
CREATE POLICY tenant_isolation_ai_agents ON ai_agents
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE automations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_automations ON automations;
CREATE POLICY tenant_isolation_automations ON automations
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_integrations ON integrations;
CREATE POLICY tenant_isolation_integrations ON integrations
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_documents ON documents;
CREATE POLICY tenant_isolation_documents ON documents
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE reconciliation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE reconciliation_runs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_reconciliations ON reconciliation_runs;
CREATE POLICY tenant_isolation_reconciliations ON reconciliation_runs
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE document_structured_extraction_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_structured_extraction_jobs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_document_structured_jobs ON document_structured_extraction_jobs;
CREATE POLICY tenant_isolation_document_structured_jobs ON document_structured_extraction_jobs
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE document_structured_extraction_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_structured_extraction_results FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_document_structured_results ON document_structured_extraction_results;
CREATE POLICY tenant_isolation_document_structured_results ON document_structured_extraction_results
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_audit_logs ON audit_logs;
DROP POLICY IF EXISTS tenant_isolation_audit_logs_select ON audit_logs;
DROP POLICY IF EXISTS tenant_isolation_audit_logs_insert ON audit_logs;
CREATE POLICY tenant_isolation_audit_logs_select ON audit_logs
    FOR SELECT
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );
CREATE POLICY tenant_isolation_audit_logs_insert ON audit_logs
    FOR INSERT
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR organization_id IS NULL
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );
