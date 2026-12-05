-- Phase 7: Enterprise Internal Control Plane Upgrade (Organizations, Billing, Support, CMS, Security Alerts, System Health & Typed Configs)

-- 1. Organizations enhancements
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN IF NOT EXISTS website VARCHAR(255),
    ADD COLUMN IF NOT EXISTS primary_contact VARCHAR(160),
    ADD COLUMN IF NOT EXISTS business_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations (status);

-- 2. Platform Products & Pricing History
ALTER TABLE platform_products
    ADD COLUMN IF NOT EXISTS currency VARCHAR(12) NOT NULL DEFAULT 'USD',
    ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS description VARCHAR(500),
    ADD COLUMN IF NOT EXISTS entitlements_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS platform_product_price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES platform_products(id) ON DELETE CASCADE,
    version VARCHAR(40) NOT NULL,
    currency VARCHAR(12) NOT NULL DEFAULT 'USD',
    monthly_amount NUMERIC(14, 2) NOT NULL,
    changed_by_email VARCHAR(255),
    reason VARCHAR(320),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO platform_product_price_history (product_id, version, currency, monthly_amount, changed_by_email, reason)
SELECT p.id, p.version, p.currency, p.default_monthly_usd, 'system@ratvic.in', 'Initial catalog pricing baseline'
FROM platform_products p
WHERE NOT EXISTS (
    SELECT 1 FROM platform_product_price_history h WHERE h.product_id = p.id
);

-- 3. Billing Subscriptions, Immutable Invoices & Financial Adjustments
ALTER TABLE organization_subscriptions
    ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS product_code VARCHAR(80),
    ADD COLUMN IF NOT EXISTS billing_interval VARCHAR(24) NOT NULL DEFAULT 'MONTHLY',
    ADD COLUMN IF NOT EXISTS currency VARCHAR(12) NOT NULL DEFAULT 'USD',
    ADD COLUMN IF NOT EXISTS discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS contract_value NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS invoiced_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS collected_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS notes VARCHAR(500);

UPDATE organization_subscriptions s
SET organization_id = o.id
FROM organizations o
WHERE s.organization_id IS NULL AND LOWER(s.organization_name) = LOWER(o.name);

UPDATE organization_subscriptions
SET contract_value = ROUND(monthly_usd * 12, 2),
    invoiced_amount = monthly_usd,
    collected_amount = CASE WHEN billing_status = 'ACTIVE' THEN monthly_usd ELSE 0.00 END
WHERE contract_value = 0.00 AND monthly_usd > 0;

