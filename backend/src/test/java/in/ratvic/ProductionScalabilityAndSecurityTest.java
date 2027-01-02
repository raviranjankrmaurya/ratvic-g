// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

import in.ratvic.config.CacheAndAsyncConfig;
import in.ratvic.config.RateLimitFilter;
import in.ratvic.domain.OrganizationMemberEntity;
import in.ratvic.domain.ServiceEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.*;
import in.ratvic.security.ClientIpResolver;
import in.ratvic.service.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class ProductionScalabilityAndSecurityTest {

    @Test
    void customerListMembersBatchesUserLookupsWithoutNPlusOneQueries() {
        TenantContextService tenantContext = mock(TenantContextService.class);
        OrganizationMemberRepository memberRepo = mock(OrganizationMemberRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        UUID actorId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID u1 = UUID.randomUUID();
        UUID u2 = UUID.randomUUID();

        OrganizationMemberEntity m1 = new OrganizationMemberEntity();
        m1.setOrganizationId(orgId);
        m1.setUserId(u1);
        m1.setMemberRole("OWNER");
        OrganizationMemberEntity m2 = new OrganizationMemberEntity();
        m2.setOrganizationId(orgId);
        m2.setUserId(u2);
        m2.setMemberRole("MEMBER");

        UserEntity e1 = new UserEntity();
        e1.setId(u1);
        e1.setEmail("owner@acme.example");
        e1.setFullName("Owner User");
        UserEntity e2 = new UserEntity();
        e2.setId(u2);
        e2.setEmail("member@acme.example");
        e2.setFullName("Member User");

        when(tenantContext.resolveAndBindOrganization(actorId)).thenReturn(orgId);
        when(memberRepo.findByOrganizationId(orgId)).thenReturn(List.of(m1, m2));
        when(userRepo.findAllByIdIn(anyCollection())).thenReturn(List.of(e1, e2));

        CustomerAppService service = new CustomerAppService(
                tenantContext,
                mock(AiAgentRepository.class),
                mock(AutomationRepository.class),
                mock(IntegrationRepository.class),
                mock(DocumentRepository.class),
                mock(DocumentExtractionJobRepository.class),
                mock(ReconciliationRunRepository.class),
                mock(OrganizationRepository.class),
                memberRepo,
                userRepo,
                mock(AuditLogRepository.class),
                mock(ReconciliationService.class),
                mock(RustEngineClient.class),
                mock(AuditService.class),
                mock(AdminSystemHealthService.class),
                mock(EmailDomainSecurityService.class),
                mock(DocumentMalwareScanner.class),
                mock(NeonObjectStorageService.class));

        List<Map<String, Object>> result = service.listMembers(actorId);
        assertThat(result).hasSize(2);
        verify(userRepo, times(1)).findAllByIdIn(anyCollection());
        verify(userRepo, never()).findById(any());
    }

    @Test
    void clientIpResolverPrefersCfConnectingIpAndRejectsMalformedSpoofHeaders() {
        MockHttpServletRequest cfReq = new MockHttpServletRequest();
        cfReq.addHeader("CF-Connecting-IP", "198.51.100.42");
        cfReq.addHeader("X-Forwarded-For", "1.2.3.4, 5.6.7.8");
        cfReq.setRemoteAddr("10.0.0.5");
        assertThat(ClientIpResolver.resolve(cfReq)).isEqualTo("198.51.100.42");

        MockHttpServletRequest spoofReq = new MockHttpServletRequest();
        spoofReq.addHeader("X-Forwarded-For", "evil:key:* injected");
        spoofReq.setRemoteAddr("203.0.113.77");
        assertThat(ClientIpResolver.resolve(spoofReq)).isEqualTo("203.0.113.77");
    }

    @Test
    void rateLimitFilterProtectsPublicReconcileAndSkipsHealthPing() throws Exception {
        RateLimitFilter filter = new RateLimitFilter();

        MockHttpServletRequest healthReq = new MockHttpServletRequest("GET", "/api/v1/health/ping");
        for (int i = 0; i < 80; i++) {
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(healthReq, res, new MockFilterChain());
            assertThat(res.getStatus()).isEqualTo(200);
        }

        for (int i = 0; i < 120; i++) {
            MockHttpServletRequest pubReq = new MockHttpServletRequest("POST", "/api/v1/public/reconcile-preview");
            pubReq.setRemoteAddr("198.51.100.99");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(pubReq, res, new MockFilterChain());
            assertThat(res.getStatus()).isEqualTo(200);
        }

        MockHttpServletRequest throttledReq = new MockHttpServletRequest("POST", "/api/v1/public/reconcile-preview");
        throttledReq.setRemoteAddr("198.51.100.99");
        MockHttpServletResponse throttledRes = new MockHttpServletResponse();
        filter.doFilter(throttledReq, throttledRes, new MockFilterChain());
        assertThat(throttledRes.getStatus()).isEqualTo(429);
    }

    @Test
    void redisJsonSerializerRoundTripsCmsEntityWithJavaTimeAndListFields() {
        var serializer = CacheAndAsyncConfig.buildRedisJsonSerializer();
        ServiceEntity entity = new ServiceEntity();
        entity.setSlug("deterministic-reconciliation");
        entity.setTitle("Deterministic Reconciliation");
        entity.setSummary("Three-way matching");
        entity.setCategory("Finance");
        entity.setDeliveryModel("Managed");
        entity.setArchitectureNotes("Java + Rust");
        entity.setCapabilities(List.of("3-way matching", "SHA-256"));
        entity.setGovernanceControls(List.of("Maker-checker"));
        entity.setDeliverables(List.of("Audit log"));
        entity.setImagePath("/assets/images/test.jpg");
        entity.setDisplayOrder(1);

        byte[] serialized = serializer.serialize(entity);
        Object deserialized = serializer.deserialize(serialized);
        assertThat(deserialized).isInstanceOf(ServiceEntity.class);
        ServiceEntity roundTripped = (ServiceEntity) deserialized;
        assertThat(roundTripped.getSlug()).isEqualTo("deterministic-reconciliation");
        assertThat(roundTripped.getCapabilities()).containsExactly("3-way matching", "SHA-256");
    }
}
