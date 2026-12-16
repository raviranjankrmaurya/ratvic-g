-- Organization billing profile fields. Forward-only migration.
ALTER TABLE organizations
    ADD COLUMN IF NOT EXISTS gstin VARCHAR(15),
    ADD COLUMN IF NOT EXISTS billing_address VARCHAR(1000);

ALTER TABLE organizations
    ADD CONSTRAINT chk_organizations_gstin_format
    CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');
