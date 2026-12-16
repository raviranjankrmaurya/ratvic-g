-- Usage ledger stores only provider-reported token counts; unknown counts remain NULL.
ALTER TABLE ai_provider_credentials
    DROP CONSTRAINT IF EXISTS chk_ai_provider_credentials_status;
ALTER TABLE ai_provider_credentials
    ADD CONSTRAINT chk_ai_provider_credentials_status
    CHECK (status IN ('STORED_UNVERIFIED', 'ACTIVE', 'VERIFIED', 'ERROR', 'INVALID'));

CREATE TABLE IF NOT EXISTS ai_usage_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    credential_id UUID REFERENCES ai_provider_credentials(id) ON DELETE SET NULL,
    provider VARCHAR(40) NOT NULL,
    model_id VARCHAR(120) NOT NULL,
    input_tokens BIGINT,
    output_tokens BIGINT,
    total_tokens BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_ai_usage_nonnegative CHECK (
        (input_tokens IS NULL OR input_tokens >= 0) AND
        (output_tokens IS NULL OR output_tokens >= 0) AND
        (total_tokens IS NULL OR total_tokens >= 0)
    )
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_events_org_created
    ON ai_usage_events (organization_id, created_at DESC);

ALTER TABLE ai_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage_events FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_ai_usage_events ON ai_usage_events
    USING (
        COALESCE(current_setting('app.current_org_id', true), '') <> ''
        AND organization_id::text = current_setting('app.current_org_id', true)
    )
    WITH CHECK (
        COALESCE(current_setting('app.current_org_id', true), '') <> ''
        AND organization_id::text = current_setting('app.current_org_id', true)
    );
