-- Extend AI provider credentials, usage accounting, and RLS policies for admin & background worker safety.

ALTER TABLE ai_provider_credentials
    ADD COLUMN IF NOT EXISTS custom_endpoint VARCHAR(500),
    ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_verification_error VARCHAR(500),
    ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS allowed_fallback_providers VARCHAR(200) NOT NULL DEFAULT '';

ALTER TABLE ai_provider_credentials
    DROP CONSTRAINT IF EXISTS chk_ai_provider_credentials_status;
ALTER TABLE ai_provider_credentials
    ADD CONSTRAINT chk_ai_provider_credentials_status
    CHECK (status IN (
        'NOT_CONFIGURED',
        'STORED_UNVERIFIED',
        'CONFIGURED',
        'ACTIVE',
        'VERIFIED',
        'VERIFICATION_FAILED',
        'ERROR',
        'INVALID',
        'EXPIRED'
    ));

DROP POLICY IF EXISTS tenant_isolation_ai_provider_credentials ON ai_provider_credentials;
CREATE POLICY tenant_isolation_ai_provider_credentials ON ai_provider_credentials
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

ALTER TABLE ai_usage_events
    ADD COLUMN IF NOT EXISTS request_id VARCHAR(120),
    ADD COLUMN IF NOT EXISTS workspace_id UUID,
    ADD COLUMN IF NOT EXISTS user_id UUID,
    ADD COLUMN IF NOT EXISTS request_status VARCHAR(24) NOT NULL DEFAULT 'SUCCESS',
    ADD COLUMN IF NOT EXISTS latency_ms BIGINT,
    ADD COLUMN IF NOT EXISTS error_category VARCHAR(64);

ALTER TABLE ai_usage_events
    DROP CONSTRAINT IF EXISTS chk_ai_usage_request_status;
ALTER TABLE ai_usage_events
    ADD CONSTRAINT chk_ai_usage_request_status
    CHECK (request_status IN ('SUCCESS', 'FAILED'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_usage_events_org_request_id
    ON ai_usage_events (organization_id, request_id)
    WHERE request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ai_usage_events_created_status
    ON ai_usage_events (created_at DESC, request_status);

DROP POLICY IF EXISTS tenant_isolation_ai_usage_events ON ai_usage_events;
CREATE POLICY tenant_isolation_ai_usage_events ON ai_usage_events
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

DROP POLICY IF EXISTS tenant_isolation_agent_workflow_resume_outbox ON agent_workflow_resume_outbox;
CREATE POLICY tenant_isolation_agent_workflow_resume_outbox ON agent_workflow_resume_outbox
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

ALTER TABLE document_extraction_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_extraction_jobs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_document_extraction_jobs ON document_extraction_jobs;
CREATE POLICY tenant_isolation_document_extraction_jobs ON document_extraction_jobs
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

ALTER TABLE document_extraction_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_extraction_results FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_document_extraction_results ON document_extraction_results;
CREATE POLICY tenant_isolation_document_extraction_results ON document_extraction_results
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
