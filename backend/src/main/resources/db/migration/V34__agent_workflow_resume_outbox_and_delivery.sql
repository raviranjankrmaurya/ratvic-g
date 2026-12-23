-- Track explicit human-decision resume lifecycle and add a durable transactional outbox
-- for safe LangGraph resume recovery across service restarts or transient outages.

ALTER TABLE agent_workflow_runs
    DROP CONSTRAINT IF EXISTS agent_workflow_runs_status_check;

ALTER TABLE agent_workflow_runs
    ADD CONSTRAINT chk_agent_workflow_runs_status
    CHECK (status IN (
        'QUEUED',
        'RUNNING',
        'AWAITING_HUMAN_APPROVAL',
        'RESUME_PENDING',
        'RESUME_FAILED',
        'COMPLETED',
        'FAILED',
        'CANCELLED',
        'BLOCKED_POLICY'
    ));

ALTER TABLE agent_workflow_runs
    ADD COLUMN IF NOT EXISTS resume_status VARCHAR(32) NOT NULL DEFAULT 'NOT_REQUIRED'
        CHECK (resume_status IN (
            'NOT_REQUIRED',
            'HUMAN_DECISION_PERSISTED',
            'RESUME_PENDING',
            'RESUME_SUCCEEDED',
            'RESUME_FAILED'
        )),
    ADD COLUMN IF NOT EXISTS resume_attempts INTEGER NOT NULL DEFAULT 0 CHECK (resume_attempts >= 0),
    ADD COLUMN IF NOT EXISTS resume_last_error VARCHAR(1000),
    ADD COLUMN IF NOT EXISTS resume_dispatched_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS resume_next_attempt_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS agent_workflow_resume_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    workflow_run_id UUID NOT NULL UNIQUE REFERENCES agent_workflow_runs(id) ON DELETE CASCADE,
    reconciliation_run_id UUID NOT NULL REFERENCES reconciliation_runs(id) ON DELETE CASCADE,
    decision VARCHAR(32) NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
    notes TEXT,
    reviewer_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'FAILED', 'COMPLETED', 'DEAD_LETTER')),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_error VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_workflow_resume_outbox_poll
    ON agent_workflow_resume_outbox (status, next_attempt_at, created_at)
    WHERE status IN ('PENDING', 'FAILED');

ALTER TABLE agent_workflow_resume_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_workflow_resume_outbox FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_agent_workflow_resume_outbox ON agent_workflow_resume_outbox;
CREATE POLICY tenant_isolation_agent_workflow_resume_outbox ON agent_workflow_resume_outbox
    USING (
        COALESCE(current_setting('app.current_org_id', true), '') <> ''
        AND organization_id::text = current_setting('app.current_org_id', true)
    )
    WITH CHECK (
        COALESCE(current_setting('app.current_org_id', true), '') <> ''
        AND organization_id::text = current_setting('app.current_org_id', true)
    );
