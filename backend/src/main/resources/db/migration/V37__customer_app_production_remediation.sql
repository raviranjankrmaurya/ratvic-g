-- Customer App Production Remediation:
-- Extraction completeness & confidence, 3-way GRN matching, Maker-Checker approvals,
-- Agent versioning & execution policies, Event-driven Automations, Encrypted Integrations & Logs,
-- Team Invitations, Organization Locale/Currency, and Persisted Notifications.

-- 1. Organization currency & timezone defaults
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS default_currency VARCHAR(12) NOT NULL DEFAULT 'INR',
    ADD COLUMN IF NOT EXISTS timezone VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata';

-- 2. Documents: tax/GSTIN/date/discount/GRN fields + missing-vs-zero amount state
ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS supplier_gstin VARCHAR(32),
    ADD COLUMN IF NOT EXISTS invoice_date DATE,
    ADD COLUMN IF NOT EXISTS due_date DATE,
    ADD COLUMN IF NOT EXISTS subtotal_amount NUMERIC(16, 2),
    ADD COLUMN IF NOT EXISTS discount_total NUMERIC(16, 2),
    ADD COLUMN IF NOT EXISTS amount_state VARCHAR(24) NOT NULL DEFAULT 'UNVERIFIED',
    ADD COLUMN IF NOT EXISTS extraction_confidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS warehouse_name VARCHAR(160),
    ADD COLUMN IF NOT EXISTS receipt_date DATE,
    ADD COLUMN IF NOT EXISTS linked_po_document_id UUID,
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

UPDATE documents
SET amount_state = CASE
    WHEN UPPER(extraction_status) IN ('VERIFIED', 'HUMAN_VERIFIED') THEN 'VERIFIED'
    WHEN total_amount = 0 AND (line_items_json IS NULL OR jsonb_array_length(line_items_json) = 0) THEN 'MISSING'
    ELSE 'UNVERIFIED'
END
WHERE amount_state = 'UNVERIFIED';

CREATE INDEX IF NOT EXISTS idx_documents_linked_po
    ON documents (organization_id, linked_po_document_id)
    WHERE linked_po_document_id IS NOT NULL;

-- 3. Reconciliation Runs: distinct lifecycle states, 3-way GRN link, rule versioning & Maker-Checker
ALTER TABLE reconciliation_runs
    ADD COLUMN IF NOT EXISTS reconciliation_status VARCHAR(32) NOT NULL DEFAULT 'NEEDS_REVIEW',
    ADD COLUMN IF NOT EXISTS exception_status VARCHAR(32) NOT NULL DEFAULT 'NONE',
    ADD COLUMN IF NOT EXISTS goods_receipt_document_id UUID,
    ADD COLUMN IF NOT EXISTS goods_receipt_number VARCHAR(120),
    ADD COLUMN IF NOT EXISTS rule_version VARCHAR(32) NOT NULL DEFAULT 'v2.0-decimal',
    ADD COLUMN IF NOT EXISTS tolerance_snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS escalation_level INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS maker_checker_required BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS requested_changes_note TEXT,
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(160),
    ADD COLUMN IF NOT EXISTS created_by_user_id UUID;

UPDATE reconciliation_runs
SET reconciliation_status = CASE
        WHEN approval_status = 'APPROVED' THEN 'APPROVED'
        WHEN approval_status = 'REJECTED' THEN 'REJECTED'
        WHEN approval_status = 'AUTO_CLEARED' OR decision = 'AUTO_APPROVE' THEN 'MATCHED'
        WHEN ABS(total_variance) > 0 OR jsonb_array_length(exceptions_json) > 0 THEN 'MISMATCHED'
        ELSE 'NEEDS_REVIEW'
    END,
    exception_status = CASE
        WHEN approval_status IN ('APPROVED', 'AUTO_CLEARED') AND (ABS(total_variance) > 0 OR jsonb_array_length(exceptions_json) > 0) THEN 'OVERRIDDEN'
        WHEN approval_status = 'REJECTED' AND (ABS(total_variance) > 0 OR jsonb_array_length(exceptions_json) > 0) THEN 'RESOLVED'
        WHEN ABS(total_variance) > 0 OR jsonb_array_length(exceptions_json) > 0 THEN 'OPEN'
        ELSE 'NONE'
    END;

