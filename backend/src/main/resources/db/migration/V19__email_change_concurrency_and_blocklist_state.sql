-- 1. Enforce at most one active pending email-change / remediation request per user
WITH ranked_active AS (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC) AS rn
    FROM email_change_requests
    WHERE used_at IS NULL
)
UPDATE email_change_requests
SET used_at = NOW()
WHERE id IN (SELECT id FROM ranked_active WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS uq_email_change_active_user
    ON email_change_requests (user_id)
    WHERE used_at IS NULL;

-- 2. Seed allowlist override and persisted blocklist refresh state keys
INSERT INTO system_configurations (
    config_key,
    config_value,
    category,
    description,
    updated_by_email,
    data_type,
    default_value,
    allowed_range,
    environment
) VALUES (
    'disposable_email_domain_allowlist',
    '',
    'SECURITY',
    'Comma-separated domain allowlist overriding disposable-email blocks without code changes.',
    'system@ratvic.in',
    'STRING',
    '',
    'comma-separated hostnames',
    'ALL'
), (
    'disposable_blocklist_last_refreshed_at',
    '',
    'SECURITY',
    'ISO-8601 timestamp of the latest successful disposable-domain blocklist refresh.',
    'system@ratvic.in',
    'STRING',
    '',
    'ISO-8601 timestamp',
    'ALL'
), (
    'disposable_blocklist_last_refresh_status',
    'BUNDLED_READY',
    'SECURITY',
    'Latest disposable-domain blocklist refresh outcome status.',
    'system@ratvic.in',
    'STRING',
    'BUNDLED_READY',
    'BUNDLED_READY|UPDATED|FETCH_ERROR_FALLBACK|INSUFFICIENT_DOMAINS_FALLBACK',
    'ALL'
)
ON CONFLICT (config_key) DO NOTHING;
