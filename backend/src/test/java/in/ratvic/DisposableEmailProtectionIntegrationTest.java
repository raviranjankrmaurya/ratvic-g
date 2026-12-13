package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.SystemConfigurationEntity;
import in.ratvic.repository.SystemConfigurationRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.service.AdminSystemHealthService;
import in.ratvic.service.AuditService;
import in.ratvic.service.EmailDomainSecurityService;
import in.ratvic.web.exception.ApiException;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

class DisposableEmailProtectionIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SystemConfigurationRepository configRepository;

    @Autowired
    private AdminSystemHealthService systemHealthService;

    @Autowired
    private AuditService auditService;

    @Autowired
    private EmailDomainSecurityService emailDomainSecurityService;

    @Test
    void blocksDisposableEmailsAndPermitsLegitimateProviders() throws Exception {
        assertThat(emailDomainSecurityService.loadedDomainCount()).isGreaterThanOrEqualTo(250);

        String[] disposableAddresses = {
            "ops-check@mailinator.com",
            "temp.user@yopmail.com",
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
                    .andExpect(jsonPath("$.code").value("DISPOSABLE_EMAIL_NOT_ALLOWED"));

            assertThat(userRepository.existsByEmailIgnoreCase(email)).isFalse();
        }

        // Standard Gmail provider is accepted
        String gmail = "ratvic.qa.verified@gmail.com";
        mockMvc.perform(post("/api/v1/auth/signup")
                        .header("X-Forwarded-For", "198.51.100.30")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpPayload(gmail)))
                .andExpect(status().isCreated());
        assertThat(userRepository.existsByEmailIgnoreCase(gmail)).isTrue();

        // Business domain with mixed case is normalized and accepted
        String corpMixed = "OpsLead@Acme-Industrial-Systems.IN";
        mockMvc.perform(post("/api/v1/auth/signup")
                        .header("X-Forwarded-For", "198.51.100.31")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpPayload(corpMixed)))
                .andExpect(status().isCreated());
        assertThat(userRepository.existsByEmailIgnoreCase("opslead@acme-industrial-systems.in")).isTrue();
        assertThat(emailDomainSecurityService.normalizeAndValidateForSignup(
                "  OpsLead@Acme-Industrial-Systems.IN.  ", "198.51.100.31"))
                .isEqualTo("opslead@acme-industrial-systems.in");

        // Duplicate registration returns 409 Conflict
        mockMvc.perform(post("/api/v1/auth/signup")
                        .header("X-Forwarded-For", "198.51.100.32")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpPayload("opslead@acme-industrial-systems.in")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_REGISTERED"));

        // Invalid syntax fails cleanly with 400
        mockMvc.perform(post("/api/v1/auth/signup")
                        .header("X-Forwarded-For", "198.51.100.33")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpPayload("not-an-email-address")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void honorsAdminAllowlistAndMxVerificationStrategy() throws Exception {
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
            configRepository.deleteById(EmailDomainSecurityService.ALLOWLIST_CONFIG_KEY);
            configRepository.flush();
        }

        // Verify MX strategy enforcement with controlled mock resolvers (zero external DNS calls)
        RatvicProperties props = new RatvicProperties();
        props.getAuth().setVerifyEmailMx(true);

        EmailDomainSecurityService noMailboxSvc = new EmailDomainSecurityService(
                props,
                systemHealthService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.INVALID_NO_MAILBOX);
        assertThatThrownBy(() -> noMailboxSvc.normalizeAndValidateForSignup(
                "user@nonexistent-corp-domain.example", "198.51.100.41"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("does not appear to accept email");

        EmailDomainSecurityService transientDnsFailureSvc = new EmailDomainSecurityService(
                props,
                systemHealthService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.INDETERMINATE);
        assertThat(transientDnsFailureSvc.normalizeAndValidateForSignup(
                "finance@trusted-enterprise.com", "198.51.100.42"))
                .isEqualTo("finance@trusted-enterprise.com");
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

    private String signUpPayload(String email) throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "fullName", "Verification Tester",
                "email", email,
                "password", "StrongPass#2026",
                "companyName", "RATVIC QA Operations",
                "jobTitle", "Security Engineer"));
    }
}
