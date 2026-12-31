package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.code.HashingAlgorithm;
import dev.samstevens.totp.time.TimeProvider;
import in.ratvic.domain.TotpLoginChallengeEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.domain.UserTotpRecoveryCodeEntity;
import in.ratvic.repository.TotpLoginChallengeRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.repository.UserTotpRecoveryCodeRepository;
import in.ratvic.security.JwtService;
import in.ratvic.service.AiCredentialCryptoService;
import in.ratvic.service.AuditService;
import in.ratvic.service.TotpCryptoService;
import in.ratvic.service.TotpService;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class TotpServiceUnitTest {

    private final String keyV1 = Base64.getEncoder().encodeToString(new byte[32]);
    private final String keyV2 = generateKeyB64((byte) 7);
    private final String pepperV1 = "unit-test-totp-recovery-pepper-v1-secret";
    private Map<UUID, UserEntity> users;
    private Map<UUID, List<UserTotpRecoveryCodeEntity>> recoveryByUser;
    private Map<String, TotpLoginChallengeEntity> challengeByHash;
    private AtomicLong epochSeconds;
    private PasswordEncoder passwordEncoder;
    private TotpService totpService;
    private DefaultCodeGenerator codeGen;

    private static String generateKeyB64(byte fill) {
        byte[] b = new byte[32];
        Arrays.fill(b, fill);
        return Base64.getEncoder().encodeToString(b);
    }

    @BeforeEach
    void setUp() {
        users = new HashMap<>();
        recoveryByUser = new HashMap<>();
        challengeByHash = new HashMap<>();
        epochSeconds = new AtomicLong(1_767_000_000L);
        passwordEncoder = new BCryptPasswordEncoder(4);
        codeGen = new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6);

        UserRepository userRepo = buildUserRepoMock();
        UserTotpRecoveryCodeRepository recoveryRepo = buildRecoveryRepoMock();
        TotpLoginChallengeRepository challengeRepo = buildChallengeRepoMock();
        AuditService auditService = mock(AuditService.class);
        TotpCryptoService crypto = new TotpCryptoService(keyV1, "k1", "");
        TimeProvider tp = epochSeconds::get;
        Clock clock = Clock.fixed(Instant.ofEpochSecond(epochSeconds.get()), ZoneOffset.UTC);

        totpService = new TotpService(
                userRepo, recoveryRepo, challengeRepo, passwordEncoder, auditService,
                crypto, pepperV1, 1, "", tp, clock);
    }

    private UserRepository buildUserRepoMock() {
        UserRepository userRepo = mock(UserRepository.class);
        when(userRepo.findById(any())).thenAnswer(inv -> Optional.ofNullable(users.get(inv.<UUID>getArgument(0))));
        when(userRepo.findLockedById(any())).thenAnswer(inv -> Optional.ofNullable(users.get(inv.<UUID>getArgument(0))));
        when(userRepo.save(any())).thenAnswer(inv -> {
            UserEntity u = inv.getArgument(0);
            users.put(u.getId(), u);
            return u;
        });
        when(userRepo.advanceTotpStepIfNewer(any(), anyLong(), any())).thenAnswer(inv -> {
            UUID uid = inv.getArgument(0);
            long step = inv.getArgument(1);
            UserEntity u = users.get(uid);
            if (u == null || !u.isTotpEnabled()) return 0;
            if (u.getTotpLastVerifiedStep() != null && step <= u.getTotpLastVerifiedStep()) return 0;
            u.setTotpLastVerifiedStep(step);
            u.setTotpFailedAttempts(0);
            u.setTotpLockedUntil(null);
            return 1;
        });
        when(userRepo.incrementTotpFailuresAtomically(any(), anyInt(), any(), any())).thenAnswer(inv -> {
            UUID uid = inv.getArgument(0);
            int max = inv.getArgument(1);
            Instant lockUntil = inv.getArgument(2);
            UserEntity u = users.get(uid);
            if (u == null) return 0;
            int next = u.getTotpFailedAttempts() + 1;
            u.setTotpFailedAttempts(next);
            if (next >= max) u.setTotpLockedUntil(lockUntil);
            return 1;
        });
        return userRepo;
    }

    private UserTotpRecoveryCodeRepository buildRecoveryRepoMock() {
        UserTotpRecoveryCodeRepository recoveryRepo = mock(UserTotpRecoveryCodeRepository.class);
        when(recoveryRepo.findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(any()))
                .thenAnswer(inv -> recoveryByUser.getOrDefault(inv.<UUID>getArgument(0), List.of()).stream()
                        .filter(r -> r.getUsedAt() == null).toList());
        when(recoveryRepo.countByUserIdAndUsedAtIsNull(any()))
                .thenAnswer(inv -> recoveryByUser.getOrDefault(inv.<UUID>getArgument(0), List.of()).stream()
                        .filter(r -> r.getUsedAt() == null).count());
        org.mockito.Mockito.doAnswer(inv -> {
            recoveryByUser.remove(inv.<UUID>getArgument(0));
            return null;
        }).when(recoveryRepo).deleteByUserId(any());
        when(recoveryRepo.saveAll(org.mockito.ArgumentMatchers.anyList())).thenAnswer(inv -> {
            List<UserTotpRecoveryCodeEntity> rows = inv.getArgument(0);
            if (!rows.isEmpty()) {
                recoveryByUser.put(rows.get(0).getUserId(), new ArrayList<>(rows));
            }
            return rows;
        });
        when(recoveryRepo.consumeUnusedCode(any(), any(), any())).thenAnswer(inv -> {
            UUID cid = inv.getArgument(0);
            UUID uid = inv.getArgument(1);
            Instant now = inv.getArgument(2);
            for (UserTotpRecoveryCodeEntity r : recoveryByUser.getOrDefault(uid, List.of())) {
                if (r.getId().equals(cid) && r.getUsedAt() == null) {
                    r.setUsedAt(now);
                    return 1;
                }
            }
            return 0;
        });
        return recoveryRepo;
    }

    private TotpLoginChallengeRepository buildChallengeRepoMock() {
        TotpLoginChallengeRepository challengeRepo = mock(TotpLoginChallengeRepository.class);
        when(challengeRepo.save(any())).thenAnswer(inv -> {
            TotpLoginChallengeEntity c = inv.getArgument(0);
            challengeByHash.put(c.getTokenHash(), c);
            return c;
        });
        when(challengeRepo.findByTokenHash(anyString())).thenAnswer(inv ->
                Optional.ofNullable(challengeByHash.get(inv.<String>getArgument(0))));
        when(challengeRepo.findLockedByTokenHash(anyString())).thenAnswer(inv ->
                Optional.ofNullable(challengeByHash.get(inv.<String>getArgument(0))));
        when(challengeRepo.markUsedIfActive(any(), any())).thenAnswer(inv -> {
            UUID cid = inv.getArgument(0);
            Instant now = inv.getArgument(1);
            for (TotpLoginChallengeEntity c : challengeByHash.values()) {
                if (c.getId().equals(cid) && c.getUsedAt() == null && c.getExpiresAt().isAfter(now)) {
                    c.setUsedAt(now);
                    return 1;
                }
            }
            return 0;
        });
        when(challengeRepo.incrementAttemptsIfActive(any())).thenAnswer(inv -> {
            UUID cid = inv.getArgument(0);
            for (TotpLoginChallengeEntity c : challengeByHash.values()) {
                if (c.getId().equals(cid) && c.getUsedAt() == null && c.getAttempts() < c.getMaxAttempts()) {
                    c.setAttempts(c.getAttempts() + 1);
                    return 1;
                }
            }
            return 0;
        });
        return challengeRepo;
    }

    private UserEntity createUser(String password) {
        UserEntity u = new UserEntity();
        u.setId(UUID.randomUUID());
        u.setEmail("security@ratvic-test.in");
        u.setFullName("Raviranjan Kumar");
        u.setEmailVerified(true);
        u.setAccountStatus("ACTIVE");
        u.setPasswordHash(passwordEncoder.encode(password));
        users.put(u.getId(), u);
        return u;
    }

    @Test
    void enrollConfirmReplayProtection80BitHmacRecoveryAndDisableFlow() throws Exception {
        UserEntity user = createUser("StrongPass#2026");

        TotpSetupResponse setup = totpService.initiateEnrollment(user.getId(), "127.0.0.1");
        assertThat(setup.qrCodeDataUri()).startsWith("data:image/png;base64,");
        assertThat(setup.manualKey()).isNotBlank();
        assertThat(user.getTotpPendingSecretEncrypted()).startsWith("v2.k1.");

        long step0 = Math.floorDiv(epochSeconds.get(), 30L);
        String code0 = codeGen.generate(setup.manualKey(), step0);

        TotpEnableResponse enabled = totpService.confirmEnrollment(user.getId(), code0, "127.0.0.1");
        assertThat(enabled.enabled()).isTrue();
        assertThat(enabled.recoveryCodes()).hasSize(10);
        assertThat(enabled.recoveryCodes()).allSatisfy(rc ->
                assertThat(rc).matches("^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}(-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}){3}$"));
        assertThat(user.getTotpSecretEncrypted()).startsWith("v2.k1.");
        assertThat(recoveryByUser.get(user.getId())).allSatisfy(r -> {
            assertThat(r.getCodeHash()).startsWith("v1:");
            assertThat(r.getKeyVersion()).isEqualTo(1);
        });

        // Replaying same step code in same 30s window is blocked
        String challenge1 = totpService.createLoginChallenge(user, "PASSWORD");
        assertThatThrownBy(() -> totpService.verifyLoginChallenge(challenge1, code0, null, "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_CODE_REPLAYED");

        // Advancing 30s yields next step code which succeeds and consumes challenge1
        epochSeconds.addAndGet(30L);
        String code1 = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        UserEntity loggedIn = totpService.verifyLoginChallenge(challenge1, code1, null, "127.0.0.1");
        assertThat(loggedIn.getId()).isEqualTo(user.getId());

        // Inspecting or re-submitting consumed challenge fails
        assertThat(totpService.inspectLoginChallenge(challenge1).pending()).isFalse();

        // Single-use recovery code works once and fails if reused
        String challenge2 = totpService.createLoginChallenge(user, "PASSWORD");
        String firstRecovery = enabled.recoveryCodes().get(0);
        totpService.verifyLoginChallenge(challenge2, null, firstRecovery, "127.0.0.1");
        assertThat(totpService.getStatus(user.getId()).remainingRecoveryCodes()).isEqualTo(9);

        String challenge3 = totpService.createLoginChallenge(user, "PASSWORD");
        assertThatThrownBy(() -> totpService.verifyLoginChallenge(challenge3, null, firstRecovery, "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("INVALID_RECOVERY_CODE");

        // Disable requires password + 2FA
        epochSeconds.addAndGet(30L);
        String code2 = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        totpService.disableTotp(user.getId(), new TotpManageRequest("StrongPass#2026", code2, null), "127.0.0.1");
        assertThat(user.isTotpEnabled()).isFalse();
        assertThat(totpService.getStatus(user.getId()).remainingRecoveryCodes()).isZero();
    }

    @Test
    void cryptoServiceEnforcesKeyValidationAadBindingLegacyV1AndRotation() {
        UUID userA = UUID.randomUUID();
        UUID userB = UUID.randomUUID();

        // Missing key
        TotpCryptoService missing = new TotpCryptoService("", "k1", "");
        assertThatThrownBy(() -> missing.encrypt(userA, "active", "JBSWY3DPEHPK3PXP"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_ENCRYPTION_NOT_CONFIGURED");

        // Invalid Base64 / wrong byte length
        assertThatThrownBy(() -> new TotpCryptoService("not-valid-base64!!!", "k1", "")
                .encrypt(userA, "active", "SECRET"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_ENCRYPTION_KEY_INVALID");
        String shortKey = Base64.getEncoder().encodeToString(new byte[16]);
        assertThatThrownBy(() -> new TotpCryptoService(shortKey, "k1", "")
                .encrypt(userA, "active", "SECRET"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_ENCRYPTION_KEY_INVALID");

        // AAD isolates users and purposes
        TotpCryptoService c1 = new TotpCryptoService(keyV1, "k1", "");
        String ctUserA = c1.encrypt(userA, "active", "MYSECRET");
        assertThat(c1.decrypt(userA, "active", ctUserA)).isEqualTo("MYSECRET");
        assertThatThrownBy(() -> c1.decrypt(userB, "active", ctUserA))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_DECRYPTION_FAILED");
        assertThatThrownBy(() -> c1.decrypt(userA, "pending", ctUserA))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_DECRYPTION_FAILED");

        // Legacy v1 ciphertext (from AiCredentialCryptoService) decrypts and rotates cleanly under k2
        String legacyV1 = new AiCredentialCryptoService(keyV1).encrypt("LEGACY_TOTP_SECRET");
        assertThat(legacyV1).startsWith("v1.");
        TotpCryptoService rotatedCrypto = new TotpCryptoService(keyV2, "k2", "k1:" + keyV1);
        assertThat(rotatedCrypto.needsReencryption(legacyV1)).isTrue();
        assertThat(rotatedCrypto.needsReencryption(ctUserA)).isTrue();
        assertThat(rotatedCrypto.decrypt(userA, "active", legacyV1)).isEqualTo("LEGACY_TOTP_SECRET");
        assertThat(rotatedCrypto.decrypt(userA, "active", ctUserA)).isEqualTo("MYSECRET");

        String reencryptedV2 = rotatedCrypto.reencryptIfNeeded(userA, "active", legacyV1);
        assertThat(reencryptedV2).startsWith("v2.k2.");
        assertThat(rotatedCrypto.needsReencryption(reencryptedV2)).isFalse();
        assertThat(rotatedCrypto.decrypt(userA, "active", reencryptedV2)).isEqualTo("LEGACY_TOTP_SECRET");
    }

    @Test
    void supportsPepperRotationAndControlledSecretRotationViaTotpService() throws Exception {
        UserEntity user = createUser("StrongPass#2026");
        TotpSetupResponse setup = totpService.initiateEnrollment(user.getId(), "127.0.0.1");
        String code0 = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        TotpEnableResponse enabled = totpService.confirmEnrollment(user.getId(), code0, "127.0.0.1");

        // Simulate key & pepper rotation: active is k2 / pepper v2, previous has k1 / pepper v1
        String pepperV2 = "unit-test-totp-recovery-pepper-v2-rotated-secret";
        TotpService rotatedService = new TotpService(
                buildUserRepoMock(),
                buildRecoveryRepoMock(),
                buildChallengeRepoMock(),
                passwordEncoder,
                mock(AuditService.class),
                new TotpCryptoService(keyV2, "k2", "k1:" + keyV1),
                pepperV2,
                2,
                "1:" + pepperV1,
                epochSeconds::get,
                Clock.fixed(Instant.ofEpochSecond(epochSeconds.get()), ZoneOffset.UTC));

        assertThat(rotatedService.rotateUserTotpSecretIfNeeded(user.getId())).isTrue();
        assertThat(user.getTotpSecretEncrypted()).startsWith("v2.k2.");

        // Old v1 recovery code still succeeds under rotated pepper configuration
        String challenge = rotatedService.createLoginChallenge(user, "PASSWORD");
        UserEntity loggedIn = rotatedService.verifyLoginChallenge(
                challenge, null, enabled.recoveryCodes().get(0), "127.0.0.1");
        assertThat(loggedIn.getId()).isEqualTo(user.getId());
    }

    @Test
    void locksOutAfterFiveInvalidTotpAttemptsAndRejectsExpiredChallengeCancel() throws Exception {
        UserEntity user = createUser("StrongPass#2026");
        TotpSetupResponse setup = totpService.initiateEnrollment(user.getId(), "127.0.0.1");
        String setupCode = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        totpService.confirmEnrollment(user.getId(), setupCode, "127.0.0.1");

        String challenge = totpService.createLoginChallenge(user, "PASSWORD");
        assertThat(totpService.inspectLoginChallenge(challenge).pending()).isTrue();
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> totpService.verifyLoginChallenge(challenge, "999999", null, "127.0.0.1"))
                    .isInstanceOf(ApiException.class);
        }

        epochSeconds.addAndGet(30L);
        String validLaterCode = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        assertThatThrownBy(() -> totpService.verifyLoginChallenge(challenge, validLaterCode, null, "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_CHALLENGE_LOCKED");

        String freshChallenge = totpService.createLoginChallenge(user, "PASSWORD");
        assertThatThrownBy(() -> totpService.verifyLoginChallenge(freshChallenge, validLaterCode, null, "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_LOCKED");

        totpService.cancelLoginChallenge(challenge);
        totpService.cancelLoginChallenge(freshChallenge);
        assertThat(totpService.inspectLoginChallenge(challenge).pending()).isFalse();
    }
}
