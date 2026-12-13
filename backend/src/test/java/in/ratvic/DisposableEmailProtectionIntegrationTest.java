package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.OrganizationEntity;
import in.ratvic.domain.OrganizationMemberEntity;
import in.ratvic.domain.SystemConfigurationEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.OrganizationMemberRepository;
import in.ratvic.repository.OrganizationRepository;
import in.ratvic.repository.SystemConfigurationRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import in.ratvic.service.AdminSystemHealthService;
import in.ratvic.service.AuditService;
import in.ratvic.service.EmailDomainSecurityService;
import in.ratvic.service.EmailService;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

class DisposableEmailProtectionIntegrationTest extends AbstractPostgresIntegrationTest {

    private static final String EXPECTED_BLOCK_MSG =
            "We don't accept temporary or disposable email addresses. Please use a permanent email address to create your RATVIC account.";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrganizationRepository organizationRepository;

    @Autowired
    private OrganizationMemberRepository organizationMemberRepository;

    @Autowired
    private SystemConfigurationRepository configRepository;

    @Autowired
    private AdminSystemHealthService systemHealthService;

    @Autowired
    private AuditService auditService;

    @Autowired
    private EmailDomainSecurityService emailDomainSecurityService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @MockitoSpyBean
    private EmailService emailService;

