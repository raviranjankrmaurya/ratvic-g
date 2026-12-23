// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AgentOrchestratorClient;
import in.ratvic.service.DoclingClient;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class AgentFactoryHardeningIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void agentFactoryMigrationsEnableForceRlsAndCreateResumeOutbox() {
        List<String> versions = jdbcTemplate.queryForList(
                "select version from flyway_schema_history where success = true and version in ('33','34') order by installed_rank",
                String.class);
        assertThat(versions).containsExactly("33", "34");

        for (String table : List.of(
                "ai_gateway_policies",
                "agent_workflow_runs",
                "agent_workflow_steps",
                "agent_workflow_resume_outbox")) {
            Boolean rlsEnabled = jdbcTemplate.queryForObject(
                    "select relrowsecurity from pg_class where oid = ?::regclass", Boolean.class, table);
            Boolean rlsForced = jdbcTemplate.queryForObject(
                    "select relforcerowsecurity from pg_class where oid = ?::regclass", Boolean.class, table);
            assertThat(rlsEnabled).as("RLS enabled on %s", table).isTrue();
            assertThat(rlsForced).as("FORCE RLS enabled on %s", table).isTrue();
        }
    }

    @Test
    void failClosedInternalSecretRequiredWhenClientsAreEnabled() {
        RatvicProperties props = new RatvicProperties();
        props.getDocling().setEnabled(true);
        props.getDocling().setBaseUrl("http://docling-worker:8091");
        props.getDocling().setInternalSecret("");

        DoclingClient docling = new DoclingClient(props);
        assertThatThrownBy(() -> docling.extract(
                UUID.randomUUID(), UUID.randomUUID(), "inv.pdf", "application/pdf", "%PDF-1.4 test".getBytes()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("RATVIC_DOCLING_INTERNAL_SECRET");

        props.getAgentOrchestrator().setEnabled(true);
        props.getAgentOrchestrator().setBaseUrl("http://agent-orchestrator:8092");
        props.getAgentOrchestrator().setInternalSecret("   ");

        AgentOrchestratorClient orchestrator = new AgentOrchestratorClient(props);
        assertThatThrownBy(() -> orchestrator.runReconciliationWorkflow(Map.of("workflowRunId", "wf-1")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("RATVIC_AGENT_ORCHESTRATOR_SECRET");
        assertThatThrownBy(() -> orchestrator.resumeReconciliationWorkflow(Map.of("workflowRunId", "wf-1")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("RATVIC_AGENT_ORCHESTRATOR_SECRET");
    }
}
