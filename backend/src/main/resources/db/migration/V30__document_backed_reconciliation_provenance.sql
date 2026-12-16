ALTER TABLE reconciliation_runs
    ADD COLUMN purchase_order_document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
    ADD COLUMN invoice_document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
    ADD COLUMN purchase_order_storage_key VARCHAR(512),
    ADD COLUMN invoice_storage_key VARCHAR(512);

CREATE INDEX idx_reconciliation_runs_document_pair
    ON reconciliation_runs (organization_id, purchase_order_document_id, invoice_document_id)
    WHERE purchase_order_document_id IS NOT NULL AND invoice_document_id IS NOT NULL;

COMMENT ON COLUMN reconciliation_runs.purchase_order_storage_key IS
    'Storage key snapshot used for the deterministic reconciliation; retained for audit provenance.';
COMMENT ON COLUMN reconciliation_runs.invoice_storage_key IS
    'Storage key snapshot used for the deterministic reconciliation; retained for audit provenance.';