    @Test
    void blocksDisposableEmailsAndPermitsLegitimateAndRelayProviders() throws Exception {
        assertThat(emailDomainSecurityService.loadedDomainCount()).isGreaterThanOrEqualTo(5000);

        String[] disposableAddresses = {
            "ops-check@mailinator.com",
            "temp.user@YOPMAIL.COM",
            "temp.box@temp-mail.org",
            "trial@sub.guerrillamail.com",
            "burner@10minutemail.com"
        };

        for (int i = 0; i < disposableAddresses.length; i++) {
            String email = disposableAddresses[i];
            mockMvc.perform(post("/api/v1/auth/signup")
                            .header("X-Forwarded-For", "198.51.100." + (10 + i))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(signUpPayload(email)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("DISPOSABLE_EMAIL_NOT_ALLOWED"))
                    .andExpect(jsonPath("$.message").value(EXPECTED_BLOCK_MSG));

            assertThat(userRepository.existsByEmailIgnoreCase(email)).isFalse();
        }

        // Legitimate personal, privacy-relay, and corporate providers are permitted
        String[] allowedProviders = {
            "ratvic.qa.verified@gmail.com",
            "finance.ops@outlook.com",
            "procurement@zoho.com",
            "security.lead@proton.me",
            "controller@icloud.com",
            "relay.user@privaterelay.appleid.com",
            "alias.user@mozmail.com"
        };

        for (int i = 0; i < allowedProviders.length; i++) {
            String email = allowedProviders[i];
            mockMvc.perform(post("/api/v1/auth/signup")
                            .header("X-Forwarded-For", "198.51.100." + (30 + i))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(signUpPayload(email)))
                    .andExpect(status().isCreated());
            assertThat(userRepository.existsByEmailIgnoreCase(email)).isTrue();
        }

        // Case-insensitive corporate domain normalization
        String corpMixed = "OpsLead@Acme-Industrial-Systems.IN";
        mockMvc.perform(post("/api/v1/auth/signup")
                        .header("X-Forwarded-For", "198.51.100.50")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpPayload(corpMixed)))
                .andExpect(status().isCreated());
        assertThat(userRepository.existsByEmailIgnoreCase("opslead@acme-industrial-systems.in")).isTrue();
        assertThat(emailDomainSecurityService.normalizeAndValidateForSignup(
                "  OpsLead@Acme-Industrial-Systems.IN.  ", "198.51.100.50"))
                .isEqualTo("opslead@acme-industrial-systems.in");

        // Malformed email addresses rejected cleanly
        for (String invalid : new String[] {"not-an-email-address", "missing-domain@", "@mailinator.com", "bad..dot@gmail.com"}) {
            mockMvc.perform(post("/api/v1/auth/signup")
                            .header("X-Forwarded-For", "198.51.100.52")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(signUpPayload(invalid)))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void enforcesDisposableEmailBlocksAcrossOrgInvitesAdminUsersAndEmailChanges() throws Exception {
        UserEntity orgOwner = ensureActiveUser("owner-sec@enterprise-ratvic.in", "MEMBER");
        OrganizationEntity org = new OrganizationEntity();
        org.setName("Enterprise Sec Org");
        org.setSlug("enterprise-sec-org");
        org = organizationRepository.save(org);

        OrganizationMemberEntity membership = new OrganizationMemberEntity();
        membership.setOrganizationId(org.getId());
        membership.setUserId(orgOwner.getId());
        membership.setMemberRole("OWNER");
        organizationMemberRepository.save(membership);

        Cookie ownerCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(orgOwner));

        // Direct API org invite bypass with disposable address blocked
        mockMvc.perform(post("/api/v1/app/members/invite")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", org.getId().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "bypass-invite@mailinator.com",
                                "role", "MEMBER"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DISPOSABLE_EMAIL_NOT_ALLOWED"))
                .andExpect(jsonPath("$.message").value(EXPECTED_BLOCK_MSG));

        // Authenticated email change to disposable domain blocked
        mockMvc.perform(post("/api/v1/auth/change-email")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("newEmail", "swap@yopmail.com"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DISPOSABLE_EMAIL_NOT_ALLOWED"))
                .andExpect(jsonPath("$.message").value(EXPECTED_BLOCK_MSG));

        // Admin user creation with disposable email blocked
        UserEntity adminUser = ensureActiveUser("sec-admin@ratvic.in", "ADMIN");
        Cookie adminCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(adminUser));
        mockMvc.perform(post("/api/v1/admin/users")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Bad Provision",
                                "email", "provision@temp-mail.org",
                                "role", "MEMBER"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DISPOSABLE_EMAIL_NOT_ALLOWED"));

        // Existing legitimate verified user login remains unaffected
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "owner-sec@enterprise-ratvic.in",
                                "password", "StrongPass#2026"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AUTHENTICATED"));
    }

    @Test
    void auditsExistingDisposableAccountsNonDestructivelyAndSupportsControlledRemediation() throws Exception {
        // Legacy account previously registered with a disposable domain
        UserEntity legacyDisposable = ensureActiveUser("legacy-user@mailinator.com", "MEMBER");
        UserEntity adminUser = ensureActiveUser("audit-admin@ratvic.in", "ADMIN");
        Cookie adminCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(adminUser));

        // Admin audit report flags account WITHOUT deleting or auto-suspending it
        mockMvc.perform(get("/api/v1/admin/security/disposable-email-audit")
                        .cookie(adminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.flaggedCount").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.flaggedUsers[?(@.email=='legacy-user@mailinator.com')].remediationRequired").value(org.hamcrest.Matchers.hasItem(true)));

        UserEntity persisted = userRepository.findById(legacyDisposable.getId()).orElseThrow();
        assertThat(persisted.getAccountStatus()).isEqualTo("ACTIVE");

        // Login prompts controlled remediation instead of deleting user
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "legacy-user@mailinator.com",
                                "password", "StrongPass#2026"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("DISPOSABLE_EMAIL_REMEDIATION_REQUIRED"));

        // Requesting remediation with another disposable address is blocked
        mockMvc.perform(post("/api/v1/auth/remediate-disposable-email/request")
                        .header("X-Forwarded-For", "198.51.100.88")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentEmail", "legacy-user@mailinator.com",
                                "password", "StrongPass#2026",
                                "newEmail", "another-temp@yopmail.com"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("DISPOSABLE_EMAIL_NOT_ALLOWED"));

        // Requesting remediation with permanent corporate email sends 6-digit OTP
        String permanentEmail = "recovered-user@permanent-enterprise.in";
        mockMvc.perform(post("/api/v1/auth/remediate-disposable-email/request")
                        .header("X-Forwarded-For", "198.51.100.89")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentEmail", "legacy-user@mailinator.com",
                                "password", "StrongPass#2026",
                                "newEmail", permanentEmail))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EMAIL_CHANGE_OTP_SENT"));

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).sendEmailChangeOtpAndLink(
                anyString(), anyString(), otpCaptor.capture(), anyString());
        String otp = otpCaptor.getValue();

        // Confirm remediation restores account login on the new permanent email
        mockMvc.perform(post("/api/v1/auth/remediate-disposable-email/confirm")
                        .header("X-Forwarded-For", "198.51.100.90")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentEmail", "legacy-user@mailinator.com",
                                "newEmail", permanentEmail,
                                "otpCode", otp))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISPOSABLE_EMAIL_REMEDIATED"))
                .andExpect(jsonPath("$.user.email").value(permanentEmail));

