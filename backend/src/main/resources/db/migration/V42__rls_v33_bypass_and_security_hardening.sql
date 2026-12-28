-- Harmonize V33 AI Agent Factory tables with fail-closed app.rls_bypass semantics used in V35/V39/V40.

ALTER TABLE ai_gateway_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_gateway_policies FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_ai_gateway_policies ON ai_gateway_policies;
CREATE POLICY tenant_isolation_ai_gateway_policies ON ai_gateway_policies
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE agent_workflow_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_workflow_runs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_agent_workflow_runs ON agent_workflow_runs;
CREATE POLICY tenant_isolation_agent_workflow_runs ON agent_workflow_runs
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );

ALTER TABLE agent_workflow_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_workflow_steps FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_agent_workflow_steps ON agent_workflow_steps;
CREATE POLICY tenant_isolation_agent_workflow_steps ON agent_workflow_steps
    USING (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    )
    WITH CHECK (
        COALESCE(current_setting('app.rls_bypass', true), '') = 'true'
        OR (
            COALESCE(current_setting('app.current_org_id', true), '') <> ''
            AND organization_id::text = current_setting('app.current_org_id', true)
        )
    );
