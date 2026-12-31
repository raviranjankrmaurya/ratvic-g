-- Security, TOTP Key Versioning, Recovery Code Pepper Versioning,
-- Ephemeral Challenge Cleanup Indexing, and Welcome Email Outbox Lease Columns.

ALTER TABLE user_totp_recovery_codes
    ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 0;

ALTER TABLE welcome_email_outbox
    ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS locked_by VARCHAR(120);

CREATE INDEX IF NOT EXISTS idx_totp_login_challenges_expired_unconsumed
    ON totp_login_challenges (expires_at)
    WHERE used_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_totp_login_challenges_consumed_at
    ON totp_login_challenges (used_at)
    WHERE used_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_welcome_email_outbox_stale_sending
    ON welcome_email_outbox (status, locked_at)
    WHERE status = 'SENDING';
