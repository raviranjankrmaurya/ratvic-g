-- Documents are archived rather than physically deleted. File bytes and metadata remain retained.
ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_by_user_id UUID,
    ADD COLUMN IF NOT EXISTS deleted_reason VARCHAR(500);

CREATE INDEX IF NOT EXISTS idx_documents_active_org_created
    ON documents (organization_id, created_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_deleted_org_deleted_at
    ON documents (organization_id, deleted_at DESC)
    WHERE deleted_at IS NOT NULL;
