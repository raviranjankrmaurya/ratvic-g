CREATE TABLE document_structured_extraction_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    storage_key VARCHAR(512) NOT NULL,
    extraction_result_id UUID NOT NULL REFERENCES document_extraction_results(id) ON DELETE CASCADE,
    status VARCHAR(24) NOT NULL DEFAULT 'QUEUED'
        CHECK (status IN ('QUEUED', 'RUNNING', 'RETRY', 'SUCCEEDED', 'DEAD_LETTER', 'BLOCKED')),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 5),
    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lease_owner VARCHAR(120),
    lease_expires_at TIMESTAMPTZ,
    last_error VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_structured_job_version UNIQUE (organization_id, document_id, storage_key)
);
CREATE INDEX idx_document_structured_jobs_claim
    ON document_structured_extraction_jobs (status, available_at, created_at);
CREATE TABLE document_structured_extraction_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    storage_key VARCHAR(512) NOT NULL,
    extraction_result_id UUID NOT NULL REFERENCES document_extraction_results(id) ON DELETE CASCADE,
    candidate_json JSONB NOT NULL,
    provider VARCHAR(40) NOT NULL,
    model_id VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_structured_result_version UNIQUE (organization_id, document_id, storage_key)
);
CREATE INDEX idx_document_structured_results_org_document
    ON document_structured_extraction_results (organization_id, document_id, created_at DESC);
ALTER TABLE document_structured_extraction_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_structured_extraction_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_document_structured_jobs ON document_structured_extraction_jobs
    USING (COALESCE(current_setting('app.current_org_id', true), '') = ''
           OR organization_id::text = current_setting('app.current_org_id', true))
    WITH CHECK (COALESCE(current_setting('app.current_org_id', true), '') = ''
           OR organization_id::text = current_setting('app.current_org_id', true));
CREATE POLICY tenant_isolation_document_structured_results ON document_structured_extraction_results
    USING (COALESCE(current_setting('app.current_org_id', true), '') = ''
           OR organization_id::text = current_setting('app.current_org_id', true))
    WITH CHECK (COALESCE(current_setting('app.current_org_id', true), '') = ''
           OR organization_id::text = current_setting('app.current_org_id', true));
COMMENT ON TABLE document_structured_extraction_results IS
    'AI-generated invoice/PO field candidates with source evidence. Candidates are not verified facts and must not update canonical documents until human approval.';
