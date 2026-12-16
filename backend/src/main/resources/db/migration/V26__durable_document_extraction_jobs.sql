CREATE TABLE IF NOT EXISTS document_extraction_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    storage_key VARCHAR(512) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lease_owner VARCHAR(120),
    lease_expires_at TIMESTAMPTZ,
    last_error VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_document_extraction_job_status
        CHECK (status IN ('QUEUED', 'RUNNING', 'RETRY', 'SUCCEEDED', 'DEAD_LETTER', 'BLOCKED')),
    CONSTRAINT chk_document_extraction_attempts
        CHECK (attempt_count >= 0 AND max_attempts BETWEEN 1 AND 20)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_document_extraction_job_version
    ON document_extraction_jobs (organization_id, document_id, storage_key);

CREATE INDEX IF NOT EXISTS idx_document_extraction_jobs_claim
    ON document_extraction_jobs (status, available_at, created_at)
    WHERE status IN ('QUEUED', 'RETRY');

CREATE INDEX IF NOT EXISTS idx_document_extraction_jobs_org_status
    ON document_extraction_jobs (organization_id, status, created_at DESC);

COMMENT ON TABLE document_extraction_jobs IS
    'Durable tenant-scoped extraction work queue. Workers must claim with leases and re-check malware scan state before reading bytes.';