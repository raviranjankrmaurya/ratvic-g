ALTER TABLE documents
    ADD COLUMN tax_total NUMERIC(16, 2) NOT NULL DEFAULT 0.00
        CHECK (tax_total >= 0);

COMMENT ON COLUMN documents.tax_total IS
    'Tax total explicitly confirmed by a human reviewer; not inferred from AI output during reconciliation.';
