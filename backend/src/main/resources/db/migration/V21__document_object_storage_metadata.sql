-- Record where document bytes live. Existing rows remain LEGACY_DB and keep their BYTEA payload.
ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS storage_provider VARCHAR(40) NOT NULL DEFAULT 'LEGACY_DB';

ALTER TABLE documents
    ADD CONSTRAINT chk_documents_storage_provider
    CHECK (storage_provider IN ('LEGACY_DB', 'NEON_OBJECT_STORAGE'));

CREATE INDEX IF NOT EXISTS idx_documents_storage_provider_org
    ON documents (organization_id, storage_provider);
