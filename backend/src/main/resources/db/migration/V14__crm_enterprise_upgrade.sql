-- Phase 8: Enterprise CRM & Revenue Operations schema upgrade (additive, non-destructive)

-- 1. Leads enrichment + conversion tracking + qualification history
ALTER TABLE crm_leads
    ADD COLUMN IF NOT EXISTS phone VARCHAR(40),
    ADD COLUMN IF NOT EXISTS job_title VARCHAR(160),
    ADD COLUMN IF NOT EXISTS industry VARCHAR(120),
    ADD COLUMN IF NOT EXISTS country VARCHAR(80),
    ADD COLUMN IF NOT EXISTS city VARCHAR(80),
    ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS next_followup_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS estimated_value_usd NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS converted_contact_id UUID,
    ADD COLUMN IF NOT EXISTS converted_company_id UUID,
    ADD COLUMN IF NOT EXISTS converted_deal_id UUID,
    ADD COLUMN IF NOT EXISTS converted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_crm_leads_stage ON crm_leads (qualification_stage, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_leads_email ON crm_leads (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_crm_leads_owner ON crm_leads (LOWER(owner_email));

CREATE TABLE IF NOT EXISTS crm_lead_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
    from_stage VARCHAR(60),
    to_stage VARCHAR(60) NOT NULL,
    changed_by_email VARCHAR(255) NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crm_lead_history_lead ON crm_lead_status_history (lead_id, created_at DESC);

-- 2. Companies / Accounts enrichment
ALTER TABLE crm_companies
    ADD COLUMN IF NOT EXISTS relationship_status VARCHAR(40) NOT NULL DEFAULT 'PROSPECT',
    ADD COLUMN IF NOT EXISTS website VARCHAR(255),
    ADD COLUMN IF NOT EXISTS business_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS phone VARCHAR(40),
    ADD COLUMN IF NOT EXISTS address TEXT,
    ADD COLUMN IF NOT EXISTS tax_id VARCHAR(80),
    ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_crm_companies_name ON crm_companies (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_crm_companies_domain ON crm_companies (LOWER(domain));

-- 3. Contacts enrichment + immutable consent audit history
ALTER TABLE crm_contacts
    ADD COLUMN IF NOT EXISTS country VARCHAR(80),
    ADD COLUMN IF NOT EXISTS city VARCHAR(80),
    ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS lifecycle_stage VARCHAR(40) NOT NULL DEFAULT 'LEAD',
    ADD COLUMN IF NOT EXISTS consent_status VARCHAR(40) NOT NULL DEFAULT 'NOT_CONSENTED',
    ADD COLUMN IF NOT EXISTS consent_withdrawn_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS consent_policy_version VARCHAR(60),
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE crm_contacts
SET consent_status = CASE
    WHEN marketing_consent = TRUE THEN 'CONSENTED'
    ELSE 'NOT_CONSENTED'
END
WHERE consent_status = 'NOT_CONSENTED';

CREATE INDEX IF NOT EXISTS idx_crm_contacts_company ON crm_contacts (company_id);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_eligible ON crm_contacts (marketing_consent, suppressed);

CREATE TABLE IF NOT EXISTS crm_contact_consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contact_id UUID NOT NULL REFERENCES crm_contacts(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    action VARCHAR(40) NOT NULL,
    consent_source VARCHAR(120),
    policy_version VARCHAR(60),
    actor_email VARCHAR(255),
    ip_address VARCHAR(64),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crm_consent_records_contact ON crm_contact_consent_records (contact_id, created_at DESC);

-- 4. Deals enrichment + pipeline stage history
ALTER TABLE crm_deals
    ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    ADD COLUMN IF NOT EXISTS probability INTEGER NOT NULL DEFAULT 20,
    ADD COLUMN IF NOT EXISTS lost_reason VARCHAR(200),
    ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE crm_deals
SET probability = CASE stage
    WHEN 'DISCOVERY' THEN 20
    WHEN 'ARCHITECTURE_REVIEW' THEN 40
    WHEN 'PROPOSAL' THEN 60
    WHEN 'NEGOTIATION' THEN 80
    WHEN 'CLOSED_WON' THEN 100
    WHEN 'CLOSED_LOST' THEN 0
    ELSE 20
END;

CREATE INDEX IF NOT EXISTS idx_crm_deals_stage ON crm_deals (stage, archived, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_deals_company ON crm_deals (company_id);

CREATE TABLE IF NOT EXISTS crm_deal_stage_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id UUID NOT NULL REFERENCES crm_deals(id) ON DELETE CASCADE,
    from_stage VARCHAR(60),
    to_stage VARCHAR(60) NOT NULL,
    changed_by_email VARCHAR(255) NOT NULL,
    lost_reason VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crm_deal_history_deal ON crm_deal_stage_history (deal_id, created_at DESC);

-- 5. Tasks & Activities relational linkage
ALTER TABLE crm_tasks
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN IF NOT EXISTS related_id UUID,
    ADD COLUMN IF NOT EXISTS related_label VARCHAR(200),
    ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_crm_tasks_status_due ON crm_tasks (status, due_date);
CREATE INDEX IF NOT EXISTS idx_crm_tasks_related ON crm_tasks (related_id);

ALTER TABLE crm_activities
    ADD COLUMN IF NOT EXISTS related_type VARCHAR(60),
    ADD COLUMN IF NOT EXISTS related_label VARCHAR(200),
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS outcome VARCHAR(120),
    ADD COLUMN IF NOT EXISTS metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_crm_activities_related ON crm_activities (related_id, created_at DESC);

-- 6. Proposals enrichment + immutable version history
ALTER TABLE crm_proposals
    ADD COLUMN IF NOT EXISTS proposal_number VARCHAR(40),
    ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES crm_companies(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'USD',
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS valid_until DATE,
    ADD COLUMN IF NOT EXISTS scope_summary TEXT,
    ADD COLUMN IF NOT EXISTS deliverables TEXT,
    ADD COLUMN IF NOT EXISTS payment_terms TEXT,
    ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rejected_reason TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS crm_proposal_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    proposal_id UUID NOT NULL REFERENCES crm_proposals(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    title VARCHAR(200) NOT NULL,
    total_value_usd NUMERIC(14,2) NOT NULL,
    scope_summary TEXT,
    deliverables TEXT,
    payment_terms TEXT,
    created_by_email VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crm_proposal_versions_prop ON crm_proposal_versions (proposal_id, version DESC);

-- 7. Email Marketing, Audience Rules & Resend Webhook Idempotency
ALTER TABLE email_templates
    ADD COLUMN IF NOT EXISTS plain_text_body TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE audience_segments
    ADD COLUMN IF NOT EXISTS criteria_json JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE email_campaigns
    ADD COLUMN IF NOT EXISTS plain_text_body TEXT,
    ADD COLUMN IF NOT EXISTS from_name VARCHAR(160),
    ADD COLUMN IF NOT EXISTS reply_to VARCHAR(255),
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS complained_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS failed_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS suppressed_skipped_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE email_deliveries
    ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS bounced_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS complained_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_email_deliveries_provider ON email_deliveries (provider_message_id);

CREATE TABLE IF NOT EXISTS email_delivery_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    svix_id VARCHAR(160) UNIQUE,
    provider_message_id VARCHAR(160),
    event_type VARCHAR(80) NOT NULL,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_email_delivery_events_msg ON email_delivery_events (provider_message_id, processed_at DESC);
