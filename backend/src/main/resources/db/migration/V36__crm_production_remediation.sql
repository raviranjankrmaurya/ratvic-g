-- Phase 10: RATVIC CRM Production Remediation Schema (Resend delivery events,
-- Task reminders, Proposal line items/tax/approvals/share links)

ALTER TABLE email_deliveries
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS delayed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_event_type VARCHAR(80);

ALTER TABLE crm_tasks
    ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reminder_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE crm_proposals
    ADD COLUMN IF NOT EXISTS line_items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS subtotal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS tax_rate_pct NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN IF NOT EXISTS approved_by_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS share_token_hash VARCHAR(128),
    ADD COLUMN IF NOT EXISTS viewed_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_viewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMPTZ;

UPDATE crm_proposals
SET subtotal_amount = total_value_usd
WHERE subtotal_amount = 0.00 AND total_value_usd > 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_proposals_share_token
    ON crm_proposals (share_token_hash)
    WHERE share_token_hash IS NOT NULL;

ALTER TABLE crm_proposal_versions
    ADD COLUMN IF NOT EXISTS line_items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS subtotal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS tax_rate_pct NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