CREATE UNIQUE INDEX IF NOT EXISTS uq_reconciliation_idempotency
    ON reconciliation_runs (organization_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- 4. AI Agents: operational roles, version history, timeouts & retries
ALTER TABLE ai_agents
    ADD COLUMN IF NOT EXISTS operational_role VARCHAR(80) NOT NULL DEFAULT 'RECONCILIATION_ANALYST',
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS timeout_ms INTEGER NOT NULL DEFAULT 30000,
    ADD COLUMN IF NOT EXISTS max_retries INTEGER NOT NULL DEFAULT 2;

CREATE TABLE IF NOT EXISTS ai_agent_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    agent_id UUID NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    name VARCHAR(160) NOT NULL,
    purpose VARCHAR(500) NOT NULL,
    operational_role VARCHAR(80) NOT NULL,
    model_provider VARCHAR(80) NOT NULL,
    allowed_tools_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    require_human_approval BOOLEAN NOT NULL DEFAULT TRUE,
    max_spend_per_run_usd NUMERIC(12, 2) NOT NULL DEFAULT 25.00,
    timeout_ms INTEGER NOT NULL DEFAULT 30000,
    max_retries INTEGER NOT NULL DEFAULT 2,
    created_by_email VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (agent_id, version)
);

-- 5. Automations: conditions, timeout/retries, version & durable execution history
ALTER TABLE automations
    ADD COLUMN IF NOT EXISTS condition_expr VARCHAR(500),
    ADD COLUMN IF NOT EXISTS timeout_ms INTEGER NOT NULL DEFAULT 15000,
    ADD COLUMN IF NOT EXISTS max_retries INTEGER NOT NULL DEFAULT 3,
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS last_status VARCHAR(32);

CREATE TABLE IF NOT EXISTS automation_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    automation_id UUID NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
    trigger_event VARCHAR(80) NOT NULL,
    idempotency_key VARCHAR(160) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    result_summary VARCHAR(500),
    error_message VARCHAR(800),
    next_retry_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, idempotency_key)
);

-- 6. Integrations: encrypted secret storage & live connectivity/sync audit logs
ALTER TABLE integrations
    ADD COLUMN IF NOT EXISTS auth_type VARCHAR(32) NOT NULL DEFAULT 'API_KEY',
    ADD COLUMN IF NOT EXISTS encrypted_credentials TEXT,
    ADD COLUMN IF NOT EXISTS key_fingerprint VARCHAR(32),
    ADD COLUMN IF NOT EXISTS webhook_secret_hash VARCHAR(128),
    ADD COLUMN IF NOT EXISTS config_json JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS integration_sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    integration_id UUID NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
    operation VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    http_status INTEGER,
    latency_ms INTEGER,
    summary VARCHAR(500),
    error_detail VARCHAR(800),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Team Invitations & Member Status (Active/Deactivated)
ALTER TABLE organization_members
    ADD COLUMN IF NOT EXISTS member_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE';

CREATE TABLE IF NOT EXISTS organization_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    member_role VARCHAR(32) NOT NULL DEFAULT 'MEMBER',
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    invited_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Persisted Tenant-Isolated Workspace Notifications & Preferences
CREATE TABLE IF NOT EXISTS workspace_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(40) NOT NULL,
    severity VARCHAR(24) NOT NULL DEFAULT 'INFO',
    title VARCHAR(220) NOT NULL,
    message VARCHAR(800) NOT NULL,
    resource_type VARCHAR(60),
    resource_id VARCHAR(120),
    action_route VARCHAR(160),
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspace_notification_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notify_doc_events BOOLEAN NOT NULL DEFAULT TRUE,
    notify_reconciliation BOOLEAN NOT NULL DEFAULT TRUE,
    notify_approvals BOOLEAN NOT NULL DEFAULT TRUE,
    notify_integrations BOOLEAN NOT NULL DEFAULT TRUE,
    notify_security BOOLEAN NOT NULL DEFAULT TRUE,
    email_digest_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, user_id)
);

-- Enforce fail-closed PostgreSQL RLS across all new tenant-scoped tables
DO $$
DECLARE tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'ai_agent_versions',
        'automation_executions',
        'integration_sync_logs',
        'organization_invitations',
        'workspace_notifications',
        'workspace_notification_preferences'
    ]
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON %I', tbl, tbl);
        EXECUTE format($p$
            CREATE POLICY tenant_isolation_%I ON %I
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
            )
        $p$, tbl, tbl);
    END LOOP;
END $$;
