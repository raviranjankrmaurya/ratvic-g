package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.service.EmailService;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class AuthIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoSpyBean
    private EmailService emailService;

    @Test
    void fullAuthLifecycleAndTokenFamilyProtection() throws Exception {
        String email = "architect@ratvic-test.in";

        // 1. Protected endpoints reject unauthenticated calls
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/onboarding"))
                .andExpect(status().isUnauthorized());

        // 2. Register account
        String signUpJson = objectMapper.writeValueAsString(Map.of(
                "fullName", "Ananya Rao",
                "email", email,
                "password", "StrongPass#2026",
                "companyName", "Apex Precision Mfg",
                "jobTitle", "VP Operations"
        ));

        mockMvc.perform(post("/api/v1/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("VERIFICATION_REQUIRED"));

        // 3. Duplicate email rejected with 409
        mockMvc.perform(post("/api/v1/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signUpJson))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_ALREADY_REGISTERED"));

        // 4. Unverified login blocked with 403
        String loginJson = objectMapper.writeValueAsString(Map.of(
                "email", email,
                "password", "StrongPass#2026"
        ));
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        // Capture real 6-digit OTP issued to EmailService
        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> tokenCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).sendVerificationOtpAndLink(
                anyString(), anyString(), otpCaptor.capture(), tokenCaptor.capture());
        String issuedOtp = otpCaptor.getValue();
        assertThat(issuedOtp).matches("^[0-9]{6}$");

        // 5. Wrong OTP increments attempts
        mockMvc.perform(post("/api/v1/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "otpCode", "000000"))))
                .andExpect(status().isBadRequest());

        // 6. Valid OTP verifies user and issues HttpOnly cookies
        MvcResult verifyResult = mockMvc.perform(post("/api/v1/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "otpCode", issuedOtp))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.emailVerified").value(true))
                .andReturn();

        Cookie accessCookie = verifyResult.getResponse().getCookie("ratvic_access");
        Cookie refreshCookie = verifyResult.getResponse().getCookie("ratvic_refresh");
        assertThat(accessCookie).isNotNull();
        assertThat(refreshCookie).isNotNull();
        assertThat(accessCookie.isHttpOnly()).isTrue();
        assertThat(refreshCookie.isHttpOnly()).isTrue();

        // 7. Access protected /me and save onboarding
        mockMvc.perform(get("/api/v1/auth/me").cookie(accessCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));

        mockMvc.perform(post("/api/v1/onboarding")
                        .cookie(accessCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyName", "Apex Precision Mfg",
                                "industry", "Manufacturing",
                                "teamSize", "201-500",
                                "primaryUseCase", "Invoice & PO Reconciliation",
                                "erpSystems", List.of("SAP S/4HANA"),
                                "deploymentPreference", "Dedicated VPC",
                                "complianceRequirements", List.of("ISO 27001"),
                                "skip", false
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(true))
                .andExpect(jsonPath("$.redirectUrl").value("https://app.ratvic.in"));

        // 8. Refresh rotates token; reusing old refresh revokes family
        MvcResult refreshRes = mockMvc.perform(post("/api/v1/auth/refresh").cookie(refreshCookie))
                .andExpect(status().isOk())
                .andReturn();
        Cookie rotatedRefresh = refreshRes.getResponse().getCookie("ratvic_refresh");
        assertThat(rotatedRefresh).isNotNull();
        assertThat(rotatedRefresh.getValue()).isNotEqualTo(refreshCookie.getValue());

        // Reusing stale refresh token must fail and revoke the whole family
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(refreshCookie))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REFRESH_TOKEN_REUSED"));

        mockMvc.perform(post("/api/v1/auth/refresh").cookie(rotatedRefresh))
                .andExpect(status().isUnauthorized());

        // 9. Password reset flow (unregistered rejected; registered sends OTP + link; both OTP and token reset work)
        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "not-registered@acme.example"))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("USER_NOT_REGISTERED"));

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESET_OTP_SENT"));

        ArgumentCaptor<String> resetOtpCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> resetTokenCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).sendPasswordResetOtpAndLink(
                anyString(), anyString(), resetOtpCaptor.capture(), resetTokenCaptor.capture());

        // Verify password reset via 6-digit OTP
        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "otpCode", resetOtpCaptor.getValue(),
                                "newPassword", "TempPass#2026"
                        ))))
                .andExpect(status().isOk());

        // Issue a second recovery challenge and verify reset via token link
        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk());

        verify(emailService, atLeastOnce()).sendPasswordResetOtpAndLink(
                anyString(), anyString(), resetOtpCaptor.capture(), resetTokenCaptor.capture());

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", resetTokenCaptor.getValue(),
                                "newPassword", "RotatedPass#2026"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "RotatedPass#2026"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AUTHENTICATED"))
                .andExpect(jsonPath("$.user.organizationName").value("Apex Precision Mfg"))
                .andExpect(jsonPath("$.user.organizationId").isNotEmpty());

        // 10. Security headers & active session management
        MvcResult reloginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "RotatedPass#2026"
                        ))))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andReturn();

        Cookie freshAccess = reloginRes.getResponse().getCookie("ratvic_access");
        MvcResult sessionsRes = mockMvc.perform(get("/api/v1/auth/sessions").cookie(freshAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").isNotEmpty())
                .andReturn();

        String sessionId = objectMapper.readTree(sessionsRes.getResponse().getContentAsString())
                .get(0).get("id").asText();

        mockMvc.perform(delete("/api/v1/auth/sessions/" + sessionId).cookie(freshAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SESSION_REVOKED"));

        mockMvc.perform(post("/api/v1/auth/sessions/revoke-all").cookie(freshAccess))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ALL_SESSIONS_REVOKED"));
    }

    @Test
    void businessAndEnterpriseEmailLoginMatrixAndPortalRoleIsolation() throws Exception {
        String rawPass = "EnterprisePass#2026";
        List<String> validLoginEmails = List.of(
                "employee@company.com",
                "accounts@company.in",
                "admin@manufacturing-company.com",
                "finance@exportcompany.in",
                "user@custom-domain.org",
                "qa.member@gmail.com",
                "ops.member@outlook.com",
                "ap.member@zoho.com"
        );

        for (String email : validLoginEmails) {
            UserEntity entity = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
                UserEntity u = new UserEntity();
                u.setEmail(email);
                u.setFullName(email.split("@")[0]);
                u.setPasswordHash(passwordEncoder.encode(rawPass));
                u.setRole(email.startsWith("admin@") ? "ADMIN"
                        : (email.startsWith("finance@") ? "CRM_MANAGER" : "MEMBER"));
                u.setAccountStatus("ACTIVE");
                u.setEmailVerified(true);
                u.setEmailVerifiedAt(Instant.now());
                return userRepository.save(u);
            });
            assertThat(entity.getId()).isNotNull();

            // Standard login
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "email", email,
                                    "password", rawPass
                            ))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("AUTHENTICATED"))
                    .andExpect(jsonPath("$.user.email").value(email));
        }

        // Mixed-case, leading/trailing whitespace, and trailing-dot business email login
        MvcResult corpMemberRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "  Employee@Company.COM.  ",
                                "password", rawPass
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("employee@company.com"))
                .andReturn();
        Cookie memberCookie = corpMemberRes.getResponse().getCookie("ratvic_access");
        assertThat(memberCookie).isNotNull();

        MvcResult crmRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "  FINANCE@ExportCompany.in ",
                                "password", rawPass
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("CRM_MANAGER"))
                .andReturn();
        Cookie crmCookie = crmRes.getResponse().getCookie("ratvic_access");

        MvcResult adminRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "ADMIN@manufacturing-company.com",
                                "password", rawPass
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andReturn();
        Cookie adminCookie = adminRes.getResponse().getCookie("ratvic_access");

        // Role-based API isolation
        mockMvc.perform(get("/api/v1/app/overview").cookie(memberCookie)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/crm/overview").cookie(memberCookie)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(memberCookie)).andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/crm/overview").cookie(crmCookie)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(crmCookie)).andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/overview").cookie(adminCookie)).andExpect(status().isOk());

        // Wrong password and disabled account
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "accounts@company.in",
                                "password", "WrongPass#2026"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));

        UserEntity disabledUser = new UserEntity();
        disabledUser.setEmail("disabled.corp@custom-domain.org");
        disabledUser.setFullName("Disabled Corp");
        disabledUser.setPasswordHash(passwordEncoder.encode(rawPass));
        disabledUser.setRole("MEMBER");
        disabledUser.setAccountStatus("DISABLED");
        disabledUser.setEmailVerified(true);
        userRepository.save(disabledUser);

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "disabled.corp@custom-domain.org",
                                "password", rawPass
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"));
    }
}
