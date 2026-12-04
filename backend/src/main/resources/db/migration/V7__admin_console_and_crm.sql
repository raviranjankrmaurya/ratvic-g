CREATE TABLE crm_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    domain VARCHAR(160),
    industry VARCHAR(120),
    country VARCHAR(80),
    employee_band VARCHAR(60),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES crm_companies(id) ON DELETE SET NULL,
    company_name VARCHAR(200),
    full_name VARCHAR(160) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(40),
    job_title VARCHAR(160),
    marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
    consent_source VARCHAR(120),
    consent_captured_at TIMESTAMPTZ,
    suppressed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_crm_contacts_email ON crm_contacts (LOWER(email));

CREATE TABLE crm_deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES crm_companies(id) ON DELETE SET NULL,
    company_name VARCHAR(200) NOT NULL,
    title VARCHAR(200) NOT NULL,
    stage VARCHAR(60) NOT NULL DEFAULT 'DISCOVERY',
    amount_usd NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    owner_email VARCHAR(255) NOT NULL,
    expected_close_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(220) NOT NULL,
    related_type VARCHAR(60),
    assignee_email VARCHAR(255) NOT NULL,
    due_date DATE,
    status VARCHAR(40) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_type VARCHAR(60) NOT NULL,
    summary VARCHAR(320) NOT NULL,
    actor_email VARCHAR(255) NOT NULL,
    related_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id UUID REFERENCES crm_deals(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
    total_value_usd NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_name VARCHAR(200) NOT NULL,
    requester_email VARCHAR(255) NOT NULL,
    subject VARCHAR(220) NOT NULL,
    priority VARCHAR(30) NOT NULL DEFAULT 'MEDIUM',
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE admin_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_name VARCHAR(200) NOT NULL,
    name VARCHAR(200) NOT NULL,
    phase VARCHAR(120) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'ON_TRACK',
    owner_email VARCHAR(255) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO crm_companies (name, domain, industry, country, employee_band) VALUES
('Bharat Precision Forgings', 'bharatforgings.example', 'Manufacturing', 'India', '201-500'),
('Deccan Maritime Exports', 'deccanexports.example', 'Export & Supply Chain', 'India', '51-200');

INSERT INTO crm_contacts (company_name, full_name, email, job_title, marketing_consent, consent_source, consent_captured_at, suppressed) VALUES
('Bharat Precision Forgings', 'Sanjay Kulkarni', 'sanjay.k@bharatforgings.example', 'Head of Finance Ops', TRUE, 'consultation-opt-in', NOW(), FALSE),
('Deccan Maritime Exports', 'Priya Menon', 'priya.m@deccanexports.example', 'Director Export Compliance', FALSE, 'inbound-enquiry', NULL, FALSE);

INSERT INTO crm_deals (company_name, title, stage, amount_usd, owner_email, expected_close_date) VALUES
('Bharat Precision Forgings', 'SAP 3-Way Invoice Reconciliation Pod', 'ARCHITECTURE_REVIEW', 48000.00, 'operations@ratvic.in', CURRENT_DATE + INTERVAL '30 days'),
('Deccan Maritime Exports', 'Pre-Customs Document Gate Pilot', 'PROPOSAL', 32000.00, 'operations@ratvic.in', CURRENT_DATE + INTERVAL '45 days');

INSERT INTO crm_tasks (title, related_type, assignee_email, due_date, status) VALUES
('Prepare SAP S/4HANA schema mapping workshop', 'DEAL', 'operations@ratvic.in', CURRENT_DATE + INTERVAL '3 days', 'OPEN');

INSERT INTO support_tickets (organization_name, requester_email, subject, priority, status) VALUES
('RATVIC Demo Workspace', 'operations@ratvic.in', 'Configure custom tax tolerance rule for GST 18% lines', 'MEDIUM', 'OPEN');

INSERT INTO admin_projects (organization_name, name, phase, status, owner_email) VALUES
('Bharat Precision Forgings', 'Deterministic AP Matching Rollout', 'Phase 2: Rust Verification Integration', 'ON_TRACK', 'operations@ratvic.in');
