ALTER TABLE document_structured_extraction_results
    ADD COLUMN review_status VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (review_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    ADD COLUMN reviewed_by UUID REFERENCES users(id),
    ADD COLUMN reviewed_at TIMESTAMPTZ,
    ADD COLUMN reviewed_candidate_json JSONB;

CREATE INDEX idx_structured_results_pending_review
    ON document_structured_extraction_results (organization_id, review_status, created_at DESC);

COMMENT ON COLUMN document_structured_extraction_results.reviewed_candidate_json IS
    'Human-confirmed field values. Never populated by the extraction worker; only the explicit human approval endpoint may write it.';
