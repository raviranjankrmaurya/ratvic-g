-- Upgrade AI usage accounting from V39 to concurrency-safe request reservations,
-- separated failure diagnostics, and retry-compatible billed-usage idempotency.
-- Preserves all historical ai_usage_events rows (including legacy FAILED records).

DROP INDEX IF EXISTS uq_ai_usage_events_org_request_id;

CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_usage_events_org_success_request_id
    ON ai_usage_events (organization_id, request_id)
    WHERE request_id IS NOT NULL AND request_status = 'SUCCESS';

CREATE TABLE IF NOT EXISTS ai_request_reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    request_id VARCHAR(120) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    provider VARCHAR(40) NOT NULL,
    model_id VARCHAR(120) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'IN_PROGRESS'
        CHECK (status IN ('IN_PROGRESS', 'SUCCESS', 'FAILED', 'AMBIGUOUS_TIMEOUT')),
    attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
    max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
    last_error_code VARCHAR(80),
    last_error_message VARCHAR(500),
    usage_event_id UUID REFERENCES ai_usage_events(id) ON DELETE SET NULL,
    reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 minutes'),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ai_request_reservations_org_req UNIQUE (organization_id, request_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_request_reservations_org_status_exp
    ON ai_request_reservations (organization_id, status, expires_at);

ALTER TABLE ai_request_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_request_reservations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_ai_request_reservations ON ai_request_reservations;
CREATE POLICY tenant_isolation_ai_request_reservations ON ai_request_reservations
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

CREATE TABLE IF NOT EXISTS ai_usage_failures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    credential_id UUID REFERENCES ai_provider_credentials(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    request_id VARCHAR(120),
    provider VARCHAR(40) NOT NULL,
    model_id VARCHAR(120) NOT NULL,
    failure_status VARCHAR(32) NOT NULL DEFAULT 'FAILED'
        CHECK (failure_status IN ('FAILED', 'AMBIGUOUS_TIMEOUT')),
    error_category VARCHAR(64) NOT NULL,
    error_message VARCHAR(500),
    gateway_route VARCHAR(40),
    latency_ms BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_failures_org_created
    ON ai_usage_failures (organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_failures_created_status
    ON ai_usage_failures (created_at DESC, failure_status);

ALTER TABLE ai_usage_failures ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage_failures FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_ai_usage_failures ON ai_usage_failures;
CREATE POLICY tenant_isolation_ai_usage_failures ON ai_usage_failures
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
