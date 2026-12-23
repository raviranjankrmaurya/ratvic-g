-- Extend infrastructure_health_checks for accurate deployment/configuration diagnostics
-- and add gateway usage telemetry columns for rate/spend-limit enforcement.

ALTER TABLE infrastructure_health_checks
    ADD COLUMN IF NOT EXISTS configuration_status VARCHAR(48),
    ADD COLUMN IF NOT EXISTS deployment_mode VARCHAR(48),
    ADD COLUMN IF NOT EXISTS details_json JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE ai_usage_events
    ADD COLUMN IF NOT EXISTS estimated_cost_usd NUMERIC(12, 6),
    ADD COLUMN IF NOT EXISTS gateway_route VARCHAR(32),
    ADD COLUMN IF NOT EXISTS fallback_used BOOLEAN NOT NULL DEFAULT FALSE;
