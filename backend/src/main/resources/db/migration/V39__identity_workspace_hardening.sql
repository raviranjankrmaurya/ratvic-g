-- Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.
-- Additive migration V39: Identity profile completeness, idempotent default workspace guarantee,
-- organization branding & lifecycle timestamps, and verified OAuth account linking metadata.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS display_name VARCHAR(120),
    ADD COLUMN IF NOT EXISTS phone_number VARCHAR(40),
    ADD COLUMN IF NOT EXISTS timezone VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata',
    ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(16) NOT NULL DEFAULT 'en',
    ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deletion_scheduled_for TIMESTAMPTZ;

ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS description VARCHAR(1000),
    ADD COLUMN IF NOT EXISTS business_phone VARCHAR(40),
    ADD COLUMN IF NOT EXISTS logo_url VARCHAR(512),
    ADD COLUMN IF NOT EXISTS logo_icon VARCHAR(64),
    ADD COLUMN IF NOT EXISTS is_default_personal BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- Safe non-destructive backfill of owner_user_id from earliest OWNER membership
WITH earliest_owner AS (
    SELECT DISTINCT ON (organization_id) organization_id, user_id
    FROM organization_members
    WHERE member_role = 'OWNER'
    ORDER BY organization_id, created_at ASC
)
UPDATE organizations o
SET owner_user_id = eo.user_id
FROM earliest_owner eo
WHERE o.id = eo.organization_id
  AND o.owner_user_id IS NULL;

-- Database-level guarantee: a single user can have at most ONE auto-provisioned default personal workspace
CREATE UNIQUE INDEX IF NOT EXISTS uk_organizations_single_default_per_owner
    ON organizations (owner_user_id)
    WHERE is_default_personal = TRUE;

CREATE INDEX IF NOT EXISTS idx_organizations_owner_status
    ON organizations (owner_user_id, status);

ALTER TABLE oauth_accounts
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

UPDATE oauth_accounts
SET verified_at = COALESCE(verified_at, created_at)
WHERE verified_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_oauth_accounts_user_provider
    ON oauth_accounts (user_id, provider);
