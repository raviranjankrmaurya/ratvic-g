CREATE TABLE onboarding_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    company_name VARCHAR(200),
    industry VARCHAR(120),
    team_size VARCHAR(60),
    primary_use_case VARCHAR(160),
    erp_systems JSONB NOT NULL DEFAULT '[]'::jsonb,
    deployment_preference VARCHAR(80),
    compliance_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
    skipped BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contact_enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(160) NOT NULL,
    work_email VARCHAR(255) NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    phone VARCHAR(40),
    topic VARCHAR(120) NOT NULL,
    message TEXT NOT NULL,
    source_page VARCHAR(160),
    status VARCHAR(40) NOT NULL DEFAULT 'NEW',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE consultation_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(160) NOT NULL,
    work_email VARCHAR(255) NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    role_title VARCHAR(160),
    industry VARCHAR(120) NOT NULL,
    preferred_date DATE NOT NULL,
    preferred_time_slot VARCHAR(40) NOT NULL,
    timezone VARCHAR(80) NOT NULL,
    focus_area VARCHAR(160) NOT NULL,
    erp_stack VARCHAR(200),
    notes TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'REQUESTED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_consultations_date ON consultation_requests (preferred_date, preferred_time_slot);

CREATE TABLE crm_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    lead_source VARCHAR(80) NOT NULL,
    reference_type VARCHAR(80) NOT NULL,
    reference_id UUID NOT NULL,
    qualification_stage VARCHAR(60) NOT NULL DEFAULT 'INBOUND_NEW',
    metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_crm_leads_email ON crm_leads (LOWER(email));
