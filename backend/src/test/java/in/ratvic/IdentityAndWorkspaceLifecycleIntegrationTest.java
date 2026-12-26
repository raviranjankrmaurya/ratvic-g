// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.DocumentEntity;
import in.ratvic.domain.OrganizationEntity;
import in.ratvic.domain.OrganizationMemberEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.DocumentRepository;
import in.ratvic.repository.OAuthAccountRepository;
import in.ratvic.repository.OrganizationMemberRepository;
import in.ratvic.repository.OrganizationRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.CookieUtil;
import in.ratvic.security.HttpCookieOAuth2LinkIntentHelper;
import in.ratvic.security.JwtService;
import in.ratvic.security.OAuth2SuccessHandler;
import in.ratvic.service.AuthService;
import jakarta.servlet.http.Cookie;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class IdentityAndWorkspaceLifecycleIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private OAuth2SuccessHandler oauth2SuccessHandler;
    @Autowired private HttpCookieOAuth2LinkIntentHelper linkIntentHelper;
    @Autowired private UserRepository userRepository;
    @Autowired private OAuthAccountRepository oauthAccountRepository;
    @Autowired private OrganizationRepository organizationRepository;
    @Autowired private OrganizationMemberRepository memberRepository;
    @Autowired private DocumentRepository documentRepository;
    @Autowired private AuthService authService;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private RatvicProperties properties;
    @Autowired private JdbcTemplate jdbcTemplate;

    @Test
    void googleAndLinkedInRepeatedLoginsAndConcurrentCallbacksNeverCreateDuplicateOrgs() throws Exception {
        String googleEmail = "idempotent-google-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        String googleSub = "g-sub-" + UUID.randomUUID();
        OAuth2AuthenticationToken googleToken = oauthToken("google", googleSub, googleEmail, true, "Raviranjan Kumar");

        // 1. Google login repeated 10 times -> 1 user, 1 default workspace
        Cookie latestGoogleAccess = null;
        for (int i = 0; i < 10; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("GET", "/login/oauth2/code/google");
            MockHttpServletResponse res = new MockHttpServletResponse();
            oauth2SuccessHandler.onAuthenticationSuccess(req, res, googleToken);
            latestGoogleAccess = res.getCookie(CookieUtil.ACCESS_COOKIE);
            assertThat(latestGoogleAccess).isNotNull();
        }
        UserEntity googleUser = userRepository.findByEmailIgnoreCase(googleEmail).orElseThrow();
        List<OrganizationMemberEntity> memberships = memberRepository.findByUserIdOrderByCreatedAtAsc(googleUser.getId());
        assertThat(memberships).hasSize(1);
        assertThat(organizationRepository.findById(memberships.get(0).getOrganizationId()))
                .get()
                .satisfies(org -> {
                    assertThat(org.isDefaultPersonal()).isTrue();
                    assertThat(org.getName()).doesNotContain("Free Workspace");
                });

        // 2. LinkedIn login repeated 10 times -> 1 user, 1 workspace, zero duplicates
        String lnEmail = "idempotent-ln-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        String lnSub = "ln-sub-" + UUID.randomUUID();
        OAuth2AuthenticationToken lnToken = oauthToken("linkedin", lnSub, lnEmail, true, "Ananya Operations");
        for (int i = 0; i < 10; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("GET", "/login/oauth2/code/linkedin");
            MockHttpServletResponse res = new MockHttpServletResponse();
            oauth2SuccessHandler.onAuthenticationSuccess(req, res, lnToken);
            assertThat(res.getCookie(CookieUtil.ACCESS_COOKIE)).isNotNull();
        }
        UserEntity lnUser = userRepository.findByEmailIgnoreCase(lnEmail).orElseThrow();
        assertThat(memberRepository.findByUserIdOrderByCreatedAtAsc(lnUser.getId())).hasSize(1);

        // 3. Concurrent first-time OAuth callbacks (6 threads racing for same brand-new email/sub)
        String raceEmail = "concurrent-sso-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        String raceSub = "race-sub-" + UUID.randomUUID();
        ExecutorService pool = Executors.newFixedThreadPool(6);
        CountDownLatch ready = new CountDownLatch(6);
        CountDownLatch go = new CountDownLatch(1);
        List<Callable<UUID>> tasks = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            tasks.add(() -> {
                ready.countDown();
                go.await();
                AuthService.TokenPair pair = authService.upsertOAuthLogin(
                        "google", raceSub, raceEmail, true, "Concurrent Ops", null, "JUnit", "127.0.0.1");
                return pair.user().id();
            });
        }
        List<Future<UUID>> futures = new ArrayList<>();
        for (Callable<UUID> task : tasks) {
            futures.add(pool.submit(task));
        }
        ready.await();
        go.countDown();
        List<UUID> resolvedUserIds = new ArrayList<>();
        for (Future<UUID> f : futures) {
            resolvedUserIds.add(f.get());
        }
        pool.shutdownNow();

        assertThat(resolvedUserIds).hasSize(6);
        UUID canonicalUserId = resolvedUserIds.get(0);
        assertThat(resolvedUserIds).allMatch(canonicalUserId::equals);
        assertThat(memberRepository.findByUserIdOrderByCreatedAtAsc(canonicalUserId)).hasSize(1);

        // 4. Verified account linking (Google account explicitly links LinkedIn via signed cookie even with different email)
        String linkedLnEmail = "different-ln-alias-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        String linkedLnSub = "linked-ln-" + UUID.randomUUID();
        MvcResult startLinkRes = mockMvc.perform(get("/api/v1/auth/oauth/link/linkedin")
                        .cookie(latestGoogleAccess))
                .andExpect(status().isFound())
                .andReturn();
        Cookie linkCookie = startLinkRes.getResponse().getCookie(HttpCookieOAuth2LinkIntentHelper.LINK_INTENT_COOKIE);
        assertThat(linkCookie).isNotNull();

        MockHttpServletRequest linkCallbackReq = new MockHttpServletRequest("GET", "/login/oauth2/code/linkedin");
        linkCallbackReq.setCookies(linkCookie);
        MockHttpServletResponse linkCallbackRes = new MockHttpServletResponse();
        OAuth2AuthenticationToken linkToken = oauthToken("linkedin", linkedLnSub, linkedLnEmail, true, "Raviranjan LinkedIn");
        oauth2SuccessHandler.onAuthenticationSuccess(linkCallbackReq, linkCallbackRes, linkToken);
        assertThat(linkCallbackRes.getRedirectedUrl())
                .contains("/settings?section=connected-accounts&linked=linkedin");
        assertThat(oauthAccountRepository.findByProviderAndProviderUserId("linkedin", linkedLnSub))
                .get()
                .extracting(a -> a.getUserId())
                .isEqualTo(googleUser.getId());

        // Switching to LinkedIn now resolves to the same user & zero extra workspaces
        MockHttpServletResponse switchRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(new MockHttpServletRequest("GET", "/login/oauth2/code/linkedin"), switchRes, linkToken);
        assertThat(memberRepository.findByUserIdOrderByCreatedAtAsc(googleUser.getId())).hasSize(1);

        // Cannot disconnect last OAuth provider if user has no password yet
        mockMvc.perform(delete("/api/v1/auth/oauth/accounts/google").cookie(latestGoogleAccess))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/v1/auth/oauth/accounts/linkedin").cookie(latestGoogleAccess))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LAST_AUTH_METHOD_PROTECTED"));

        // 5. Never merge unverified OAuth claim into existing local email account
        String localUnverifiedEmail = "unverified-local-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        UserEntity unverifiedLocal = new UserEntity();
        unverifiedLocal.setEmail(localUnverifiedEmail);
        unverifiedLocal.setFullName("Local Victim");
        unverifiedLocal.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
        unverifiedLocal.setEmailVerified(false);
        unverifiedLocal.setAccountStatus("PENDING_VERIFICATION");
        userRepository.save(unverifiedLocal);

        MockHttpServletResponse blockedMergeRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(
                new MockHttpServletRequest(),
                blockedMergeRes,
                oauthToken("google", "attacker-sub-" + UUID.randomUUID(), localUnverifiedEmail, true, "Attacker"));
        assertThat(blockedMergeRes.getRedirectedUrl())
                .isEqualTo(properties.getFrontendUrl() + "/auth-error?reason=email_not_verified");

        // Missing email_verified claim is also rejected safely
        DefaultOAuth2User nullVerifiedClaimUser = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", "null-claim-" + UUID.randomUUID(), "email", googleEmail, "name", "No Claim"),
                "sub");
        MockHttpServletResponse nullClaimRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(
                new MockHttpServletRequest(),
                nullClaimRes,
                new OAuth2AuthenticationToken(nullVerifiedClaimUser, nullVerifiedClaimUser.getAuthorities(), "linkedin"));
        assertThat(nullClaimRes.getRedirectedUrl())
                .isEqualTo(properties.getFrontendUrl() + "/auth-error?reason=email_not_verified");
    }

    @Test
    void profilePresetsOrganizationBrandingOwnershipTransferArchiveRestoreAndDeletionWorkEndToEnd() throws Exception {
        UserEntity owner = createActiveUser("owner-lifecycle@ratvic-test.in", "Owner User");
        UserEntity member = createActiveUser("member-lifecycle@ratvic-test.in", "Controller User");
        Cookie ownerCookie = authCookieFor(owner);
        Cookie memberCookie = authCookieFor(member);

        // 1. Explicit workspace creation (creates 1 personal default first only once, then explicit Org B)
        MvcResult orgARes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Apex Manufacturing Org", "country", "India"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orgAId = objectMapper.readTree(orgARes.getResponse().getContentAsString()).get("id").asText();

        MvcResult orgBRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Spare Backup Org", "country", "India"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orgBId = objectMapper.readTree(orgBRes.getResponse().getContentAsString()).get("id").asText();

        // 2. Profile edit + built-in preset avatar + password update
        mockMvc.perform(patch("/api/v1/auth/me")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Raviranjan Updated",
                                "displayName", "Raviranjan K.",
                                "jobTitle", "VP Operations",
                                "phoneNumber", "+91 98100 11223",
                                "timezone", "Asia/Kolkata",
                                "preferredLanguage", "en-IN",
                                "avatarUrl", "preset:pro-male-2"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Raviranjan K."))
                .andExpect(jsonPath("$.phoneNumber").value("+91 98100 11223"))
                .andExpect(jsonPath("$.preferredLanguage").value("en-IN"))
                .andExpect(jsonPath("$.avatarUrl").value("preset:pro-male-2"));

        mockMvc.perform(patch("/api/v1/auth/me")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Raviranjan Updated",
                                "avatarUrl", "preset:nonexistent-evil"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_AVATAR_URL"));

        // 3. Invite member into Org A; member CANNOT modify org profile or archive/transfer
        mockMvc.perform(post("/api/v1/app/members/invite")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", member.getEmail(), "role", "MEMBER"))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/v1/app/organization")
                        .cookie(memberCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Hijacked Name"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/app/members/" + member.getId() + "/transfer-ownership")
                        .cookie(memberCookie)
                        .header("X-Organization-Id", orgAId))
                .andExpect(status().isForbidden());

        // Owner updates org profile & icon branding cleanly
        mockMvc.perform(patch("/api/v1/app/organization")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Apex Manufacturing Org",
                                "description", "Primary ERP AP operations",
                                "businessPhone", "+91 120 400 9000",
                                "logoIcon", "factory"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoIcon").value("factory"))
                .andExpect(jsonPath("$.businessPhone").value("+91 120 400 9000"));

        // 4. Archive & Restore workspace B
        mockMvc.perform(post("/api/v1/app/organizations/" + orgBId + "/archive")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("confirmationName", "Spare Backup Org"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ARCHIVED"));

        // Active switcher excludes archived workspace
        mockMvc.perform(get("/api/v1/app/organizations").cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id=='" + orgBId + "')]").isEmpty());

        // Restore brings it back active
        mockMvc.perform(post("/api/v1/app/organizations/" + orgBId + "/restore").cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // 5. Add a document to Org A to verify deletion preview & compliance retention
        jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, false)", String.class, orgAId);
        DocumentEntity doc = new DocumentEntity();
        doc.setOrganizationId(UUID.fromString(orgAId));
        doc.setUploadedByUserId(owner.getId());
        doc.setFileName("vendor-inv-001.pdf");
        doc.setContentType("application/pdf");
        doc.setSizeBytes(2048);
        doc.setStorageProvider("NEON_S3");
        doc.setStorageKey("org/" + orgAId + "/files/vendor-inv-001.pdf");
        doc.setChecksumSha256("abc123def456");
        doc.setDocumentType("INVOICE");
        doc.setDocumentNumber("INV-001");
        doc.setVendorName("Precision Steels");
        doc.setCurrency("INR");
        doc.setTotalAmount(new BigDecimal("11800.00"));
        doc = documentRepository.save(doc);

        // 6. Owner cannot delete personal account while sole OWNER of active Org A & B
        mockMvc.perform(get("/api/v1/auth/me/deletion-preview").cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canProceedNow").value(false))
                .andExpect(jsonPath("$.blockingOwnedOrganizations.length()").value(2));

        mockMvc.perform(post("/api/v1/auth/me/delete")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "StrongPass#2026",
                                "confirmationEmail", owner.getEmail(),
                                "acknowledgeRetention", true
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OWNERSHIP_TRANSFER_OR_CLOSURE_REQUIRED"));

        // 7. Transfer Org A ownership to Member -> Member becomes OWNER, Owner becomes ADMIN!
        mockMvc.perform(post("/api/v1/app/members/" + member.getId() + "/transfer-ownership")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("demoteSelfToRole", "ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.newOwnerUserId").value(member.getId().toString()))
                .andExpect(jsonPath("$.previousOwnerRole").value("ADMIN"));

        // Former owner (now ADMIN) can NO LONGER delete Org A
        mockMvc.perform(get("/api/v1/app/organizations/" + orgAId + "/deletion-preview").cookie(ownerCookie))
                .andExpect(status().isForbidden());

        // Org B deletion requires exact name, second confirmation, and password
        mockMvc.perform(get("/api/v1/app/organizations/" + orgBId + "/deletion-preview").cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Spare Backup Org"));

        mockMvc.perform(post("/api/v1/app/organizations/" + orgBId + "/delete")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "confirmationName", "Spare Backup Org",
                                "secondConfirmation", true,
                                "currentPassword", "StrongPass#2026"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DELETED"));

        // 8. Now owner holds 0 sole-owned orgs -> personal account deletion succeeds WITHOUT touching shared Org A documents!
        mockMvc.perform(post("/api/v1/auth/me/delete")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "StrongPass#2026",
                                "confirmationEmail", owner.getEmail(),
                                "acknowledgeRetention", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_DELETION"));

        // Deleted user login is blocked safely while shared document in Org A remains intact
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", owner.getEmail(),
                                "password", "StrongPass#2026"
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_PENDING_DELETION"));

        jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, false)", String.class, orgAId);
        assertThat(documentRepository.findById(doc.getId())).isPresent();
    }

    @Test
    void adminDuplicateInventoryProtectsNonEmptyOrgsAndArchivesVerifiedEmptyDuplicates() throws Exception {
        UserEntity admin = createActiveUser("dup-admin@ratvic-test.in", "Dup Admin", "ADMIN");
        Cookie adminCookie = authCookieFor(admin);

        // Seed 2 duplicate organizations with same normalized name: one empty, one with a document
        String dupName = "Raviranjan Duplicate Review " + UUID.randomUUID().toString().substring(0, 4);
        OrganizationEntity nonEmpty = new OrganizationEntity();
        nonEmpty.setName(dupName);
        nonEmpty.setSlug("dup-keep-" + UUID.randomUUID().toString().substring(0, 6));
        nonEmpty = organizationRepository.save(nonEmpty);

        OrganizationEntity emptyDup = new OrganizationEntity();
        emptyDup.setName(dupName);
        emptyDup.setSlug("dup-empty-" + UUID.randomUUID().toString().substring(0, 6));
        emptyDup = organizationRepository.save(emptyDup);

        jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, false)", String.class, nonEmpty.getId().toString());
        DocumentEntity doc = new DocumentEntity();
        doc.setOrganizationId(nonEmpty.getId());
        doc.setFileName("po-keep.pdf");
        doc.setContentType("application/pdf");
        doc.setSizeBytes(512);
        doc.setStorageProvider("NEON_S3");
        doc.setStorageKey("org/" + nonEmpty.getId() + "/files/po-keep.pdf");
        doc.setChecksumSha256("def456");
        doc.setDocumentType("PO");
        doc.setDocumentNumber("PO-900");
        doc.setVendorName("Steels");
        doc.setCurrency("INR");
        doc.setTotalAmount(new BigDecimal("1000.00"));
        documentRepository.save(doc);

        // Dry-run rejects non-empty org from automated cleanup
        mockMvc.perform(post("/api/v1/admin/organizations/duplicates/cleanup")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "organizationIds", List.of(nonEmpty.getId().toString()),
                                "dryRun", true
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("NON_EMPTY_ORGANIZATION_PROTECTED"));

        // Dry-run validates empty duplicate without modifying it
        mockMvc.perform(post("/api/v1/admin/organizations/duplicates/cleanup")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "organizationIds", List.of(emptyDup.getId().toString()),
                                "dryRun", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.archivedCount").value(0));

        // Confirmed archival archives ONLY the verified empty duplicate
        mockMvc.perform(post("/api/v1/admin/organizations/duplicates/cleanup")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "organizationIds", List.of(emptyDup.getId().toString()),
                                "dryRun", false,
                                "confirmationPhrase", "ARCHIVE_EMPTY_DUPLICATES"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.archivedCount").value(1));

        assertThat(organizationRepository.findById(emptyDup.getId()).orElseThrow().getStatus()).isEqualTo("ARCHIVED");
        assertThat(organizationRepository.findById(nonEmpty.getId()).orElseThrow().getStatus()).isEqualTo("ACTIVE");
    }

    private UserEntity createActiveUser(String email, String fullName) {
        return createActiveUser(email, fullName, "MEMBER");
    }

    private UserEntity createActiveUser(String email, String fullName, String role) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail(email);
            u.setFullName(fullName);
            u.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
            u.setRole(role);
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            u.setLastLoginAt(Instant.now());
            return userRepository.save(u);
        });
    }

    private Cookie authCookieFor(UserEntity u) {
        return new Cookie("ratvic_access", jwtService.generateAccessToken(u));
    }

    private static OAuth2AuthenticationToken oauthToken(
            String provider, String sub, String email, boolean verified, String name) {
        DefaultOAuth2User user = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", sub, "email", email, "email_verified", verified, "name", name),
                "sub");
        return new OAuth2AuthenticationToken(user, user.getAuthorities(), provider);
    }
}
