package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
import in.ratvic.service.TotpService;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class TotpServiceUnitTest {

    private final String masterKey = Base64.getEncoder().encodeToString(new byte[32]);
    private Map<UUID, UserEntity> users;
    private Map<UUID, List<UserTotpRecoveryCodeEntity>> recoveryByUser;
    private Map<String, TotpLoginChallengeEntity> challengeByHash;
    private AtomicLong epochSeconds;
    private PasswordEncoder passwordEncoder;
    private TotpService totpService;
    private DefaultCodeGenerator codeGen;

    @BeforeEach
    void setUp() {
        users = new HashMap<>();
        recoveryByUser = new HashMap<>();
        challengeByHash = new HashMap<>();
        epochSeconds = new AtomicLong(1_767_000_000L);
        passwordEncoder = new BCryptPasswordEncoder(4);
        codeGen = new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6);

        UserRepository userRepo = mock(UserRepository.class);
        when(userRepo.findById(org.mockito.ArgumentMatchers.any())).thenAnswer(inv -> {
            UUID id = inv.getArgument(0);
            return Optional.ofNullable(users.get(id));
        });
        when(userRepo.save(org.mockito.ArgumentMatchers.any())).thenAnswer(inv -> {
            UserEntity u = inv.getArgument(0);
            users.put(u.getId(), u);
            return u;
        });

        UserTotpRecoveryCodeRepository recoveryRepo = mock(UserTotpRecoveryCodeRepository.class);
        when(recoveryRepo.findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(inv -> {
                    UUID uid = inv.getArgument(0);
                    return recoveryByUser.getOrDefault(uid, List.of()).stream()
                            .filter(r -> r.getUsedAt() == null)
                            .toList();
                });
        when(recoveryRepo.countByUserIdAndUsedAtIsNull(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(inv -> {
                    UUID uid = inv.getArgument(0);
                    return recoveryByUser.getOrDefault(uid, List.of()).stream()
                            .filter(r -> r.getUsedAt() == null)
                            .count();
                });
        org.mockito.Mockito.doAnswer(inv -> {
            UUID uid = inv.getArgument(0);
            recoveryByUser.remove(uid);
            return null;
        }).when(recoveryRepo).deleteByUserId(org.mockito.ArgumentMatchers.any());
        when(recoveryRepo.saveAll(org.mockito.ArgumentMatchers.anyList())).thenAnswer(inv -> {
            List<UserTotpRecoveryCodeEntity> rows = inv.getArgument(0);
            if (!rows.isEmpty()) {
                recoveryByUser.put(rows.get(0).getUserId(), new ArrayList<>(rows));
            }
            return rows;
        });
        when(recoveryRepo.save(org.mockito.ArgumentMatchers.any())).thenAnswer(inv -> inv.getArgument(0));

        TotpLoginChallengeRepository challengeRepo = mock(TotpLoginChallengeRepository.class);
        when(challengeRepo.save(org.mockito.ArgumentMatchers.any())).thenAnswer(inv -> {
            TotpLoginChallengeEntity c = inv.getArgument(0);
            challengeByHash.put(c.getTokenHash(), c);
            return c;
        });
        when(challengeRepo.findByTokenHash(org.mockito.ArgumentMatchers.anyString())).thenAnswer(inv -> {
            String h = inv.getArgument(0);
            return Optional.ofNullable(challengeByHash.get(h));
        });

        AuditService auditService = mock(AuditService.class);
        AiCredentialCryptoService crypto = new AiCredentialCryptoService(masterKey);
        TimeProvider clock = epochSeconds::get;

        totpService = new TotpService(
                userRepo, recoveryRepo, challengeRepo, passwordEncoder, auditService, crypto, clock);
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
    void enrollConfirmReplayProtectionRecoveryAndDisableFlow() throws Exception {
        UserEntity user = createUser("StrongPass#2026");

        TotpSetupResponse setup = totpService.initiateEnrollment(user.getId(), "127.0.0.1");
        assertThat(setup.qrCodeDataUri()).startsWith("data:image/png;base64,");
        assertThat(setup.manualKey()).isNotBlank();
        assertThat(setup.issuer()).isEqualTo("RATVIC");
        assertThat(user.isTotpEnabled()).isFalse();
        assertThat(user.getTotpPendingSecretEncrypted()).startsWith("v1.");

        long step0 = Math.floorDiv(epochSeconds.get(), 30L);
        String code0 = codeGen.generate(setup.manualKey(), step0);

        TotpEnableResponse enabled = totpService.confirmEnrollment(user.getId(), code0, "127.0.0.1");
        assertThat(enabled.enabled()).isTrue();
        assertThat(enabled.recoveryCodes()).hasSize(10);
        assertThat(user.isTotpEnabled()).isTrue();
        assertThat(user.getTotpPendingSecretEncrypted()).isNull();

        // Replaying same step code in same 30s window is blocked
        String challenge1 = totpService.createLoginChallenge(user, "PASSWORD");
        assertThatThrownBy(() -> totpService.verifyLoginChallenge(challenge1, code0, null, "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_CODE_REPLAYED");

        // Advancing 30s yields next step code which succeeds
        epochSeconds.addAndGet(30L);
        String code1 = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        UserEntity loggedIn = totpService.verifyLoginChallenge(challenge1, code1, null, "127.0.0.1");
        assertThat(loggedIn.getId()).isEqualTo(user.getId());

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

        // Disable requires correct password + second factor
        epochSeconds.addAndGet(30L);
        String code2 = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        assertThatThrownBy(() -> totpService.disableTotp(
                user.getId(), new TotpManageRequest("WrongPassword!", code2, null), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("INVALID_CREDENTIALS");

        totpService.disableTotp(user.getId(), new TotpManageRequest("StrongPass#2026", code2, null), "127.0.0.1");
        assertThat(user.isTotpEnabled()).isFalse();
        assertThat(totpService.getStatus(user.getId()).remainingRecoveryCodes()).isZero();
    }

    @Test
    void locksOutAfterFiveInvalidTotpAttempts() throws Exception {
        UserEntity user = createUser("StrongPass#2026");
        TotpSetupResponse setup = totpService.initiateEnrollment(user.getId(), "127.0.0.1");
        String setupCode = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        totpService.confirmEnrollment(user.getId(), setupCode, "127.0.0.1");

        String challenge = totpService.createLoginChallenge(user, "PASSWORD");
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> totpService.verifyLoginChallenge(challenge, "999999", null, "127.0.0.1"))
                    .isInstanceOf(ApiException.class);
        }

        epochSeconds.addAndGet(30L);
        String validLaterCode = codeGen.generate(setup.manualKey(), Math.floorDiv(epochSeconds.get(), 30L));
        assertThatThrownBy(() -> totpService.verifyLoginChallenge(challenge, validLaterCode, null, "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("TOTP_LOCKED");
    }

    @Test
    void refusesEnrollmentWhenEncryptionKeyMissing() {
        TotpService unconfigured = new TotpService(
                mock(UserRepository.class),
                mock(UserTotpRecoveryCodeRepository.class),
                mock(TotpLoginChallengeRepository.class),
                passwordEncoder,
                mock(AuditService.class),
                new AiCredentialCryptoService(""),
                epochSeconds::get);

        UserEntity u = new UserEntity();
        u.setId(UUID.randomUUID());
        u.setEmail("no-key@ratvic-test.in");
        u.setFullName("No Key");
        UserRepository repo = mock(UserRepository.class);
        when(repo.findById(u.getId())).thenReturn(Optional.of(u));

        TotpService svc = new TotpService(
                repo,
                mock(UserTotpRecoveryCodeRepository.class),
                mock(TotpLoginChallengeRepository.class),
                passwordEncoder,
                mock(AuditService.class),
                new AiCredentialCryptoService(""),
                epochSeconds::get);

        assertThatThrownBy(() -> svc.initiateEnrollment(u.getId(), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .extracting("code")
                .isEqualTo("CREDENTIAL_ENCRYPTION_NOT_CONFIGURED");
    }
}
