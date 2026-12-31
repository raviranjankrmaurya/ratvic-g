package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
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
import in.ratvic.domain.TotpLoginChallengeEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.domain.WelcomeEmailOutboxEntity;
import in.ratvic.repository.TotpLoginChallengeRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.repository.WelcomeEmailOutboxRepository;
import in.ratvic.security.JwtService;
import in.ratvic.service.EmailService;
import in.ratvic.service.TotpService;
import in.ratvic.service.WelcomeEmailService;
import in.ratvic.web.dto.AuthDtos.TotpEnableResponse;
import in.ratvic.web.dto.AuthDtos.TotpSetupResponse;
import jakarta.servlet.http.Cookie;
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
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class TotpAndWelcomeEmailIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private TotpLoginChallengeRepository loginChallengeRepository;
    @Autowired private WelcomeEmailOutboxRepository welcomeEmailOutboxRepository;
    @Autowired private WelcomeEmailService welcomeEmailService;
    @Autowired private TotpService totpService;
    @Autowired private PasswordEncoder passwordEncoder;

    @MockitoSpyBean
    private EmailService emailService;

    @Test
    void verificationEnqueuesIdempotentWelcomeEmailAndFullTotpLoginFlow() throws Exception {
        String email = "mfa-operator-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";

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

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendVerificationOtpAndLink(org.mockito.ArgumentMatchers.eq(email), anyString(), otpCaptor.capture(), anyString());

        MvcResult verifyRes = mockMvc.perform(post("/api/v1/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "otpCode", otpCaptor.getValue()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.emailVerified").value(true))
                .andExpect(jsonPath("$.user.totpEnabled").value(false))
                .andReturn();

        verify(emailService, times(1)).sendWelcomeEmailDetailed(email, "Meera Nair", "Bharat Supply Systems");
        WelcomeEmailOutboxEntity outbox = welcomeEmailOutboxRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(outbox.getStatus()).isEqualTo("SENT");
        assertThat(outbox.getAttemptCount()).isEqualTo(1);
        assertThat(outbox.getLockedAt()).isNull();
        assertThat(outbox.getLockedBy()).isNull();
        assertThat(outbox.getProviderMessageId()).isNotBlank();

        // Re-enqueue attempt stays idempotent
        welcomeEmailService.enqueueOnVerificationCommit(user.getId(), email, "Meera Nair", "Bharat Supply Systems");
        verify(emailService, times(1)).sendWelcomeEmailDetailed(email, "Meera Nair", "Bharat Supply Systems");

        Cookie accessCookie = verifyRes.getResponse().getCookie("ratvic_access");
        assertThat(accessCookie).isNotNull();

        // Enroll TOTP
        MvcResult setupRes = mockMvc.perform(post("/api/v1/auth/totp/setup").cookie(accessCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.issuer").value("RATVIC"))
                .andReturn();

        JsonNode setupJson = objectMapper.readTree(setupRes.getResponse().getContentAsString());
        String secret = setupJson.get("manualKey").asText();
        DefaultCodeGenerator gen = new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6);
        String validCode = gen.generate(secret, Math.floorDiv(Instant.now().getEpochSecond(), 30L));

        mockMvc.perform(post("/api/v1/auth/totp/confirm")
                        .cookie(accessCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"000000\"}"))
                .andExpect(status().isBadRequest());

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
        assertThat(recoveryCode).hasSize(19); // XXXX-XXXX-XXXX-XXXX

        MvcResult mfaLoginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "StrongPass#2026"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("MFA_REQUIRED"))
                .andExpect(jsonPath("$.mfaRequired").value(true))
                .andReturn();
        assertCookieAbsentOrCleared(mfaLoginRes.getResponse().getCookie("ratvic_access"));
        assertCookieAbsentOrCleared(mfaLoginRes.getResponse().getCookie("ratvic_refresh"));
        Cookie mfaCookie = mfaLoginRes.getResponse().getCookie("ratvic_mfa_challenge");
        assertThat(mfaCookie).isNotNull();

        MvcResult totpVerifyRes = mockMvc.perform(post("/api/v1/auth/verify-totp")
                        .cookie(mfaCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("recoveryCode", recoveryCode))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AUTHENTICATED"))
                .andExpect(jsonPath("$.user.totpEnabled").value(true))
                .andExpect(jsonPath("$.user.remainingRecoveryCodes").value(9))
                .andReturn();

        Cookie mfaAccessCookie = totpVerifyRes.getResponse().getCookie("ratvic_access");
        assertThat(mfaAccessCookie).isNotNull();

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
    void concurrentTotpReplayAndSameChallengeRecoveryConsumptionAllowStrictlyOneWinner() throws Exception {
        UserEntity user = new UserEntity();
        user.setEmail("concurrent-mfa-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in");
        user.setFullName("Concurrent Operator");
        user.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
        user.setEmailVerified(true);
        user.setAccountStatus("ACTIVE");
        user = userRepository.save(user);

        TotpSetupResponse setup = totpService.initiateEnrollment(user.getId(), "127.0.0.1");
        DefaultCodeGenerator gen = new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6);
        long baseStep = Math.floorDiv(Instant.now().getEpochSecond(), 30L) - 1;
        String enrollCode = gen.generate(setup.manualKey(), baseStep);
        TotpEnableResponse enabled = totpService.confirmEnrollment(user.getId(), enrollCode, "127.0.0.1");

        // 1. Concurrent same-challenge verification with same recovery code -> strictly 1 succeeds
        String recoveryChallenge = totpService.createLoginChallenge(user, "PASSWORD");
        String singleRecovery = enabled.recoveryCodes().get(0);

        int threads = 6;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        try {
            CountDownLatch ready = new CountDownLatch(threads);
            CountDownLatch go = new CountDownLatch(1);
            List<Future<Boolean>> results = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                results.add(pool.submit((Callable<Boolean>) () -> {
                    ready.countDown();
                    go.await(5, TimeUnit.SECONDS);
                    try {
                        totpService.verifyLoginChallenge(recoveryChallenge, null, singleRecovery, "127.0.0.1");
                        return true;
                    } catch (Exception ex) {
                        return false;
                    }
                }));
            }
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            go.countDown();

            long successes = 0;
            for (Future<Boolean> f : results) {
                if (Boolean.TRUE.equals(f.get(15, TimeUnit.SECONDS))) {
                    successes++;
                }
            }
            assertThat(successes).isEqualTo(1L);
            assertThat(totpService.getStatus(user.getId()).remainingRecoveryCodes()).isEqualTo(9);

            // 2. Concurrent replay across TWO independent challenges using same TOTP step -> strictly 1 succeeds
            String nextStepCode = gen.generate(setup.manualKey(), baseStep + 1);
            String cA = totpService.createLoginChallenge(user, "PASSWORD");
            // Create second challenge row directly to allow simultaneous multi-session submission
            TotpLoginChallengeEntity cBEntity = new TotpLoginChallengeEntity();
            String rawCB = "concurrent-challenge-b-" + UUID.randomUUID();
            cBEntity.setUserId(user.getId());
            cBEntity.setTokenHash(JwtService.sha256Hex(rawCB));
            cBEntity.setLoginMethod("OAUTH_GOOGLE");
            cBEntity.setExpiresAt(Instant.now().plusSeconds(300));
            loginChallengeRepository.save(cBEntity);

            CountDownLatch ready2 = new CountDownLatch(2);
            CountDownLatch go2 = new CountDownLatch(1);
            Future<Boolean> rA = pool.submit(() -> {
                ready2.countDown();
                go2.await(5, TimeUnit.SECONDS);
                try {
                    totpService.verifyLoginChallenge(cA, nextStepCode, null, "127.0.0.1");
                    return true;
                } catch (Exception ex) {
                    return false;
                }
            });
            Future<Boolean> rB = pool.submit(() -> {
                ready2.countDown();
                go2.await(5, TimeUnit.SECONDS);
                try {
                    totpService.verifyLoginChallenge(rawCB, nextStepCode, null, "127.0.0.1");
                    return true;
                } catch (Exception ex) {
                    return false;
                }
            });
            assertThat(ready2.await(5, TimeUnit.SECONDS)).isTrue();
            go2.countDown();

            int totpWins = (Boolean.TRUE.equals(rA.get(15, TimeUnit.SECONDS)) ? 1 : 0)
                    + (Boolean.TRUE.equals(rB.get(15, TimeUnit.SECONDS)) ? 1 : 0);
            assertThat(totpWins).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void scheduledChallengeCleanupDeletesOnlyOldExpiredAndConsumedRecordsInBatches() {
        UserEntity user = new UserEntity();
        user.setEmail("cleanup-mfa-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in");
        user.setFullName("Cleanup User");
        user.setEmailVerified(true);
        user.setAccountStatus("ACTIVE");
        user = userRepository.save(user);

        Instant now = Instant.now();

        TotpLoginChallengeEntity oldConsumed = new TotpLoginChallengeEntity();
        oldConsumed.setUserId(user.getId());
        oldConsumed.setTokenHash(JwtService.sha256Hex("old-consumed-" + UUID.randomUUID()));
        oldConsumed.setExpiresAt(now.minusSeconds(100_000));
        oldConsumed.setUsedAt(now.minusSeconds(90_000));
        oldConsumed = loginChallengeRepository.save(oldConsumed);

        TotpLoginChallengeEntity oldExpired = new TotpLoginChallengeEntity();
        oldExpired.setUserId(user.getId());
        oldExpired.setTokenHash(JwtService.sha256Hex("old-expired-" + UUID.randomUUID()));
        oldExpired.setExpiresAt(now.minusSeconds(7_200));
        oldExpired = loginChallengeRepository.save(oldExpired);

        TotpLoginChallengeEntity freshActive = new TotpLoginChallengeEntity();
        freshActive.setUserId(user.getId());
        freshActive.setTokenHash(JwtService.sha256Hex("fresh-active-" + UUID.randomUUID()));
        freshActive.setExpiresAt(now.plusSeconds(300));
        freshActive = loginChallengeRepository.save(freshActive);

        int deleted = totpService.cleanupExpiredAndConsumedChallenges(
                now.minusSeconds(86_400),
                now.minusSeconds(3_600),
                100);

        assertThat(deleted).isGreaterThanOrEqualTo(2);
        assertThat(loginChallengeRepository.findById(oldConsumed.getId())).isEmpty();
        assertThat(loginChallengeRepository.findById(oldExpired.getId())).isEmpty();
        assertThat(loginChallengeRepository.findById(freshActive.getId())).isPresent();
    }

    @Test
    void welcomeOutboxConcurrentDispatchAndStaleSendingCrashRecoverySendExactlyOnce() throws Exception {
        String email = "concurrent-welcome-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        UserEntity user = new UserEntity();
        user.setEmail(email);
        user.setFullName("Vikram Rao");
        user.setEmailVerified(true);
        user.setAccountStatus("ACTIVE");
        user = userRepository.save(user);

        WelcomeEmailOutboxEntity pending = new WelcomeEmailOutboxEntity();
        pending.setId(UUID.randomUUID());
        pending.setUserId(user.getId());
        pending.setRecipientEmail(email);
        pending.setFullName("Vikram Rao");
        pending.setOrganizationName("Precision Gears Ltd");
        pending.setStatus("PENDING");
        pending.setNextAttemptAt(Instant.now().minusSeconds(10));
        welcomeEmailOutboxRepository.save(pending);

        AtomicInteger sends = new AtomicInteger(0);
        doAnswer(inv -> {
            sends.incrementAndGet();
            Thread.sleep(60); // Simulate slow Resend API response outside DB locks
            return new EmailService.SendEmailResult(true, "resend-concurrent-ok", null);
        }).when(emailService).sendWelcomeEmailDetailed(email, "Vikram Rao", "Precision Gears Ltd");

        int workers = 4;
        ExecutorService pool = Executors.newFixedThreadPool(workers);
        try {
            CountDownLatch ready = new CountDownLatch(workers);
            CountDownLatch go = new CountDownLatch(1);
            List<Future<?>> futures = new ArrayList<>();
            for (int i = 0; i < workers; i++) {
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    try {
                        go.await(5, TimeUnit.SECONDS);
                    } catch (InterruptedException ignored) {
                    }
                    welcomeEmailService.retryPendingWelcomeEmails();
                }));
            }
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            go.countDown();
            for (Future<?> f : futures) {
                f.get(15, TimeUnit.SECONDS);
            }
        } finally {
            pool.shutdownNow();
        }

        assertThat(sends.get()).isEqualTo(1);
        WelcomeEmailOutboxEntity saved = welcomeEmailOutboxRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(saved.getStatus()).isEqualTo("SENT");
        assertThat(saved.getLockedAt()).isNull();
        assertThat(saved.getLockedBy()).isNull();

        // Stale SENDING crash recovery
        String crashEmail = "crash-recover-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        UserEntity crashUser = new UserEntity();
        crashUser.setEmail(crashEmail);
        crashUser.setFullName("Anita Desai");
        crashUser.setEmailVerified(true);
        crashUser.setAccountStatus("ACTIVE");
        crashUser = userRepository.save(crashUser);

        WelcomeEmailOutboxEntity staleSending = new WelcomeEmailOutboxEntity();
        staleSending.setId(UUID.randomUUID());
        staleSending.setUserId(crashUser.getId());
        staleSending.setRecipientEmail(crashEmail);
        staleSending.setFullName("Anita Desai");
        staleSending.setStatus("SENDING");
        staleSending.setLockedAt(Instant.now().minusSeconds(600));
        staleSending.setLockedBy("dead-worker-1");
        welcomeEmailOutboxRepository.save(staleSending);

        doReturn(new EmailService.SendEmailResult(true, "resend-recovered-1", null))
                .when(emailService).sendWelcomeEmailDetailed(crashEmail, "Anita Desai", null);

        welcomeEmailService.retryPendingWelcomeEmails();
        WelcomeEmailOutboxEntity recovered = welcomeEmailOutboxRepository.findByUserId(crashUser.getId()).orElseThrow();
        assertThat(recovered.getStatus()).isEqualTo("SENT");
        assertThat(recovered.getProviderMessageId()).isEqualTo("resend-recovered-1");
        assertThat(recovered.getLockedAt()).isNull();
    }

    @Test
    void retriesWelcomeEmailWhenResendFailsTransiently() {
        String email = "retry-welcome-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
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

        firstTry.setNextAttemptAt(Instant.now().minusSeconds(5));
        welcomeEmailOutboxRepository.save(firstTry);

        welcomeEmailService.retryPendingWelcomeEmails();

        WelcomeEmailOutboxEntity retried = welcomeEmailOutboxRepository.findByUserId(user.getId()).orElseThrow();
        assertThat(retried.getStatus()).isEqualTo("SENT");
        assertThat(retried.getAttemptCount()).isEqualTo(2);
        assertThat(retried.getProviderMessageId()).isEqualTo("resend-msg-999");
    }

    private static void assertCookieAbsentOrCleared(Cookie cookie) {
        if (cookie == null) {
            return;
        }
        assertThat(cookie.getValue()).isNullOrEmpty();
        assertThat(cookie.getMaxAge()).isZero();
    }
}
