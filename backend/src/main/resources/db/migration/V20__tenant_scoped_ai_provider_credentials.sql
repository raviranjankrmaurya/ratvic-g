-- Tenant-scoped BYOK credentials. The encrypted_secret column stores an AES-256-GCM envelope,
-- never plaintext provider credentials.
CREATE TABLE IF NOT EXISTS ai_provider_credentials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
    provider VARCHAR(40) NOT NULL,
    model_id VARCHAR(120) NOT NULL,
    encrypted_secret TEXT NOT NULL,
    key_fingerprint VARCHAR(16) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'STORED_UNVERIFIED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_ai_provider_credentials_provider
        CHECK (provider IN ('OPENAI', 'GEMINI', 'ANTHROPIC', 'OPENAI_COMPATIBLE')),
    CONSTRAINT chk_ai_provider_credentials_status
        CHECK (status IN ('STORED_UNVERIFIED', 'ACTIVE', 'VERIFIED', 'ERROR'))
);

CREATE INDEX IF NOT EXISTS idx_ai_provider_credentials_org
    ON ai_provider_credentials (organization_id);

ALTER TABLE ai_provider_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_provider_credentials FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_ai_provider_credentials ON ai_provider_credentials;
CREATE POLICY tenant_isolation_ai_provider_credentials ON ai_provider_credentials
    USING (
        COALESCE(current_setting('app.current_org_id', true), '') <> ''
        AND organization_id::text = current_setting('app.current_org_id', true)
    )
    WITH CHECK (
        COALESCE(current_setting('app.current_org_id', true), '') <> ''
        AND organization_id::text = current_setting('app.current_org_id', true)
    );
