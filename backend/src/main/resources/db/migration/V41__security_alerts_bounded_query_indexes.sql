-- Deterministic bounded security alert pagination and SQL aggregate count indexes.

CREATE INDEX IF NOT EXISTS idx_security_alerts_created_id_desc
    ON security_alerts (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_security_alerts_status_severity
    ON security_alerts (status, severity);

CREATE INDEX IF NOT EXISTS idx_security_alerts_org_created_id_desc
    ON security_alerts (organization_id, created_at DESC, id DESC)
    WHERE organization_id IS NOT NULL;
