// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.IntegrationEntity;
import in.ratvic.domain.OrganizationEntity;
import in.ratvic.domain.SecurityAlertEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.IntegrationRepository;
import in.ratvic.repository.OrganizationRepository;
import in.ratvic.repository.SecurityAlertRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.support.TransactionTemplate;

class PlatformSecurityRemediationIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrganizationRepository organizationRepository;

    @Autowired
    private IntegrationRepository integrationRepository;

    @Autowired
    private SecurityAlertRepository securityAlertRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private UserEntity ensureActiveUser(String email, String role) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail(email);
            u.setFullName(email.split("@")[0]);
            u.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
            u.setRole(role);
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            return userRepository.save(u);
        });
    }

    @Test
    void refreshTokenReuseRevokesFamilyAndDeduplicatesSecurityAlertsAndPropagatesCorrelationId() throws Exception {
        String email = "refresh-dedup@ratvic-remediation.example";
        ensureActiveUser(email, "MEMBER");

        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .header("X-Correlation-Id", "corr-test-refresh-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "StrongPass#2026"))))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Correlation-Id", "corr-test-refresh-01"))
                .andReturn();

        Cookie refresh1 = loginRes.getResponse().getCookie("ratvic_refresh");
        assertThat(refresh1).isNotNull();

        // Legitimate rotation -> yields refresh2
        MvcResult rot1 = mockMvc.perform(post("/api/v1/auth/refresh").cookie(refresh1))
                .andExpect(status().isOk())
                .andExpect(header().exists("X-Correlation-Id"))
                .andReturn();
        Cookie refresh2 = rot1.getResponse().getCookie("ratvic_refresh");
        assertThat(refresh2).isNotNull();
        assertThat(refresh2.getValue()).isNotEqualTo(refresh1.getValue());

        // Replay rotated refresh1 three times -> family revoked, and only ONE deduplicated OPEN alert created
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/v1/auth/refresh").cookie(refresh1))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_REUSED"));
        }

        // Subsequent use of refresh2 in the compromised family MUST also fail
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(refresh2))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_REUSED"));

        List<SecurityAlertEntity> reuseAlerts = securityAlertRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(a -> "REFRESH_TOKEN_REUSE_DETECTED".equals(a.getAlertType())
                        && email.equalsIgnoreCase(a.getActorEmail()))
                .toList();
        assertThat(reuseAlerts).hasSize(1);
        assertThat(reuseAlerts.get(0).getOccurrenceCount()).isEqualTo(4);
        assertThat(reuseAlerts.get(0).getStatus()).isEqualTo("OPEN");
    }

    @Test
    void roleChangeImmediatelyRevokesRefreshSessions() throws Exception {
        UserEntity target = ensureActiveUser("role-revoke@ratvic-remediation.example", "MEMBER");
        UserEntity admin = ensureActiveUser("role-admin@ratvic-remediation.example", "ADMIN");
        Cookie adminAccess = new Cookie("ratvic_access", jwtService.generateAccessToken(admin));

        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", target.getEmail(),
                                "password", "StrongPass#2026"))))
                .andExpect(status().isOk())
                .andReturn();
        Cookie targetRefresh = loginRes.getResponse().getCookie("ratvic_refresh");
        assertThat(targetRefresh).isNotNull();

        mockMvc.perform(patch("/api/v1/admin/users/" + target.getId())
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "role", "CRM_MANAGER",
                                "reason", "Promoted to revenue ops lead"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("CRM_MANAGER"));

        // Existing refresh token MUST be revoked immediately upon role change
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(targetRefresh))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_REUSED"));
    }

    @Test
    void failClosedForceRlsAppliedAcrossTenantTables() {
        List<String> migration35 = jdbcTemplate.queryForList(
                "SELECT version FROM flyway_schema_history WHERE success = true AND version = '35'",
                String.class);
        assertThat(migration35).containsExactly("35");

        for (String table : List.of(
                "ai_agents",
                "automations",
                "integrations",
                "documents",
                "reconciliation_runs",
                "document_structured_extraction_jobs",
                "document_structured_extraction_results",
                "audit_logs")) {
            Boolean rls = jdbcTemplate.queryForObject(
                    "SELECT relrowsecurity FROM pg_class WHERE oid = ?::regclass", Boolean.class, table);
            Boolean forced = jdbcTemplate.queryForObject(
                    "SELECT relforcerowsecurity FROM pg_class WHERE oid = ?::regclass", Boolean.class, table);
            assertThat(rls).as("RLS enabled on %s", table).isTrue();
            assertThat(forced).as("FORCE RLS enabled on %s", table).isTrue();
        }

        // Seed one organization + agent using bypass, then assert an un-scoped query sees 0 rows
        UUID orgId = UUID.randomUUID();
        OrganizationEntity org = new OrganizationEntity();
        org.setName("RLS Isolation Probe Corp");
        org.setSlug("rls-probe-" + orgId.toString().substring(0, 6));
        org = organizationRepository.save(org);
        final UUID createdOrgId = org.getId();

        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)",
                    String.class, createdOrgId.toString());
            jdbcTemplate.update(
                    "INSERT INTO ai_agents (organization_id, name, purpose) VALUES (?, 'RLS Probe Agent', 'Verify isolation')",
                    createdOrgId);
        });

        Integer unscopedCount = transactionTemplate.execute(status -> {
            jdbcTemplate.execute("""
                    DO $$
                    BEGIN
                        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ratvic_rls_probe') THEN
                            CREATE ROLE ratvic_rls_probe NOLOGIN NOBYPASSRLS;
                        END IF;
                    END $$;
                    """);
            jdbcTemplate.execute("GRANT USAGE ON SCHEMA public TO ratvic_rls_probe");
            jdbcTemplate.execute("GRANT SELECT ON ai_agents TO ratvic_rls_probe");
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', '', true)", String.class);
            jdbcTemplate.execute("SET LOCAL ROLE ratvic_rls_probe");
            Integer withoutTenant = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM ai_agents", Integer.class);
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)",
                    String.class, createdOrgId.toString());
            Integer withTenant = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM ai_agents", Integer.class);
            assertThat(withTenant).isEqualTo(1);
            return withoutTenant;
        });
        assertThat(unscopedCount).isZero();
    }

    @Test
    void erpIntegrationTruthfulVerificationConfigHistoryAgentsReadinessDuplicatesAndProjectHealth() throws Exception {
        UserEntity member = ensureActiveUser("ops-member@ratvic-remediation.example", "MEMBER");
        UserEntity admin = ensureActiveUser("ops-admin@ratvic-remediation.example", "ADMIN");
        Cookie memberAccess = new Cookie("ratvic_access", jwtService.generateAccessToken(member));
        Cookie adminAccess = new Cookie("ratvic_access", jwtService.generateAccessToken(admin));

        // 1. Customer creates integration -> must start NOT_CONNECTED & UNVERIFIED
        MvcResult intRes = mockMvc.perform(post("/api/v1/app/integrations")
                        .cookie(memberAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "provider", "NetSuite REST",
                                "category", "ERP"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("NOT_CONNECTED"))
                .andExpect(jsonPath("$.verificationStatus").value("UNVERIFIED"))
                .andReturn();
        UUID integrationId = UUID.fromString(objectMapper.readTree(intRes.getResponse().getContentAsString()).get("id").asText());

        // Admin cannot mark unverified connector CONNECTED without endpointUrl and secretRef
        mockMvc.perform(patch("/api/v1/admin/integrations/" + integrationId + "/status")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "CONNECTED"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INTEGRATION_NOT_VERIFIED"));

        // Verify fails cleanly -> records retryCount & FAILED state
        mockMvc.perform(post("/api/v1/admin/integrations/" + integrationId + "/verify")
                        .cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ERROR"))
                .andExpect(jsonPath("$.verificationStatus").value("FAILED"))
                .andExpect(jsonPath("$.retryCount").value(1));

        // Supply endpoint + secretRef and verify -> becomes CONNECTED / VERIFIED
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
            IntegrationEntity entity = integrationRepository.findById(integrationId).orElseThrow();
            entity.setEndpointUrl("https://erp.example.com/api/v2");
            entity.setSecretRef("vault://prod/erp/netsuite");
            integrationRepository.save(entity);
        });
        mockMvc.perform(post("/api/v1/admin/integrations/" + integrationId + "/verify")
                        .cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONNECTED"))
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.retryCount").value(0));

        // 2. Agent readiness includes operationalReadiness & readinessReasons
        mockMvc.perform(get("/api/v1/app/agents").cookie(memberAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].operationalReadiness").exists())
                .andExpect(jsonPath("$[0].readinessReasons").isArray());

        mockMvc.perform(get("/api/v1/admin/agents").cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].operationalReadiness").exists());

        // 3. System configuration history is non-empty from baseline & exposes AI probes
        mockMvc.perform(get("/api/v1/admin/system-config").cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.changeHistory.length()").value(org.hamcrest.Matchers.greaterThan(0)))
                .andExpect(jsonPath("$.healthChecks[?(@.serviceName == 'DOCLING_DOCUMENT_WORKER')]").exists())
                .andExpect(jsonPath("$.healthChecks[?(@.serviceName == 'LANGGRAPH_AGENT_ORCHESTRATOR')]").exists());

        // 4. Billing rejects nonexistent productCode
        mockMvc.perform(post("/api/v1/admin/billing")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "organizationName", "Apex Billing Test",
                                "productCode", "nonexistent-sku",
                                "monthlyUsd", 1500.00))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PRODUCT_NOT_FOUND"));

        // 5. Non-destructive duplicate organization cluster detection
        mockMvc.perform(post("/api/v1/admin/organizations")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Bharat Steel Works"))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/v1/admin/organizations")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Bharat Steel Works"))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/admin/organizations/duplicates").cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicateClusterCount").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        // 6. Delivery project computes overdue milestones & health telemetry
        MvcResult projRes = mockMvc.perform(post("/api/v1/admin/projects")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "organizationName", "Bharat Steel Works",
                                "name", "ERP Cutover",
                                "phase", "INTEGRATION",
                                "status", "ON_TRACK"))))
                .andExpect(status().isCreated())
                .andReturn();
        String projectId = objectMapper.readTree(projRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/admin/projects/" + projectId + "/milestones")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "SAP IDoc Schema Sign-Off",
                                "dueDate", LocalDate.now().minusDays(3).toString(),
                                "status", "IN_PROGRESS"))))
                .andExpect(status().isCreated());

        MvcResult projsRes = mockMvc.perform(get("/api/v1/admin/projects").cookie(adminAccess))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode foundProj = null;
        for (JsonNode p : objectMapper.readTree(projsRes.getResponse().getContentAsString())) {
            if (projectId.equals(p.get("id").asText())) {
                foundProj = p;
                break;
            }
        }
        assertThat(foundProj).isNotNull();
        assertThat(foundProj.get("overdueMilestones").asInt()).isEqualTo(1);
        assertThat(foundProj.get("computedHealth").asText()).isEqualTo("AT_RISK");

        // 7. Fail-closed webhook signature & SSRF/RBAC hardening
        mockMvc.perform(post("/api/v1/webhooks/resend")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"email.delivered\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_WEBHOOK_SIGNATURE"));

        mockMvc.perform(get("/api/v1/admin/ai-usage").cookie(memberAccess))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/app/integrations")
                        .cookie(memberAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"provider\":\"SSRF CGNAT\",\"endpointUrl\":\"http://100.64.0.1/webhook\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSAFE_EXTERNAL_URL"));

        mockMvc.perform(post("/api/v1/app/integrations")
                        .cookie(memberAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"provider\":\"SSRF ULA\",\"endpointUrl\":\"http://[fd00:ec2::254]/latest\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSAFE_EXTERNAL_URL"));
    }
}
