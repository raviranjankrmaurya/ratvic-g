package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.code.HashingAlgorithm;
import in.ratvic.domain.UserEntity;
import in.ratvic.domain.WelcomeEmailOutboxEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.repository.WelcomeEmailOutboxRepository;
import in.ratvic.service.EmailService;
import in.ratvic.service.WelcomeEmailService;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class TotpAndWelcomeEmailIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WelcomeEmailOutboxRepository welcomeEmailOutboxRepository;

    @Autowired
    private WelcomeEmailService welcomeEmailService;

    @MockitoSpyBean
    private EmailService emailService;

    @Test
    void verificationEnqueuesIdempotentWelcomeEmailAndFullTotpLoginFlow() throws Exception {
        String email = "mfa-operator@ratvic-test.in";

        // 1. Sign up (unverified): no welcome email should be sent or queued yet
        mockMvc.perform(post("/api/v1/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Meera Nair",
                                "email", email,
                                "password", "StrongPass#2026",
                                "companyName", "Bharat Supply Systems",
                                "jobTitle", "Controller"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("VERIFICATION_REQUIRED"));

        UserEntity user = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(welcomeEmailOutboxRepository.existsByUserId(user.getId())).isFalse();
        verify(emailService, never()).sendWelcomeEmailDetailed(anyString(), anyString(), any());

        // Capture OTP and verify
        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendVerificationOtpAndLink(anyString(), anyString(), otpCaptor.capture(), anyString());

        MvcResult verifyRes = mockMvc.perform(post("/api/v1/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "otpCode", otpCaptor.getValue()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.emailVerified").value(true))
                .andExpect(jsonPath("$.user.totpEnabled").value(false))
                .andReturn();

        // 2. Welcome email queued and dispatched exactly once post-verification
        verify(emailService, times(1)).sendWelcomeEmailDetailed(email, "Meera Nair", "Bharat Supply Systems");
        WelcomeEmailOutboxEntity outbox = welcomeEmailOutboxRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(outbox.getStatus()).isEqualTo("SENT");
        assertThat(outbox.getAttemptCount()).isEqualTo(1);
        assertThat(outbox.getProviderMessageId()).isNotBlank();

        // Re-enqueue attempt stays idempotent
        welcomeEmailService.enqueueOnVerificationCommit(user.getId(), email, "Meera Nair", "Bharat Supply Systems");
        verify(emailService, times(1)).sendWelcomeEmailDetailed(anyString(), anyString(), any());

        Cookie accessCookie = verifyRes.getResponse().getCookie("ratvic_access");
        assertThat(accessCookie).isNotNull();

        // 3. Enroll TOTP
        MvcResult setupRes = mockMvc.perform(post("/api/v1/auth/totp/setup")
                        .cookie(accessCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.issuer").value("RATVIC"))
                .andReturn();

        JsonNode setupJson = objectMapper.readTree(setupRes.getResponse().getContentAsString());
        String secret = setupJson.get("manualKey").asText();
        assertThat(setupJson.get("qrCodeDataUri").asText()).startsWith("data:image/png;base64,");

        DefaultCodeGenerator gen = new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6);
        String validCode = gen.generate(secret, Math.floorDiv(Instant.now().getEpochSecond(), 30L));

        // Wrong code fails confirm
        mockMvc.perform(post("/api/v1/auth/totp/confirm")
                        .cookie(accessCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"000000\"}"))
                .andExpect(status().isBadRequest());

        // Valid code enables 2FA and returns 10 recovery codes
        MvcResult enableRes = mockMvc.perform(post("/api/v1/auth/totp/confirm")
                        .cookie(accessCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", validCode))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.recoveryCodes.length()").value(10))
                .andReturn();

        String recoveryCode = objectMapper.readTree(enableRes.getResponse().getContentAsString())
                .get("recoveryCodes").get(0).asText();

        // 4. Password login stops at MFA_REQUIRED and sets NO auth cookies
        MvcResult mfaLoginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "StrongPass#2026"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("MFA_REQUIRED"))
                .andExpect(jsonPath("$.mfaRequired").value(true))
                .andExpect(jsonPath("$.challengeToken").isNotEmpty())
                .andReturn();
        assertThat(mfaLoginRes.getResponse().getCookie("ratvic_access")).isNull();
        assertThat(mfaLoginRes.getResponse().getCookie("ratvic_refresh")).isNull();

        String challengeToken = objectMapper.readTree(mfaLoginRes.getResponse().getContentAsString())
                .get("challengeToken").asText();

        // Complete login via recovery code
        MvcResult totpVerifyRes = mockMvc.perform(post("/api/v1/auth/verify-totp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "challengeToken", challengeToken,
                                "recoveryCode", recoveryCode))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AUTHENTICATED"))
                .andExpect(jsonPath("$.user.totpEnabled").value(true))
                .andExpect(jsonPath("$.user.remainingRecoveryCodes").value(9))
                .andReturn();

        Cookie mfaAccessCookie = totpVerifyRes.getResponse().getCookie("ratvic_access");
        assertThat(mfaAccessCookie).isNotNull();

        // Disable via remaining recovery code + current password
        String recoveryCode2 = objectMapper.readTree(enableRes.getResponse().getContentAsString())
                .get("recoveryCodes").get(1).asText();
        mockMvc.perform(post("/api/v1/auth/totp/disable")
                        .cookie(mfaAccessCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "StrongPass#2026",
                                "recoveryCode", recoveryCode2))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("TOTP_DISABLED"))
                .andExpect(jsonPath("$.user.totpEnabled").value(false));

        mockMvc.perform(get("/api/v1/auth/totp/status").cookie(mfaAccessCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));
    }

    @Test
    void retriesWelcomeEmailWhenResendFailsTransiently() {
        String email = "retry-welcome@ratvic-test.in";
        UserEntity user = new UserEntity();
        user.setEmail(email);
        user.setFullName("Karan Verma");
        user.setEmailVerified(true);
        user.setAccountStatus("ACTIVE");
        user = userRepository.save(user);

        doReturn(new EmailService.SendEmailResult(false, null, "429 Rate limit"))
                .doReturn(new EmailService.SendEmailResult(true, "resend-msg-999", null))
                .when(emailService).sendWelcomeEmailDetailed(email, "Karan Verma", "Karan Export");

        welcomeEmailService.enqueueOnVerificationCommit(user.getId(), email, "Karan Verma", "Karan Export");

        WelcomeEmailOutboxEntity firstTry = welcomeEmailOutboxRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(firstTry.getStatus()).isEqualTo("RETRY");
        assertThat(firstTry.getAttemptCount()).isEqualTo(1);
        assertThat(firstTry.getLastError()).contains("429 Rate limit");

        // Make entry due now and run scheduled retry
        firstTry.setNextAttemptAt(Instant.now().minusSeconds(5));
        welcomeEmailOutboxRepository.save(firstTry);

        welcomeEmailService.retryPendingWelcomeEmails();

        WelcomeEmailOutboxEntity retried = welcomeEmailOutboxRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(retried.getStatus()).isEqualTo("SENT");
        assertThat(retried.getAttemptCount()).isEqualTo(2);
        assertThat(retried.getProviderMessageId()).isEqualTo("resend-msg-999");
    }
}
