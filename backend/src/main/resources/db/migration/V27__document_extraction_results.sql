CREATE TABLE IF NOT EXISTS document_extraction_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    storage_key VARCHAR(512) NOT NULL,
    page_count INTEGER NOT NULL CHECK (page_count > 0),
    extracted_text TEXT NOT NULL,
    text_truncated BOOLEAN NOT NULL DEFAULT FALSE,
    extraction_engine VARCHAR(40) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_extraction_result_version
        UNIQUE (organization_id, document_id, storage_key)
);

CREATE INDEX IF NOT EXISTS idx_document_extraction_results_org_document
    ON document_extraction_results (organization_id, document_id, created_at DESC);

COMMENT ON TABLE document_extraction_results IS
    'Private, tenant-scoped extracted document text. Never expose this table through generic document DTOs or public APIs.';
