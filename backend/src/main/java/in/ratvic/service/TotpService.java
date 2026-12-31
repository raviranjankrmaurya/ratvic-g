// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import dev.samstevens.totp.code.CodeGenerator;
import dev.samstevens.totp.code.CodeVerifier;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.code.DefaultCodeVerifier;
import dev.samstevens.totp.code.HashingAlgorithm;
import dev.samstevens.totp.qr.QrData;
import dev.samstevens.totp.qr.QrGenerator;
import dev.samstevens.totp.qr.ZxingPngQrGenerator;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import dev.samstevens.totp.secret.SecretGenerator;
import dev.samstevens.totp.time.SystemTimeProvider;
import dev.samstevens.totp.time.TimeProvider;
import dev.samstevens.totp.util.Utils;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.TotpLoginChallengeEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.domain.UserTotpRecoveryCodeEntity;
import in.ratvic.repository.TotpLoginChallengeRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.repository.UserTotpRecoveryCodeRepository;
import in.ratvic.security.JwtService;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class TotpService {

    private static final String ISSUER = "RATVIC";
    private static final int PERIOD_SECONDS = 30;
    private static final int ALLOWED_DISCREPANCY_STEPS = 1;
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final Duration LOCKOUT_DURATION = Duration.ofMinutes(15);
    private static final Duration PENDING_SETUP_TTL = Duration.ofMinutes(15);
    private static final Duration CHALLENGE_TTL = Duration.ofMinutes(5);
    private static final int RECOVERY_CODE_COUNT = 10;
    private static final char[] RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ".toCharArray();
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final UserTotpRecoveryCodeRepository recoveryCodeRepository;
    private final TotpLoginChallengeRepository loginChallengeRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final AiCredentialCryptoService cryptoService;
    private final SecretGenerator secretGenerator;
    private final CodeGenerator codeGenerator;
    private final TimeProvider timeProvider;
    private final CodeVerifier codeVerifier;
    private final QrGenerator qrGenerator;

    @Autowired
    public TotpService(
            UserRepository userRepository,
            UserTotpRecoveryCodeRepository recoveryCodeRepository,
            TotpLoginChallengeRepository loginChallengeRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            RatvicProperties properties,
            @Value("${ratvic.ai.credential-encryption-key:}") String fallbackCredentialKey) {
        this(
                userRepository,
                recoveryCodeRepository,
                loginChallengeRepository,
                passwordEncoder,
                auditService,
                new AiCredentialCryptoService(resolveEncryptionKey(properties, fallbackCredentialKey)),
                new SystemTimeProvider());
    }

    public TotpService(
            UserRepository userRepository,
            UserTotpRecoveryCodeRepository recoveryCodeRepository,
            TotpLoginChallengeRepository loginChallengeRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            AiCredentialCryptoService cryptoService,
            TimeProvider timeProvider) {
        this.userRepository = userRepository;
        this.recoveryCodeRepository = recoveryCodeRepository;
        this.loginChallengeRepository = loginChallengeRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.cryptoService = cryptoService;
        this.timeProvider = timeProvider;
        this.secretGenerator = new DefaultSecretGenerator(32);
        this.codeGenerator = new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6);
        DefaultCodeVerifier verifier = new DefaultCodeVerifier(this.codeGenerator, this.timeProvider);
        verifier.setTimePeriod(PERIOD_SECONDS);
        verifier.setAllowedTimePeriodDiscrepancy(ALLOWED_DISCREPANCY_STEPS);
        this.codeVerifier = verifier;
        this.qrGenerator = new ZxingPngQrGenerator();
    }

    private static String resolveEncryptionKey(RatvicProperties properties, String fallbackCredentialKey) {
        if (properties != null && properties.getAuth() != null
                && StringUtils.hasText(properties.getAuth().getTotpEncryptionKey())) {
            return properties.getAuth().getTotpEncryptionKey().trim();
        }
        return fallbackCredentialKey == null ? "" : fallbackCredentialKey.trim();
    }

    @Transactional(readOnly = true)
    public TotpStatusResponse getStatus(UUID userId) {
        UserEntity user = requireUser(userId);
        long remainingCodes = user.isTotpEnabled()
                ? recoveryCodeRepository.countByUserIdAndUsedAtIsNull(userId)
                : 0;
        boolean pendingSetup = StringUtils.hasText(user.getTotpPendingSecretEncrypted())
                && user.getTotpPendingCreatedAt() != null
                && user.getTotpPendingCreatedAt().plus(PENDING_SETUP_TTL).isAfter(Instant.now());
        return new TotpStatusResponse(
                user.isTotpEnabled(),
                user.getTotpEnabledAt(),
                pendingSetup,
                (int) remainingCodes,
                user.getTotpLockedUntil(),
                StringUtils.hasText(user.getPasswordHash()));
    }

    @Transactional
    public TotpSetupResponse initiateEnrollment(UUID userId, String ipAddress) {
        UserEntity user = requireUser(userId);
        if (user.isTotpEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "TOTP_ALREADY_ENABLED",
                    "Two-factor authentication is already enabled on this account. Disable it first to reconfigure.");
        }

        String secret = secretGenerator.generate();
        String encryptedPending = cryptoService.encrypt(secret);

        user.setTotpPendingSecretEncrypted(encryptedPending);
        user.setTotpPendingCreatedAt(Instant.now());
        userRepository.save(user);

        QrData qrData = new QrData.Builder()
                .label(user.getEmail())
                .secret(secret)
                .issuer(ISSUER)
                .algorithm(HashingAlgorithm.SHA1)
                .digits(6)
                .period(PERIOD_SECONDS)
                .build();

        String qrDataUri;
        try {
            byte[] png = qrGenerator.generate(qrData);
            qrDataUri = Utils.getDataUriForImage(png, qrGenerator.getImageMimeType());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_QR_FAILED",
                    "Unable to generate authenticator QR code.");
        }

        auditService.record(userId, "TOTP_SETUP_INITIATED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("issuer", ISSUER));

        return new TotpSetupResponse(
                qrDataUri,
                secret,
                ISSUER,
                user.getEmail(),
                (int) PENDING_SETUP_TTL.toMinutes());
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TotpEnableResponse confirmEnrollment(UUID userId, String rawCode, String ipAddress) {
        UserEntity user = requireUser(userId);
        if (user.isTotpEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "TOTP_ALREADY_ENABLED",
                    "Two-factor authentication is already active.");
        }
        if (!StringUtils.hasText(user.getTotpPendingSecretEncrypted()) || user.getTotpPendingCreatedAt() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_SETUP_NOT_INITIATED",
                    "Start two-factor setup first to generate your authenticator QR code.");
        }
        if (user.getTotpPendingCreatedAt().plus(PENDING_SETUP_TTL).isBefore(Instant.now())) {
            user.setTotpPendingSecretEncrypted(null);
            user.setTotpPendingCreatedAt(null);
            userRepository.save(user);
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_SETUP_EXPIRED",
                    "Two-factor setup session expired. Start setup again.");
        }

        enforceNotLockedOut(user);

        String secret = cryptoService.decrypt(user.getTotpPendingSecretEncrypted());
        Long matchedStep = verifyCodeAndResolveStep(secret, rawCode);
        if (matchedStep == null) {
            recordFailedAttempt(user, ipAddress, "enrollment_confirm");
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TOTP_CODE",
                    "Invalid 6-digit authenticator code. Verify your device clock and try again.");
        }

        Instant now = Instant.now();
        user.setTotpEnabled(true);
        user.setTotpSecretEncrypted(user.getTotpPendingSecretEncrypted());
        user.setTotpPendingSecretEncrypted(null);
        user.setTotpPendingCreatedAt(null);
        user.setTotpEnabledAt(now);
        user.setTotpLastVerifiedStep(matchedStep);
        user.setTotpFailedAttempts(0);
        user.setTotpLockedUntil(null);
        userRepository.save(user);

        List<String> recoveryCodes = replaceRecoveryCodes(user.getId(), now);

        auditService.record(userId, "TOTP_ENABLED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("recoveryCodesIssued", recoveryCodes.size()));

        return new TotpEnableResponse(true, recoveryCodes);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public List<String> regenerateRecoveryCodes(UUID userId, TotpManageRequest req, String ipAddress) {
        UserEntity user = requireEnabledUser(userId);
        verifyManagementReauth(user, req.currentPassword(), req.code(), req.recoveryCode(), false, ipAddress);
        List<String> codes = replaceRecoveryCodes(user.getId(), Instant.now());
        auditService.record(userId, "TOTP_RECOVERY_CODES_REGENERATED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("recoveryCodesIssued", codes.size()));
        return codes;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public void disableTotp(UUID userId, TotpManageRequest req, String ipAddress) {
        UserEntity user = requireEnabledUser(userId);
        verifyManagementReauth(user, req.currentPassword(), req.code(), req.recoveryCode(), true, ipAddress);

        user.setTotpEnabled(false);
        user.setTotpSecretEncrypted(null);
        user.setTotpPendingSecretEncrypted(null);
        user.setTotpPendingCreatedAt(null);
        user.setTotpEnabledAt(null);
        user.setTotpLastVerifiedStep(null);
        user.setTotpFailedAttempts(0);
        user.setTotpLockedUntil(null);
        userRepository.save(user);

        recoveryCodeRepository.deleteByUserId(userId);
        loginChallengeRepository.deleteByUserIdAndUsedAtIsNull(userId);

        auditService.record(userId, "TOTP_DISABLED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of());
    }

    @Transactional
    public String createLoginChallenge(UserEntity user, String loginMethod) {
        loginChallengeRepository.deleteByUserIdAndUsedAtIsNull(user.getId());
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        TotpLoginChallengeEntity challenge = new TotpLoginChallengeEntity();
        challenge.setUserId(user.getId());
        challenge.setTokenHash(JwtService.sha256Hex(rawToken));
        challenge.setLoginMethod(loginMethod);
        challenge.setAttempts(0);
        challenge.setMaxAttempts(MAX_FAILED_ATTEMPTS);
        challenge.setExpiresAt(Instant.now().plus(CHALLENGE_TTL));
        loginChallengeRepository.save(challenge);
        return rawToken;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public UserEntity verifyLoginChallenge(
            String rawChallengeToken,
            String totpCode,
            String recoveryCode,
            String ipAddress) {
        if (!StringUtils.hasText(rawChallengeToken)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_TOTP_CHALLENGE",
                    "Two-factor authentication challenge token is required.");
        }

        TotpLoginChallengeEntity challenge = loginChallengeRepository
                .findByTokenHash(JwtService.sha256Hex(rawChallengeToken.trim()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOTP_CHALLENGE",
                        "Two-factor authentication session is invalid or expired. Log in again."));

        Instant now = Instant.now();
        if (challenge.getUsedAt() != null || challenge.getExpiresAt().isBefore(now)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "EXPIRED_TOTP_CHALLENGE",
                    "Two-factor authentication challenge expired. Log in again.");
        }

        UserEntity user = requireEnabledUser(challenge.getUserId());
        if ("SUSPENDED".equalsIgnoreCase(user.getAccountStatus()) || "DISABLED".equalsIgnoreCase(user.getAccountStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }

        enforceNotLockedOut(user);

        if (challenge.getAttempts() >= challenge.getMaxAttempts()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOTP_CHALLENGE_LOCKED",
                    "Maximum two-factor verification attempts exceeded. Log in again or wait before retrying.");
        }

        boolean verifiedByRecovery = false;
        String candidateRecovery = StringUtils.hasText(recoveryCode) ? recoveryCode : null;
        String candidateTotp = StringUtils.hasText(totpCode) ? totpCode : null;

        if (candidateRecovery != null) {
            if (!consumeRecoveryCode(user, candidateRecovery)) {
                challenge.setAttempts(challenge.getAttempts() + 1);
                loginChallengeRepository.save(challenge);
                recordFailedAttempt(user, ipAddress, "login_recovery_code");
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_RECOVERY_CODE",
                        "Invalid or already used recovery code.");
            }
            verifiedByRecovery = true;
        } else if (candidateTotp != null) {
            verifyUserTotpCodeStrict(user, challenge, candidateTotp, ipAddress);
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_CODE_REQUIRED",
                    "Enter a 6-digit authenticator code or a single-use recovery code.");
        }

        challenge.setUsedAt(now);
        loginChallengeRepository.save(challenge);

        user.setTotpFailedAttempts(0);
        user.setTotpLockedUntil(null);
        user.setLastLoginAt(now);
        userRepository.save(user);

        auditService.record(
                user.getId(),
                verifiedByRecovery ? "TOTP_RECOVERY_USED" : "TOTP_LOGIN_SUCCESS",
                "USER",
                user.getId().toString(),
                "SUCCESS",
                ipAddress,
                Map.of("loginMethod", challenge.getLoginMethod(), "viaRecoveryCode", verifiedByRecovery));
        return user;
    }

    private void verifyManagementReauth(
            UserEntity user,
            String currentPassword,
            String totpCode,
            String recoveryCode,
            boolean allowRecoveryCode,
            String ipAddress) {
        enforceNotLockedOut(user);

        if (StringUtils.hasText(user.getPasswordHash())) {
            if (!StringUtils.hasText(currentPassword)
                    || !passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
                auditService.record(user.getId(), "TOTP_MANAGE_REAUTH_FAILED", "USER",
                        user.getId().toString(), "FAILURE", ipAddress, Map.of("reason", "bad_password"));
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Enter your current password to modify two-factor authentication.");
            }
        }

        if (allowRecoveryCode && StringUtils.hasText(recoveryCode)) {
            if (!consumeRecoveryCode(user, recoveryCode)) {
                recordFailedAttempt(user, ipAddress, "manage_recovery_code");
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_RECOVERY_CODE",
                        "Invalid or already used recovery code.");
            }
            return;
        }

        if (!StringUtils.hasText(totpCode)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_CODE_REQUIRED",
                    "Enter a current 6-digit code from your authenticator app to confirm.");
        }

        verifyUserTotpCodeStrict(user, null, totpCode, ipAddress);
    }

    private void verifyUserTotpCodeStrict(
            UserEntity user,
            TotpLoginChallengeEntity challenge,
            String rawCode,
            String ipAddress) {
        String secret = cryptoService.decrypt(user.getTotpSecretEncrypted());
        Long matchedStep = verifyCodeAndResolveStep(secret, rawCode);
        if (matchedStep == null) {
            if (challenge != null) {
                challenge.setAttempts(challenge.getAttempts() + 1);
                loginChallengeRepository.save(challenge);
            }
            recordFailedAttempt(user, ipAddress, "totp_code");
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOTP_CODE",
                    "Invalid 6-digit authenticator code.");
        }

        if (user.getTotpLastVerifiedStep() != null && matchedStep <= user.getTotpLastVerifiedStep()) {
            auditService.record(user.getId(), "TOTP_REPLAY_REJECTED", "USER", user.getId().toString(),
                    "BLOCKED", ipAddress, Map.of("step", matchedStep));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "TOTP_CODE_REPLAYED",
                    "This authenticator code was already used. Wait for the next 30-second code.");
        }

        user.setTotpLastVerifiedStep(matchedStep);
        userRepository.save(user);
    }

    private Long verifyCodeAndResolveStep(String secret, String rawCode) {
        if (!StringUtils.hasText(rawCode)) {
            return null;
        }
        String normalized = rawCode.trim();
        if (!normalized.matches("^[0-9]{6}$")) {
            return null;
        }
        if (!codeVerifier.isValidCode(secret, normalized)) {
            return null;
        }
        long currentBucket = Math.floorDiv(timeProvider.getTime(), PERIOD_SECONDS);
        byte[] submittedBytes = normalized.getBytes(StandardCharsets.UTF_8);
        for (long offset = -ALLOWED_DISCREPANCY_STEPS; offset <= ALLOWED_DISCREPANCY_STEPS; offset++) {
            long candidateStep = currentBucket + offset;
            try {
                String generated = codeGenerator.generate(secret, candidateStep);
                if (MessageDigest.isEqual(submittedBytes, generated.getBytes(StandardCharsets.UTF_8))) {
                    return candidateStep;
                }
            } catch (Exception ignored) {
                // fall through
            }
        }
        return currentBucket;
    }

    private boolean consumeRecoveryCode(UserEntity user, String rawCode) {
        String normalized = normalizeRecoveryCode(rawCode);
        if (normalized.length() < 8) {
            return false;
        }
        String candidateHash = hashRecoveryCode(user.getId(), normalized);
        byte[] candidateBytes = candidateHash.getBytes(StandardCharsets.UTF_8);
        List<UserTotpRecoveryCodeEntity> activeCodes = recoveryCodeRepository
                .findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(user.getId());
        for (UserTotpRecoveryCodeEntity entity : activeCodes) {
            byte[] storedBytes = entity.getCodeHash().getBytes(StandardCharsets.UTF_8);
            if (MessageDigest.isEqual(candidateBytes, storedBytes)) {
                entity.setUsedAt(Instant.now());
                recoveryCodeRepository.save(entity);
                return true;
            }
        }
        return false;
    }

    private List<String> replaceRecoveryCodes(UUID userId, Instant now) {
        recoveryCodeRepository.deleteByUserId(userId);
        List<String> plaintextCodes = new ArrayList<>(RECOVERY_CODE_COUNT);
        List<UserTotpRecoveryCodeEntity> entities = new ArrayList<>(RECOVERY_CODE_COUNT);

        for (int i = 0; i < RECOVERY_CODE_COUNT; i++) {
            String raw = generateRecoveryCode();
            plaintextCodes.add(raw);
            UserTotpRecoveryCodeEntity row = new UserTotpRecoveryCodeEntity();
            row.setId(UUID.randomUUID());
            row.setUserId(userId);
            row.setCodeHash(hashRecoveryCode(userId, normalizeRecoveryCode(raw)));
            row.setCreatedAt(now);
            entities.add(row);
        }
        recoveryCodeRepository.saveAll(entities);
        return Collections.unmodifiableList(plaintextCodes);
    }

    private String generateRecoveryCode() {
        StringBuilder sb = new StringBuilder(9);
        for (int i = 0; i < 8; i++) {
            if (i == 4) {
                sb.append('-');
            }
            sb.append(RECOVERY_ALPHABET[RANDOM.nextInt(RECOVERY_ALPHABET.length)]);
        }
        return sb.toString();
    }

    private String normalizeRecoveryCode(String rawCode) {
        if (rawCode == null) return "";
        return rawCode.replaceAll("[^a-zA-Z0-9]", "").toUpperCase(Locale.ROOT);
    }

    private String hashRecoveryCode(UUID userId, String normalizedCode) {
        return JwtService.sha256Hex(userId.toString() + ":" + normalizedCode);
    }

    private void enforceNotLockedOut(UserEntity user) {
        if (user.getTotpLockedUntil() != null && user.getTotpLockedUntil().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOTP_LOCKED",
                    "Too many failed two-factor authentication attempts. Try again later or use a recovery code after cooldown.");
        }
    }

    private void recordFailedAttempt(UserEntity user, String ipAddress, String context) {
        int nextFailures = user.getTotpFailedAttempts() + 1;
        user.setTotpFailedAttempts(nextFailures);
        boolean lockedNow = nextFailures >= MAX_FAILED_ATTEMPTS;
        if (lockedNow) {
            user.setTotpLockedUntil(Instant.now().plus(LOCKOUT_DURATION));
        }
        userRepository.save(user);
        auditService.record(
                user.getId(),
                lockedNow ? "TOTP_LOCKED" : "TOTP_FAILED",
                "USER",
                user.getId().toString(),
                lockedNow ? "BLOCKED" : "FAILURE",
                ipAddress,
                Map.of("context", context, "attemptCount", nextFailures, "locked", lockedNow));
    }

    private UserEntity requireUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
    }

    private UserEntity requireEnabledUser(UUID userId) {
        UserEntity user = requireUser(userId);
        if (!user.isTotpEnabled() || !StringUtils.hasText(user.getTotpSecretEncrypted())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_NOT_ENABLED",
                    "Two-factor authentication is not enabled on this account.");
        }
        return user;
    }
}
