-- Phase 6: Internal Admin Console tables (Product Management, Billing Subscriptions, System Configuration)

CREATE TABLE platform_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(180) NOT NULL,
    category VARCHAR(80) NOT NULL,
    version VARCHAR(40) NOT NULL DEFAULT '1.0.0',
    release_status VARCHAR(40) NOT NULL DEFAULT 'GA',
    default_monthly_usd NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE organization_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_name VARCHAR(200) NOT NULL,
    plan_tier VARCHAR(60) NOT NULL DEFAULT 'ENTERPRISE_VPC',
    monthly_usd NUMERIC(12, 2) NOT NULL DEFAULT 2500.00,
    seat_limit INTEGER NOT NULL DEFAULT 25,
    billing_status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    next_renewal_date DATE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE system_configurations (
    config_key VARCHAR(120) PRIMARY KEY,
    config_value VARCHAR(500) NOT NULL,
    category VARCHAR(60) NOT NULL,
    description VARCHAR(320) NOT NULL,
    updated_by_email VARCHAR(255),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO platform_products (code, name, category, version, release_status, default_monthly_usd) VALUES
('ratvic-reconcile-core', 'RATVIC 3-Way Reconciliation Engine', 'Financial Automation', '1.2.0', 'GA', 1800.00),
('ratvic-doc-intel', 'Document Intelligence Pipeline', 'Extraction & OCR', '1.1.0', 'GA', 1200.00),
('ratvic-policy-gate', 'AI Agent Governance & Policy Gate', 'Security & Ops', '0.9.4', 'BETA', 950.00);

INSERT INTO organization_subscriptions (organization_name, plan_tier, monthly_usd, seat_limit, billing_status, next_renewal_date) VALUES
('Bharat Precision Forgings', 'ENTERPRISE_VPC', 3950.00, 50, 'ACTIVE', CURRENT_DATE + INTERVAL '28 days'),
('Deccan Maritime Exports', 'GROWTH', 1800.00, 20, 'ACTIVE', CURRENT_DATE + INTERVAL '19 days');

INSERT INTO system_configurations (config_key, config_value, category, description, updated_by_email) VALUES
('default_price_tolerance_pct', '0.50', 'RECONCILIATION', 'Default maximum unit price variance percentage before mandatory human approval.', 'system@ratvic.in'),
('default_max_agent_spend_usd', '25.00', 'AI_GOVERNANCE', 'Default spend cap in USD per autonomous agent execution.', 'system@ratvic.in'),
('require_human_approval_default', 'true', 'AI_GOVERNANCE', 'Require explicit operator sign-off for consequential financial actions.', 'system@ratvic.in'),
('otp_expiry_minutes', '15', 'SECURITY', 'Time-to-live for 6-digit email verification OTP codes.', 'system@ratvic.in');
