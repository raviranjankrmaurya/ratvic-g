-- RFC 6238 TOTP Two-Factor Authentication schema: encrypted secrets, pending setup state,
-- strictly increasing replay time-step protection, hashed single-use recovery codes, and ephemeral login challenges.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS totp_secret_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS totp_pending_secret_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS totp_pending_created_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS totp_enabled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS totp_last_verified_step BIGINT,
    ADD COLUMN IF NOT EXISTS totp_failed_attempts INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS totp_locked_until TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS user_totp_recovery_codes (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash VARCHAR(128) NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_totp_recovery_codes_user_active
    ON user_totp_recovery_codes (user_id, used_at, created_at);

CREATE TABLE IF NOT EXISTS totp_login_challenges (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    login_method VARCHAR(32) NOT NULL DEFAULT 'PASSWORD',
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_totp_login_challenges_user_active
    ON totp_login_challenges (user_id, used_at, expires_at DESC);
