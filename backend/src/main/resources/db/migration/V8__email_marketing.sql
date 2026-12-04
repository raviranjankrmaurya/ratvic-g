CREATE TABLE email_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(180) NOT NULL,
    subject VARCHAR(220) NOT NULL,
    html_body TEXT NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'PRODUCT_UPDATE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audience_segments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(180) NOT NULL,
    filter_description VARCHAR(320) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE email_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    subject VARCHAR(220) NOT NULL,
    html_body TEXT NOT NULL,
    template_id UUID REFERENCES email_templates(id) ON DELETE SET NULL,
    segment_id UUID REFERENCES audience_segments(id) ON DELETE SET NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
    scheduled_for TIMESTAMPTZ,
    sent_count INTEGER NOT NULL DEFAULT 0,
    delivered_count INTEGER NOT NULL DEFAULT 0,
    bounced_count INTEGER NOT NULL DEFAULT 0,
    unsubscribed_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE email_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES email_campaigns(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    recipient_email VARCHAR(255) NOT NULL,
    status VARCHAR(40) NOT NULL,
    provider_message_id VARCHAR(160),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE email_suppressions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    reason VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO email_templates (name, subject, html_body, category) VALUES
('Quarterly Architecture Brief', 'RATVIC Engineering Note: Deterministic Verification in ERP Workflows', '<div style="font-family:Inter,sans-serif;background:#0B0F14;color:#E8EDF2;padding:24px;border:1px solid #26313B;"><h2 style="color:#3DDC97;">RATVIC Architecture Brief</h2><p style="color:#94A3B8;">Explore our latest Rust decimal reconciliation engine and governance controls.</p><p><a href="https://ratvic.in/solutions/invoice-po-reconciliation" style="color:#3DDC97;">Inspect Solution</a></p></div>', 'ARCHITECTURE');

INSERT INTO audience_segments (name, filter_description) VALUES
('Consented Manufacturing & Supply Chain Contacts', 'Contacts with marketing_consent = TRUE and suppressed = FALSE');

INSERT INTO email_campaigns (name, subject, html_body, status, sent_count, delivered_count) VALUES
('Q4 Deterministic Automation Briefing', 'RATVIC Q4: Deterministic PO & Invoice Verification', '<div style="font-family:Inter,sans-serif;background:#0B0F14;color:#E8EDF2;padding:24px;"><h2>RATVIC Engineering Update</h2><p>Read the latest case study on deterministic AP controls.</p></div>', 'DRAFT', 0, 0);