        // Replay of consumed OTP fails cleanly
        mockMvc.perform(post("/api/v1/auth/remediate-disposable-email/confirm")
                        .header("X-Forwarded-For", "198.51.100.91")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentEmail", permanentEmail,
                                "newEmail", "another@permanent-enterprise.in",
                                "otpCode", otp))))
                .andExpect(status().isBadRequest());

        // Manual blocklist refresh endpoint is restricted strictly to ADMIN role
        Cookie recoveredUserCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(
                userRepository.findByEmailIgnoreCase(permanentEmail).orElseThrow()));
        mockMvc.perform(post("/api/v1/admin/security/disposable-email-blocklist/refresh")
                        .cookie(recoveredUserCookie))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/admin/security/disposable-email-blocklist/refresh")
                        .cookie(adminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.refreshStatus").exists())
                .andExpect(jsonPath("$.loadedDomainCount").isNumber());
    }

    @Test
    void honorsAdminAllowlistAndFallbackPolicyForMxAndExternalReputationTimeouts() {
        SystemConfigurationEntity override = new SystemConfigurationEntity();
        override.setConfigKey(EmailDomainSecurityService.ALLOWLIST_CONFIG_KEY);
        override.setConfigValue("mailinator.com");
        override.setCategory("SECURITY");
        override.setDescription("Allowlisted test domain override");
        configRepository.saveAndFlush(override);

        try {
            String normalized = emailDomainSecurityService.normalizeAndValidateForSignup(
                    "Sandbox@Mailinator.com", "198.51.100.40");
            assertThat(normalized).isEqualTo("sandbox@mailinator.com");
        } finally {
            override.setConfigValue("");
            configRepository.saveAndFlush(override);
        }

        // External reputation service timeout follows fail-open fallback policy for legitimate domains
        RatvicProperties props = new RatvicProperties();
        props.getAuth().setVerifyEmailMx(true);
        props.getAuth().setReputationApiEnabled(true);

        EmailDomainSecurityService reputationTimeoutFallbackSvc = new EmailDomainSecurityService(
                props,
                systemHealthService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.INDETERMINATE,
                (email, domain) -> {
                    throw new RuntimeException("Simulated external reputation API timeout");
                },
                url -> "");

        assertThat(reputationTimeoutFallbackSvc.normalizeAndValidateForSignup(
                "finance@trusted-enterprise.com", "198.51.100.42"))
                .isEqualTo("finance@trusted-enterprise.com");

        EmailDomainSecurityService noMailboxSvc = new EmailDomainSecurityService(
                props,
                systemHealthService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.INVALID_NO_MAILBOX);
        assertThatThrownBy(() -> noMailboxSvc.normalizeAndValidateForSignup(
                "user@nonexistent-corp-domain.example", "198.51.100.41"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("does not appear to accept email");
    }

    @Test
    void enforcesSignupRateLimitPerClientIp() throws Exception {
        String testIp = "198.51.100.250";
        for (int i = 0; i < 10; i++) {
            mockMvc.perform(post("/api/v1/auth/signup")
                            .header("X-Forwarded-For", testIp)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(signUpPayload("blocked" + i + "@mailinator.com")))
                    .andExpect(status().isBadRequest());
        }

        // 11th request within 1 minute from the same IP is rate-limited
        mockMvc.perform(post("/api/v1/auth/signup")
                        .header("X-Forwarded-For", testIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpPayload("blocked11@mailinator.com")))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("RATE_LIMIT_EXCEEDED"));
    }

    private UserEntity ensureActiveUser(String email, String role) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail(email);
            u.setFullName("Test User");
            u.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
            u.setRole(role);
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            return userRepository.save(u);
        });
    }

    private String signUpPayload(String email) throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "fullName", "Verification Tester",
                "email", email,
                "password", "StrongPass#2026",
                "companyName", "RATVIC QA Operations",
                "jobTitle", "Security Engineer"));
    }
}
