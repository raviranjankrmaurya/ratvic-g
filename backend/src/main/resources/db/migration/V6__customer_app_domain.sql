CREATE TABLE ai_agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    purpose VARCHAR(500) NOT NULL,
    model_provider VARCHAR(80) NOT NULL DEFAULT 'OpenAI / Spring AI Gateway',
    status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    require_human_approval BOOLEAN NOT NULL DEFAULT TRUE,
    allowed_tools_json JSONB NOT NULL DEFAULT '["erp_read_po","reconcile_invoice"]'::jsonb,
    max_spend_per_run_usd NUMERIC(12, 2) NOT NULL DEFAULT 25.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_agents_org ON ai_agents (organization_id);

CREATE TABLE automations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(180) NOT NULL,
    trigger_type VARCHAR(80) NOT NULL,
    target_system VARCHAR(120) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_run_at TIMESTAMPTZ,
    run_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_automations_org ON automations (organization_id);

CREATE TABLE integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    provider VARCHAR(120) NOT NULL,
    category VARCHAR(80) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'CONNECTED',
    endpoint_url VARCHAR(512),
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_integrations_org ON integrations (organization_id);

CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    document_type VARCHAR(60) NOT NULL,
    document_number VARCHAR(120) NOT NULL,
    vendor_name VARCHAR(200) NOT NULL,
    currency VARCHAR(12) NOT NULL DEFAULT 'INR',
    total_amount NUMERIC(16, 2) NOT NULL DEFAULT 0.00,
    extraction_status VARCHAR(40) NOT NULL DEFAULT 'EXTRACTED',
    storage_key VARCHAR(512) NOT NULL,
    line_items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_documents_org ON documents (organization_id, created_at DESC);

CREATE TABLE reconciliation_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    purchase_order_number VARCHAR(120) NOT NULL,
    invoice_number VARCHAR(120) NOT NULL,
    currency VARCHAR(12) NOT NULL DEFAULT 'INR',
    decision VARCHAR(60) NOT NULL,
    approval_status VARCHAR(40) NOT NULL DEFAULT 'PENDING_APPROVAL',
    po_grand_total NUMERIC(16, 2) NOT NULL,
    invoice_grand_total NUMERIC(16, 2) NOT NULL,
    total_variance NUMERIC(16, 2) NOT NULL,
    exceptions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    line_comparisons_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    audit_digest_sha256 VARCHAR(128) NOT NULL,
    reviewed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by_email VARCHAR(255),
    review_notes TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reconciliation_runs_org ON reconciliation_runs (organization_id, created_at DESC);

-- PostgreSQL Row-Level Security (defense-in-depth tenant isolation)
ALTER TABLE ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE reconciliation_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_ai_agents ON ai_agents
    USING (COALESCE(current_setting('app.current_org_id', true), '') = '' OR organization_id::text = current_setting('app.current_org_id', true));

CREATE POLICY tenant_isolation_automations ON automations
    USING (COALESCE(current_setting('app.current_org_id', true), '') = '' OR organization_id::text = current_setting('app.current_org_id', true));

CREATE POLICY tenant_isolation_integrations ON integrations
    USING (COALESCE(current_setting('app.current_org_id', true), '') = '' OR organization_id::text = current_setting('app.current_org_id', true));

CREATE POLICY tenant_isolation_documents ON documents
    USING (COALESCE(current_setting('app.current_org_id', true), '') = '' OR organization_id::text = current_setting('app.current_org_id', true));

CREATE POLICY tenant_isolation_reconciliations ON reconciliation_runs
    USING (COALESCE(current_setting('app.current_org_id', true), '') = '' OR organization_id::text = current_setting('app.current_org_id', true));
