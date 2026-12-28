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
import jakarta.persistence.EntityManagerFactory;
import jakarta.servlet.http.Cookie;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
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

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Autowired
    private in.ratvic.service.CustomerWorkspaceOperationsService workspaceOperationsService;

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

        List<SecurityAlertEntity> reuseAlerts = securityAlertRepository
                .findAllByOrderByCreatedAtDescIdDesc(org.springframework.data.domain.PageRequest.of(0, 50))
                .getContent()
                .stream()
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
        Long suppressionsBefore = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM email_suppressions", Long.class);
        for (String webhookPath : List.of("/api/v1/webhooks/resend", "/api/v1/public/resend-webhook")) {
            mockMvc.perform(post(webhookPath)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"type\":\"email.bounced\",\"data\":{\"email_id\":\"msg-unsigned\"}}"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_WEBHOOK_SIGNATURE"));

            // Even with forged svix headers while RESEND_WEBHOOK_SECRET is blank -> fail closed
            mockMvc.perform(post(webhookPath)
                            .header("svix-id", "svix-forged-1")
                            .header("svix-timestamp", String.valueOf(Instant.now().getEpochSecond()))
                            .header("svix-signature", "v1,forgedsig")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"type\":\"email.complained\",\"data\":{\"email_id\":\"msg-forged\"}}"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_WEBHOOK_SIGNATURE"));
        }
        Long suppressionsAfter = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM email_suppressions", Long.class);
        assertThat(suppressionsAfter).isEqualTo(suppressionsBefore);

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

        // 8. Input validation returns HTTP 400 (never 500) on malformed UUID / body / query parameters
        mockMvc.perform(post("/api/v1/admin/ai-settings/verify")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"organizationId\":\"not-a-uuid\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/admin/ai-settings?organizationId=not-a-uuid")
                        .cookie(adminAccess))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_PARAMETER_TYPE"));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/admin/ai-settings/byok")
                        .cookie(adminAccess)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"provider\":\"OPENAI\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        // 9. SQL-level audit ledger pagination, tie-broken deterministic ordering, org filter & export truncation metadata
        UUID auditOrgA = UUID.randomUUID();
        UUID auditOrgB = UUID.randomUUID();
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
            jdbcTemplate.update(
                    "INSERT INTO organizations (id, name, slug) VALUES (?, 'Audit Page Org A', ?)",
                    auditOrgA, "audit-a-" + auditOrgA.toString().substring(0, 6));
            jdbcTemplate.update(
                    "INSERT INTO organizations (id, name, slug) VALUES (?, 'Audit Page Org B', ?)",
                    auditOrgB, "audit-b-" + auditOrgB.toString().substring(0, 6));
            Instant baseTs = Instant.parse("2026-12-20T00:00:00Z");
            for (int i = 0; i < 25; i++) {
                UUID targetOrg = (i % 2 == 0) ? auditOrgA : auditOrgB;
                jdbcTemplate.update("""
                        INSERT INTO audit_logs (id, organization_id, event_type, resource_type, resource_id, outcome, severity, actor_email, created_at)
                        VALUES (?, ?, ?, 'RECONCILIATION', ?, 'SUCCESS', 'INFO', ?, ?)
                        """,
                        UUID.randomUUID(),
                        targetOrg,
                        "AUDIT_PAGE_EVENT_" + String.format("%02d", i),
                        "res-" + i,
                        "auditor@ratvic.example",
                        java.sql.Timestamp.from(baseTs.plusSeconds(i / 2))); // Intentional timestamp ties to test tie-breaker
            }
        });

        MvcResult page0Res = mockMvc.perform(get("/api/v1/admin/audit-ledger?eventType=AUDIT_PAGE_EVENT_&page=0&size=10")
                        .cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCount").value(25))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.items.length()").value(10))
                .andReturn();
        MvcResult page1Res = mockMvc.perform(get("/api/v1/admin/audit-ledger?eventType=AUDIT_PAGE_EVENT_&page=1&size=10")
                        .cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(10))
                .andReturn();
        JsonNode p0Items = objectMapper.readTree(page0Res.getResponse().getContentAsString()).get("items");
        JsonNode p1Items = objectMapper.readTree(page1Res.getResponse().getContentAsString()).get("items");
        java.util.Set<String> seenIds = new java.util.HashSet<>();
        for (JsonNode n : p0Items) seenIds.add(n.get("id").asText());
        for (JsonNode n : p1Items) assertThat(seenIds.add(n.get("id").asText())).isTrue();

        // Org filter isolates strictly to Org A (13 rows: i = 0,2,...,24)
        mockMvc.perform(get("/api/v1/admin/audit-ledger?eventType=AUDIT_PAGE_EVENT_&organizationId=" + auditOrgA + "&page=0&size=50")
                        .cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCount").value(13))
                .andExpect(jsonPath("$.items.length()").value(13));

        // JSON & CSV export metadata reports exported count & truncation status
        mockMvc.perform(get("/api/v1/admin/audit-ledger/export?format=json&eventType=AUDIT_PAGE_EVENT_")
                        .cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exportedCount").value(25))
                .andExpect(jsonPath("$.totalCount").value(25))
                .andExpect(jsonPath("$.exportLimit").value(500))
                .andExpect(jsonPath("$.truncated").value(false));

        mockMvc.perform(get("/api/v1/admin/audit-ledger/export?format=csv&eventType=AUDIT_PAGE_EVENT_")
                        .cookie(adminAccess))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Export-Total-Count", "25"))
                .andExpect(header().string("X-Export-Returned-Count", "25"))
                .andExpect(header().string("X-Export-Limit", "500"))
                .andExpect(header().string("X-Export-Truncated", "false"));
    }

    @Test
    void v39AndV40TablesEnforceForceRlsUnderNonSuperuserRoleWithoutTransactionLeakage() {
        List<String> targetTables = List.of(
                "document_extraction_jobs",
                "document_extraction_results",
                "ai_provider_credentials",
                "ai_usage_events",
                "agent_workflow_resume_outbox",
                "ai_request_reservations",
                "ai_usage_failures",
                "ai_gateway_policies",
                "agent_workflow_runs",
                "agent_workflow_steps");

        for (String tbl : targetTables) {
            Boolean rls = jdbcTemplate.queryForObject(
                    "SELECT relrowsecurity FROM pg_class WHERE oid = ?::regclass", Boolean.class, tbl);
            Boolean forced = jdbcTemplate.queryForObject(
                    "SELECT relforcerowsecurity FROM pg_class WHERE oid = ?::regclass", Boolean.class, tbl);
            assertThat(rls).as("RLS enabled on %s", tbl).isTrue();
            assertThat(forced).as("FORCE RLS enabled on %s", tbl).isTrue();
        }

        UUID orgA = UUID.randomUUID();
        UUID orgB = UUID.randomUUID();
        UUID poA = UUID.randomUUID();
        UUID invA = UUID.randomUUID();
        UUID poB = UUID.randomUUID();
        UUID invB = UUID.randomUUID();

        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
            jdbcTemplate.update("INSERT INTO organizations (id, name, slug) VALUES (?, 'V39 RLS Org A', ?)",
                    orgA, "v39-a-" + orgA.toString().substring(0, 6));
            jdbcTemplate.update("INSERT INTO organizations (id, name, slug) VALUES (?, 'V39 RLS Org B', ?)",
                    orgB, "v39-b-" + orgB.toString().substring(0, 6));

            for (UUID[] pair : new UUID[][] { { orgA, poA, invA }, { orgB, poB, invB } }) {
                UUID org = pair[0];
                UUID poId = pair[1];
                UUID invId = pair[2];
                jdbcTemplate.update("""
                        INSERT INTO documents (id, organization_id, document_type, document_number, vendor_name, currency, total_amount, storage_key, file_name, content_type, file_size_bytes)
                        VALUES (?, ?, 'PURCHASE_ORDER', 'PO-RLS', 'Vendor', 'INR', 100.00, ?, 'po.pdf', 'application/pdf', 100)
                        """, poId, org, "key-po-" + org);
                jdbcTemplate.update("""
                        INSERT INTO documents (id, organization_id, document_type, document_number, vendor_name, currency, total_amount, storage_key, file_name, content_type, file_size_bytes)
                        VALUES (?, ?, 'VENDOR_INVOICE', 'INV-RLS', 'Vendor', 'INR', 100.00, ?, 'inv.pdf', 'application/pdf', 100)
                        """, invId, org, "key-inv-" + org);
                jdbcTemplate.update("""
                        INSERT INTO document_extraction_jobs (organization_id, document_id, storage_key, status)
                        VALUES (?, ?, ?, 'QUEUED')
                        """, org, poId, "key-po-" + org);
                jdbcTemplate.update("""
                        INSERT INTO document_extraction_results (organization_id, document_id, storage_key, page_count, extracted_text, extraction_engine)
                        VALUES (?, ?, ?, 1, 'sample text', 'PDFBOX_TEXT')
                        """, org, poId, "key-po-" + org);
                jdbcTemplate.update("""
                        INSERT INTO ai_provider_credentials (organization_id, provider, model_id, encrypted_secret, key_fingerprint, status)
                        VALUES (?, 'OPENAI', 'gpt-4.1-mini', 'v1.enc', 'fp-1234', 'ACTIVE')
                        """, org);
                jdbcTemplate.update("""
                        INSERT INTO ai_usage_events (organization_id, provider, model_id, input_tokens, output_tokens, total_tokens, request_status)
                        VALUES (?, 'OPENAI', 'gpt-4.1-mini', 10, 5, 15, 'SUCCESS')
                        """, org);
                jdbcTemplate.update("""
                        INSERT INTO ai_request_reservations (organization_id, request_id, provider, model_id, status)
                        VALUES (?, ?, 'OPENAI', 'gpt-4.1-mini', 'SUCCESS')
                        """, org, "rls-req-" + org);
                jdbcTemplate.update("""
                        INSERT INTO ai_usage_failures (organization_id, provider, model_id, failure_status, error_category)
                        VALUES (?, 'OPENAI', 'gpt-4.1-mini', 'FAILED', 'AI_PROVIDER_UNAVAILABLE')
                        """, org);

                UUID agentId = UUID.randomUUID();
                UUID reconId = UUID.randomUUID();
                UUID wfId = UUID.randomUUID();
                jdbcTemplate.update("INSERT INTO ai_agents (id, organization_id, name, purpose) VALUES (?, ?, 'Agent', 'Purpose')",
                        agentId, org);
                jdbcTemplate.update("""
                        INSERT INTO reconciliation_runs (id, organization_id, purchase_order_number, invoice_number, currency, po_grand_total, invoice_grand_total, total_variance, decision, approval_status, audit_digest_sha256)
                        VALUES (?, ?, 'PO-RLS', 'INV-RLS', 'INR', 100, 100, 0, 'AUTO_APPROVE', 'APPROVED', 'sha256-rls-probe-test')
                        """, reconId, org);
                jdbcTemplate.update("""
                        INSERT INTO agent_workflow_runs (id, organization_id, agent_id, purchase_order_document_id, invoice_document_id, reconciliation_run_id, idempotency_key)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """, wfId, org, agentId, poId, invId, reconId, "wf-" + org);
                jdbcTemplate.update("""
                        INSERT INTO agent_workflow_steps (organization_id, workflow_run_id, step_order, stage_name, status)
                        VALUES (?, ?, 0, 'DOCUMENT_EXTRACTION', 'SUCCEEDED')
                        """, org, wfId);
                jdbcTemplate.update("""
                        INSERT INTO ai_gateway_policies (organization_id, routing_mode)
                        VALUES (?, 'DIRECT')
                        """, org);
                jdbcTemplate.update("""
                        INSERT INTO agent_workflow_resume_outbox (organization_id, workflow_run_id, reconciliation_run_id, decision)
                        VALUES (?, ?, ?, 'APPROVED')
                        """, org, wfId, reconId);
            }

            jdbcTemplate.execute("""
                    DO $$
                    BEGIN
                        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ratvic_rls_probe') THEN
                            CREATE ROLE ratvic_rls_probe NOLOGIN NOBYPASSRLS;
                        END IF;
                    END $$;
                    """);
            jdbcTemplate.execute("GRANT USAGE ON SCHEMA public TO ratvic_rls_probe");
            for (String tbl : targetTables) {
                jdbcTemplate.execute("GRANT SELECT, INSERT, UPDATE ON " + tbl + " TO ratvic_rls_probe");
            }
        });

        // 1. Unscoped query under NOBYPASSRLS MUST read 0 rows across all 7 tables
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', '', true)", String.class);
            jdbcTemplate.execute("SET LOCAL ROLE ratvic_rls_probe");
            for (String tbl : targetTables) {
                Integer cnt = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + tbl, Integer.class);
                assertThat(cnt).as("Unscoped count on %s", tbl).isZero();
            }
        });

        // 2. Scoped to Org A sees only Org A rows (1 per table) and cross-tenant write to Org B fails
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgA.toString());
            jdbcTemplate.execute("SET LOCAL ROLE ratvic_rls_probe");
            for (String tbl : targetTables) {
                Integer cnt = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + tbl, Integer.class);
                assertThat(cnt).as("Org A scoped count on %s", tbl).isEqualTo(1);
                Integer crossCnt = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM " + tbl + " WHERE organization_id = ?", Integer.class, orgB);
                assertThat(crossCnt).as("Cross-tenant count on %s", tbl).isZero();
            }
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbcTemplate.update("""
                    INSERT INTO ai_usage_failures (organization_id, provider, model_id, failure_status, error_category)
                    VALUES (?, 'OPENAI', 'gpt-4.1-mini', 'FAILED', 'CROSS_TENANT_TEST')
                    """, orgB))
                    .isInstanceOf(DataAccessException.class);
        });

        // 3. Explicit rollback with app.rls_bypass='true' MUST NOT leak bypass/orgId onto subsequent transactions
        try {
            transactionTemplate.executeWithoutResult(status -> {
                jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
                jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgA.toString());
                jdbcTemplate.execute("SET LOCAL ROLE ratvic_rls_probe");
                Integer allEvents = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM ai_usage_failures", Integer.class);
                assertThat(allEvents).isGreaterThanOrEqualTo(2);
                status.setRollbackOnly();
            });
        } catch (RuntimeException ignored) {
            // Expected rollback path check
        }

        // Next transaction after rollback must have cleared app.rls_bypass & app.current_org_id
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.execute("SET LOCAL ROLE ratvic_rls_probe");
            for (String tbl : targetTables) {
                Integer cnt = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + tbl, Integer.class);
                assertThat(cnt).as("Post-rollback unscoped count on %s", tbl).isZero();
            }
        });

        // 4. Invitation lookup & acceptance MUST succeed under NOBYPASSRLS role (V37 FORCE ROW LEVEL SECURITY)
        UserEntity invitee = ensureActiveUser("rls-invitee@ratvic-remediation.example", "MEMBER");
        UUID invOrgId = UUID.randomUUID();
        String rawInviteToken = "rls-invite-token-" + UUID.randomUUID();
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
            jdbcTemplate.update("INSERT INTO organizations (id, name, slug) VALUES (?, 'Invite RLS Org', ?)",
                    invOrgId, "inv-rls-" + invOrgId.toString().substring(0, 6));
            jdbcTemplate.update("""
                    INSERT INTO organization_invitations (organization_id, email, member_role, token_hash, status, expires_at)
                    VALUES (?, ?, 'OPERATOR', ?, 'PENDING', NOW() + INTERVAL '1 day')
                    """, invOrgId, invitee.getEmail(), JwtService.sha256Hex(rawInviteToken));
            jdbcTemplate.execute("GRANT SELECT, INSERT, UPDATE ON organization_invitations, organization_members, audit_logs, users TO ratvic_rls_probe");
            jdbcTemplate.execute("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ratvic_rls_probe");
        });

        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.execute("SET LOCAL ROLE ratvic_rls_probe");
            Map<String, Object> acceptRes = workspaceOperationsService.acceptInvitation(
                    invitee.getId(), rawInviteToken, "198.51.100.77");
            assertThat(acceptRes.get("status")).isEqualTo("ACCEPTED");
            assertThat(acceptRes.get("organizationId")).isEqualTo(invOrgId);
            assertThat(acceptRes.get("role")).isEqualTo("OPERATOR");
        });
    }

    @Test
    void boundedSecurityAlertLedgerPaginatesTieBreaksFiltersIsolatesByOrgAndEnforcesRbac() throws Exception {
        UserEntity admin = ensureActiveUser("alerts-admin@ratvic-remediation.example", "ADMIN");
        UserEntity member = ensureActiveUser("alerts-member@ratvic-remediation.example", "MEMBER");
        UserEntity crmMgr = ensureActiveUser("alerts-crm@ratvic-remediation.example", "CRM_MANAGER");
        Cookie adminAccess = new Cookie("ratvic_access", jwtService.generateAccessToken(admin));
        Cookie memberAccess = new Cookie("ratvic_access", jwtService.generateAccessToken(member));
        Cookie crmAccess = new Cookie("ratvic_access", jwtService.generateAccessToken(crmMgr));

        OrganizationEntity orgA = new OrganizationEntity();
        orgA.setName("Alerts Isolation Org A");
        orgA.setSlug("alerts-org-a-" + UUID.randomUUID().toString().substring(0, 8));
        orgA = organizationRepository.save(orgA);

        OrganizationEntity orgB = new OrganizationEntity();
        orgB.setName("Alerts Isolation Org B");
        orgB.setSlug("alerts-org-b-" + UUID.randomUUID().toString().substring(0, 8));
        orgB = organizationRepository.save(orgB);

        UUID orgAId = orgA.getId();
        UUID orgBId = orgB.getId();
        Instant tieInstant = Instant.parse("2026-12-27T12:00:00Z");

        for (int i = 0; i < 62; i++) {
            UUID alertId = UUID.randomUUID();
            UUID orgId = (i % 2 == 0) ? orgAId : orgBId;
            String severity = (i % 2 == 0) ? "CRITICAL" : "HIGH";
            String status = (i % 3 == 0) ? "RESOLVED" : "OPEN";
            Instant ts = (i < 16) ? tieInstant : tieInstant.minusSeconds(i * 15L);
            jdbcTemplate.update("""
                    INSERT INTO security_alerts
                      (id, alert_type, severity, status, organization_id, actor_email, summary, details_json, occurrence_count, first_seen_at, last_seen_at, created_at, updated_at)
                    VALUES
                      (?, 'BOUNDED_TEST_ALERT', ?, ?, ?, ?, ?, ?::jsonb, 1, ?, ?, ?, ?)
                    """,
                    alertId,
                    severity,
                    status,
                    orgId,
                    "actor-" + i + "@ratvic.example",
                    "Bounded alert summary #" + i,
                    "{\"apiKey\":\"sk_live_alert_secret_1234\",\"idx\":" + i + "}",
                    Timestamp.from(ts),
                    Timestamp.from(ts),
                    Timestamp.from(ts),
                    Timestamp.from(ts));
        }

        // Non-admin roles must receive 403
        for (Cookie nonAdmin : List.of(memberAccess, crmAccess)) {
            mockMvc.perform(get("/api/v1/admin/audit-ledger").cookie(nonAdmin))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/v1/admin/audit-ledger/export").cookie(nonAdmin))
                    .andExpect(status().isForbidden());
        }

        // Verify zero JPA SecurityAlertEntity/AuditLogEntity full-table hydration and redacted detailsJson
        SessionFactory sessionFactory = entityManagerFactory.unwrap(SessionFactory.class);
        Statistics stats = sessionFactory.getStatistics();
        stats.setStatisticsEnabled(true);
        stats.clear();

        MvcResult page0Res = mockMvc.perform(get("/api/v1/admin/audit-ledger")
                        .cookie(adminAccess)
                        .param("alertPage", "0")
                        .param("alertSize", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maxAlertPageSize").value(50))
                .andExpect(jsonPath("$.alertPage").value(0))
                .andExpect(jsonPath("$.alertSize").value(20))
                .andReturn();

        assertThat(stats.getEntityStatistics(SecurityAlertEntity.class.getName()).getLoadCount()).isZero();
        assertThat(stats.getEntityStatistics(SecurityAlertEntity.class.getName()).getFetchCount()).isZero();

        JsonNode page0Json = objectMapper.readTree(page0Res.getResponse().getContentAsString());
        assertThat(page0Json.path("alerts").size()).isEqualTo(20);
        assertThat(page0Json.path("alertsTotalCount").asLong()).isGreaterThanOrEqualTo(62L);
        assertThat(page0Json.path("openAlertsCount").asLong()).isGreaterThanOrEqualTo(41L);
        assertThat(page0Json.path("criticalAlertsCount").asLong()).isGreaterThanOrEqualTo(31L);
        assertThat(page0Json.path("openCriticalAlertsCount").asLong()).isGreaterThanOrEqualTo(20L);
        assertThat(page0Json.path("alerts").toString()).doesNotContain("sk_live_alert_secret_1234");

        // Excessive alertSize=500 clamps strictly to 50 and pagination with tie-breaking yields disjoint pages
        MvcResult capped0Res = mockMvc.perform(get("/api/v1/admin/audit-ledger")
                        .cookie(adminAccess)
                        .param("alertPage", "0")
                        .param("alertSize", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.alertSize").value(50))
                .andReturn();
        MvcResult capped1Res = mockMvc.perform(get("/api/v1/admin/audit-ledger")
                        .cookie(adminAccess)
                        .param("alertPage", "1")
                        .param("alertSize", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.alertSize").value(50))
                .andReturn();

        JsonNode capped0 = objectMapper.readTree(capped0Res.getResponse().getContentAsString()).path("alerts");
        JsonNode capped1 = objectMapper.readTree(capped1Res.getResponse().getContentAsString()).path("alerts");
        assertThat(capped0.size()).isEqualTo(50);
        assertThat(capped1.size()).isGreaterThanOrEqualTo(12);

        List<String> page0Ids = new ArrayList<>();
        Set<String> seenIds = new HashSet<>();
        for (JsonNode n : capped0) {
            String id = n.path("id").asText();
            page0Ids.add(id);
            assertThat(seenIds.add(id)).isTrue();
        }
        for (JsonNode n : capped1) {
            assertThat(seenIds.add(n.path("id").asText())).isTrue();
        }

        // Verify deterministic tie-broken order (createdAt DESC, id DESC) across first 16 tie rows
        for (int i = 1; i < capped0.size(); i++) {
            Instant prevTs = Instant.parse(capped0.get(i - 1).path("createdAt").asText());
            Instant curTs = Instant.parse(capped0.get(i).path("createdAt").asText());
            assertThat(prevTs).isAfterOrEqualTo(curTs);
            if (prevTs.equals(curTs)) {
                assertThat(capped0.get(i - 1).path("id").asText())
                        .isGreaterThan(capped0.get(i).path("id").asText());
            }
        }

        // Organization & status filtering isolates results and rejects invalid alertStatus
        MvcResult orgFiltered = mockMvc.perform(get("/api/v1/admin/audit-ledger")
                        .cookie(adminAccess)
                        .param("organizationId", orgAId.toString())
                        .param("alertStatus", "RESOLVED")
                        .param("alertSize", "50"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode orgFilteredNode = objectMapper.readTree(orgFiltered.getResponse().getContentAsString());
        assertThat(orgFilteredNode.path("alertsFilteredCount").asLong()).isEqualTo(11L);
        for (JsonNode alert : orgFilteredNode.path("alerts")) {
            assertThat(alert.path("organizationId").asText()).isEqualTo(orgAId.toString());
            assertThat(alert.path("status").asText()).isEqualTo("RESOLVED");
        }

        mockMvc.perform(get("/api/v1/admin/audit-ledger")
                        .cookie(adminAccess)
                        .param("alertStatus", "NOT_A_REAL_STATUS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_ALERT_STATUS"));

        // Seed >500 audit rows to confirm bounded CSV export headers report truncation accurately
        for (int i = 0; i < 505; i++) {
            jdbcTemplate.update("""
                    INSERT INTO audit_logs (id, event_type, outcome, metadata_json, created_at)
                    VALUES (?, 'BULK_TRUNCATION_TEST', 'SUCCESS', '{}'::jsonb, NOW())
                    """, UUID.randomUUID());
        }
        mockMvc.perform(get("/api/v1/admin/audit-ledger/export")
                        .cookie(adminAccess)
                        .param("eventType", "BULK_TRUNCATION_TEST")
                        .param("format", "csv"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Export-Total-Count", "505"))
                .andExpect(header().string("X-Export-Returned-Count", "500"))
                .andExpect(header().string("X-Export-Limit", "500"))
                .andExpect(header().string("X-Export-Truncated", "true"));
    }
}