CREATE TABLE IF NOT EXISTS billing_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID NOT NULL REFERENCES organization_subscriptions(id) ON DELETE CASCADE,
    organization_name VARCHAR(200) NOT NULL,
    invoice_number VARCHAR(64) NOT NULL UNIQUE,
    currency VARCHAR(12) NOT NULL DEFAULT 'USD',
    subtotal_amount NUMERIC(14, 2) NOT NULL,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(14, 2) NOT NULL,
    collected_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(32) NOT NULL DEFAULT 'UNPAID',
    issued_at DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    paid_at TIMESTAMPTZ,
    adjustment_note VARCHAR(320),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS billing_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID NOT NULL REFERENCES organization_subscriptions(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES billing_invoices(id) ON DELETE SET NULL,
    adjustment_type VARCHAR(40) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    currency VARCHAR(12) NOT NULL DEFAULT 'USD',
    reason VARCHAR(320) NOT NULL,
    created_by_email VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO billing_invoices (subscription_id, organization_name, invoice_number, currency, subtotal_amount, discount_amount, total_amount, collected_amount, status, issued_at, due_date, paid_at)
SELECT s.id,
       s.organization_name,
       'INV-' || UPPER(SUBSTRING(s.id::text, 1, 8)),
       s.currency,
       s.monthly_usd,
       0.00,
       s.monthly_usd,
       CASE WHEN s.billing_status = 'ACTIVE' THEN s.monthly_usd ELSE 0.00 END,
       CASE WHEN s.billing_status = 'ACTIVE' THEN 'PAID' WHEN s.billing_status = 'PAST_DUE' THEN 'OVERDUE' ELSE 'UNPAID' END,
       CURRENT_DATE - INTERVAL '15 days',
       CURRENT_DATE + INTERVAL '15 days',
       CASE WHEN s.billing_status = 'ACTIVE' THEN NOW() - INTERVAL '12 days' ELSE NULL END
FROM organization_subscriptions s
WHERE NOT EXISTS (
    SELECT 1 FROM billing_invoices i WHERE i.subscription_id = s.id
);

-- 4. Integrations & AI Agents control-plane telemetry
ALTER TABLE integrations
    ADD COLUMN IF NOT EXISTS sync_frequency VARCHAR(40) NOT NULL DEFAULT 'HOURLY',
    ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_error_message VARCHAR(500),
    ADD COLUMN IF NOT EXISTS secret_ref VARCHAR(160),
    ADD COLUMN IF NOT EXISTS environment VARCHAR(32) NOT NULL DEFAULT 'PRODUCTION',
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE ai_agents
    ADD COLUMN IF NOT EXISTS disabled_reason VARCHAR(320),
    ADD COLUMN IF NOT EXISTS disabled_by_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS disabled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS monthly_budget_usd NUMERIC(14, 2) NOT NULL DEFAULT 500.00,
    ADD COLUMN IF NOT EXISTS last_run_at TIMESTAMPTZ;

-- 5. Delivery Projects, Milestones & Immutable Phase History
ALTER TABLE admin_projects
    ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS health VARCHAR(32) NOT NULL DEFAULT 'ON_TRACK',
    ADD COLUMN IF NOT EXISTS start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS target_date DATE,
    ADD COLUMN IF NOT EXISTS summary VARCHAR(500),
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE admin_projects p
SET organization_id = o.id
FROM organizations o
WHERE p.organization_id IS NULL AND LOWER(p.organization_name) = LOWER(o.name);

CREATE TABLE IF NOT EXISTS admin_project_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES admin_projects(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    owner_email VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    due_date DATE,
    completed_at TIMESTAMPTZ,
    notes VARCHAR(320),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_project_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES admin_projects(id) ON DELETE CASCADE,
    previous_phase VARCHAR(120),
    new_phase VARCHAR(120) NOT NULL,
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    changed_by_email VARCHAR(255),
    note VARCHAR(320),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Support Tickets & Conversation Timeline
ALTER TABLE support_tickets
    ADD COLUMN IF NOT EXISTS ticket_code VARCHAR(32),
    ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS assigned_engineer VARCHAR(255),
    ADD COLUMN IF NOT EXISTS sla_deadline TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS resolution_summary VARCHAR(500),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE support_tickets
SET ticket_code = COALESCE(ticket_code, 'TCK-' || UPPER(SUBSTRING(id::text, 1, 6))),
    sla_deadline = COALESCE(sla_deadline, created_at + INTERVAL '24 hours');

CREATE UNIQUE INDEX IF NOT EXISTS idx_support_tickets_code ON support_tickets (ticket_code);

CREATE TABLE IF NOT EXISTS support_ticket_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    author_email VARCHAR(255) NOT NULL,
    author_role VARCHAR(40) NOT NULL DEFAULT 'ADMIN',
    internal_note BOOLEAN NOT NULL DEFAULT FALSE,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. CMS & Public Catalog Lifecycle, FAQs, Media Assets & Revisions
ALTER TABLE articles
    ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS seo_title VARCHAR(220),
    ADD COLUMN IF NOT EXISTS seo_description VARCHAR(320),
    ADD COLUMN IF NOT EXISTS og_image VARCHAR(255),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE articles SET status = CASE WHEN published THEN 'PUBLISHED' ELSE 'DRAFT' END;

ALTER TABLE services
    ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS seo_title VARCHAR(220),
    ADD COLUMN IF NOT EXISTS seo_description VARCHAR(320),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE solutions
    ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS seo_title VARCHAR(220),
    ADD COLUMN IF NOT EXISTS seo_description VARCHAR(320),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE industries
    ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS seo_title VARCHAR(220),
    ADD COLUMN IF NOT EXISTS seo_description VARCHAR(320),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE case_studies
    ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS seo_title VARCHAR(220),
    ADD COLUMN IF NOT EXISTS seo_description VARCHAR(320),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS cms_faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question VARCHAR(320) NOT NULL,
    answer TEXT NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'GENERAL',
    status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    published BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INTEGER NOT NULL DEFAULT 10,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO cms_faqs (question, answer, category, status, published, display_order)
SELECT 'How does RATVIC separate public pages from internal operations?',
       'Public corporate routes read only published catalog entities, while customer workspaces and internal admin APIs enforce JWT cookie sessions, tenant headers, and PostgreSQL Row-Level Security.',
       'SECURITY',
       'PUBLISHED',
       TRUE,
       1
WHERE NOT EXISTS (SELECT 1 FROM cms_faqs);

CREATE TABLE IF NOT EXISTS cms_media_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(180) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(120) NOT NULL,
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    storage_url VARCHAR(512) NOT NULL,
    alt_text VARCHAR(255),
    uploaded_by_email VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_content_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type VARCHAR(40) NOT NULL,
    entity_id UUID NOT NULL,
    slug VARCHAR(160) NOT NULL,
    version_number INTEGER NOT NULL,
    status VARCHAR(32) NOT NULL,
    snapshot_json JSONB NOT NULL,
    changed_by_email VARCHAR(255),
    change_note VARCHAR(320),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_revisions_entity ON cms_content_revisions (entity_type, entity_id, version_number DESC);

-- 8. Audit Ledger & Security Alerts
ALTER TABLE audit_logs
    ADD COLUMN IF NOT EXISTS severity VARCHAR(24) NOT NULL DEFAULT 'INFO',
    ADD COLUMN IF NOT EXISTS actor_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS user_agent VARCHAR(320),
    ADD COLUMN IF NOT EXISTS correlation_id VARCHAR(80);

CREATE INDEX IF NOT EXISTS idx_audit_logs_severity ON audit_logs (severity, created_at DESC);

CREATE TABLE IF NOT EXISTS security_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    audit_log_id UUID REFERENCES audit_logs(id) ON DELETE SET NULL,
    alert_type VARCHAR(80) NOT NULL,
    severity VARCHAR(24) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    actor_email VARCHAR(255),
    summary VARCHAR(320) NOT NULL,
    details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    acknowledged_by_email VARCHAR(255),
    acknowledged_at TIMESTAMPTZ,
    resolved_by_email VARCHAR(255),
    resolved_at TIMESTAMPTZ,
    resolution_note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_alerts_status ON security_alerts (status, created_at DESC);

-- 9. System Configuration Registry, History & Infrastructure Probes
ALTER TABLE system_configurations
    ADD COLUMN IF NOT EXISTS data_type VARCHAR(32) NOT NULL DEFAULT 'STRING',
    ADD COLUMN IF NOT EXISTS default_value VARCHAR(500),
    ADD COLUMN IF NOT EXISTS allowed_range VARCHAR(120),
    ADD COLUMN IF NOT EXISTS environment VARCHAR(32) NOT NULL DEFAULT 'ALL',
    ADD COLUMN IF NOT EXISTS is_sensitive BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE system_configurations
SET data_type = 'DECIMAL', default_value = '0.50', allowed_range = '0.00..25.00'
WHERE config_key = 'default_price_tolerance_pct';

UPDATE system_configurations
SET data_type = 'DECIMAL', default_value = '25.00', allowed_range = '1.00..10000.00'
WHERE config_key = 'default_max_agent_spend_usd';

UPDATE system_configurations
SET data_type = 'BOOLEAN', default_value = 'true', allowed_range = 'true|false'
WHERE config_key = 'require_human_approval_default';

UPDATE system_configurations
SET data_type = 'INTEGER', default_value = '15', allowed_range = '5..60'
WHERE config_key = 'otp_expiry_minutes';

INSERT INTO system_configurations (config_key, config_value, category, description, updated_by_email, data_type, default_value, allowed_range, environment) VALUES
('reconciliation_quantity_tolerance_pct', '0.00', 'RECONCILIATION', 'Default maximum line quantity variance percentage before escalation.', 'system@ratvic.in', 'DECIMAL', '0.00', '0.00..10.00', 'ALL'),
('reconciliation_tax_tolerance_abs', '1.00', 'RECONCILIATION', 'Default absolute tax discrepancy tolerance in invoice currency.', 'system@ratvic.in', 'DECIMAL', '1.00', '0.00..100.00', 'ALL'),
('otp_max_verification_attempts', '5', 'SECURITY', 'Maximum failed OTP verification attempts before invalidating challenge.', 'system@ratvic.in', 'INTEGER', '5', '3..10', 'ALL'),
('ai_policy_strict_mode', 'true', 'AI_GOVERNANCE', 'Enforce deterministic prompt guardrail evaluation across all active tenant agents.', 'system@ratvic.in', 'BOOLEAN', 'true', 'true|false', 'ALL')
ON CONFLICT (config_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS configuration_change_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_key VARCHAR(120) NOT NULL,
    previous_value VARCHAR(500),
    new_value VARCHAR(500) NOT NULL,
    changed_by_email VARCHAR(255),
    reason VARCHAR(320) NOT NULL,
    correlation_id VARCHAR(80),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_config_history_key ON configuration_change_history (config_key, changed_at DESC);

CREATE TABLE IF NOT EXISTS infrastructure_health_checks (
    service_name VARCHAR(80) PRIMARY KEY,
    status VARCHAR(32) NOT NULL,
    latency_ms BIGINT,
    endpoint_or_target VARCHAR(255),
    error_message VARCHAR(500),
    last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_success_at TIMESTAMPTZ,
    last_failure_at TIMESTAMPTZ
);
