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
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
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
    private static final Duration EXPIRED_CHALLENGE_RETENTION = Duration.ofHours(1);
    private static final Duration CONSUMED_CHALLENGE_RETENTION = Duration.ofHours(24);
    private static final int CLEANUP_BATCH_SIZE = 500;
    private static final int CLEANUP_MAX_BATCHES_PER_RUN = 10;
    private static final int RECOVERY_CODE_COUNT = 10;
    private static final int RECOVERY_CODE_LENGTH = 16; // 16 chars over 32-symbol alphabet = 80 bits entropy
    private static final char[] RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ".toCharArray();
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final UserTotpRecoveryCodeRepository recoveryCodeRepository;
    private final TotpLoginChallengeRepository loginChallengeRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final TotpCryptoService totpCryptoService;
    private final String activeRecoveryPepper;
    private final int activeRecoveryPepperVersion;
    private final Map<Integer, String> previousRecoveryPeppers;
    private final List<String> unversionedPreviousPeppers;
    private final SecretGenerator secretGenerator;
    private final CodeGenerator codeGenerator;
    private final TimeProvider timeProvider;
    private final CodeVerifier codeVerifier;
    private final QrGenerator qrGenerator;
    private final Clock clock;

    @Autowired
    public TotpService(
            UserRepository userRepository,
            UserTotpRecoveryCodeRepository recoveryCodeRepository,
            TotpLoginChallengeRepository loginChallengeRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            TotpCryptoService totpCryptoService,
            RatvicProperties properties) {
        this(
                userRepository,
                recoveryCodeRepository,
                loginChallengeRepository,
                passwordEncoder,
                auditService,
                totpCryptoService,
                properties != null && properties.getAuth() != null
                        ? properties.getAuth().getTotpRecoveryPepper()
                        : "",
                properties != null && properties.getAuth() != null
                        ? properties.getAuth().getTotpRecoveryPepperVersion()
                        : 1,
                properties != null && properties.getAuth() != null
                        ? properties.getAuth().getTotpPreviousRecoveryPeppers()
                        : "",
                new SystemTimeProvider(),
                Clock.systemUTC());
    }

    public TotpService(
            UserRepository userRepository,
            UserTotpRecoveryCodeRepository recoveryCodeRepository,
            TotpLoginChallengeRepository loginChallengeRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            TotpCryptoService totpCryptoService,
            String activeRecoveryPepper,
            int activeRecoveryPepperVersion,
            String previousRecoveryPepperSpecs,
            TimeProvider timeProvider,
            Clock clock) {
        this.userRepository = userRepository;
        this.recoveryCodeRepository = recoveryCodeRepository;
        this.loginChallengeRepository = loginChallengeRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.totpCryptoService = totpCryptoService;
        this.activeRecoveryPepper = activeRecoveryPepper == null ? "" : activeRecoveryPepper.trim();
        this.activeRecoveryPepperVersion = Math.max(1, activeRecoveryPepperVersion);
        Map<Integer, String> parsedPrev = new LinkedHashMap<>();
        List<String> unversionedPrev = new ArrayList<>();
        if (StringUtils.hasText(previousRecoveryPepperSpecs)) {
            for (String token : previousRecoveryPepperSpecs.split(",")) {
                String trimmed = token.trim();
                if (!StringUtils.hasText(trimmed)) continue;
                int colon = trimmed.indexOf(':');
                if (colon > 0 && colon < trimmed.length() - 1) {
                    try {
                        int ver = Integer.parseInt(trimmed.substring(0, colon).trim());
                        String pep = trimmed.substring(colon + 1).trim();
                        if (StringUtils.hasText(pep)) {
                            parsedPrev.put(ver, pep);
                        }
                        continue;
                    } catch (NumberFormatException ignored) {
                        // Treat entire token as unversioned pepper if prefix is non-numeric
                    }
                }
                unversionedPrev.add(trimmed);
            }
        }
        this.previousRecoveryPeppers = Map.copyOf(parsedPrev);
        this.unversionedPreviousPeppers = List.copyOf(unversionedPrev);
        this.timeProvider = timeProvider;
        this.clock = clock;
        this.secretGenerator = new DefaultSecretGenerator(32);
        this.codeGenerator = new DefaultCodeGenerator(HashingAlgorithm.SHA1, 6);
        DefaultCodeVerifier verifier = new DefaultCodeVerifier(this.codeGenerator, this.timeProvider);
        verifier.setTimePeriod(PERIOD_SECONDS);
        verifier.setAllowedTimePeriodDiscrepancy(ALLOWED_DISCREPANCY_STEPS);
        this.codeVerifier = verifier;
        this.qrGenerator = new ZxingPngQrGenerator();
    }

    @Transactional(readOnly = true)
    public TotpStatusResponse getStatus(UUID userId) {
        UserEntity user = requireUser(userId);
        Instant now = currentInstant();
        long remainingCodes = user.isTotpEnabled()
                ? recoveryCodeRepository.countByUserIdAndUsedAtIsNull(userId)
                : 0;
        boolean pendingSetup = StringUtils.hasText(user.getTotpPendingSecretEncrypted())
                && user.getTotpPendingCreatedAt() != null
                && user.getTotpPendingCreatedAt().plus(PENDING_SETUP_TTL).isAfter(now);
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
        UserEntity user = requireLockedUser(userId);
        if (user.isTotpEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "TOTP_ALREADY_ENABLED",
                    "Two-factor authentication is already enabled on this account. Disable it first to reconfigure.");
        }
        ensureRecoveryPepperConfigured();

        String secret = secretGenerator.generate();
        String encryptedPending = totpCryptoService.encrypt(userId, "pending", secret);

        user.setTotpPendingSecretEncrypted(encryptedPending);
        user.setTotpPendingCreatedAt(currentInstant());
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
        UserEntity user = requireLockedUser(userId);
        if (user.isTotpEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "TOTP_ALREADY_ENABLED",
                    "Two-factor authentication is already active.");
        }
        if (!StringUtils.hasText(user.getTotpPendingSecretEncrypted()) || user.getTotpPendingCreatedAt() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_SETUP_NOT_INITIATED",
                    "Start two-factor setup first to generate your authenticator QR code.");
        }
        Instant now = currentInstant();
        if (user.getTotpPendingCreatedAt().plus(PENDING_SETUP_TTL).isBefore(now)) {
            user.setTotpPendingSecretEncrypted(null);
            user.setTotpPendingCreatedAt(null);
            userRepository.save(user);
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_SETUP_EXPIRED",
                    "Two-factor setup session expired. Start setup again.");
        }

        enforceNotLockedOut(user, now);

        String secret = totpCryptoService.decrypt(userId, "pending", user.getTotpPendingSecretEncrypted());
        Long matchedStep = verifyCodeAndResolveStep(secret, rawCode);
        if (matchedStep == null) {
            recordFailedAttempt(user, ipAddress, "enrollment_confirm", now);
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TOTP_CODE",
                    "Invalid 6-digit authenticator code. Verify your device clock and try again.");
        }

        String activeEncrypted = totpCryptoService.encrypt(userId, "active", secret);
        user.setTotpEnabled(true);
        user.setTotpSecretEncrypted(activeEncrypted);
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
        UserEntity user = requireLockedEnabledUser(userId);
        Instant now = currentInstant();
        verifyManagementReauth(user, req.currentPassword(), req.code(), req.recoveryCode(), false, ipAddress, now);
        List<String> codes = replaceRecoveryCodes(user.getId(), now);
        auditService.record(userId, "TOTP_RECOVERY_CODES_REGENERATED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("recoveryCodesIssued", codes.size()));
        return codes;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public void disableTotp(UUID userId, TotpManageRequest req, String ipAddress) {
        UserEntity user = requireLockedEnabledUser(userId);
        Instant now = currentInstant();
        verifyManagementReauth(user, req.currentPassword(), req.code(), req.recoveryCode(), true, ipAddress, now);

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
        challenge.setExpiresAt(currentInstant().plus(CHALLENGE_TTL));
        loginChallengeRepository.save(challenge);
        return rawToken;
    }

    @Transactional(readOnly = true)
    public MfaChallengeStatusResponse inspectLoginChallenge(String rawChallengeToken) {
        if (!StringUtils.hasText(rawChallengeToken)) {
            return new MfaChallengeStatusResponse(false, null, null);
        }
        Optional<TotpLoginChallengeEntity> opt = loginChallengeRepository
                .findByTokenHash(JwtService.sha256Hex(rawChallengeToken.trim()));
        if (opt.isEmpty()) {
            return new MfaChallengeStatusResponse(false, null, null);
        }
        TotpLoginChallengeEntity challenge = opt.get();
        Instant now = currentInstant();
        if (challenge.getUsedAt() != null
                || challenge.getExpiresAt().isBefore(now)
                || challenge.getAttempts() >= challenge.getMaxAttempts()) {
            return new MfaChallengeStatusResponse(false, null, null);
        }
        return new MfaChallengeStatusResponse(true, challenge.getLoginMethod(), challenge.getExpiresAt());
    }

    @Transactional
    public void cancelLoginChallenge(String rawChallengeToken) {
        if (!StringUtils.hasText(rawChallengeToken)) {
            return;
        }
        loginChallengeRepository.findLockedByTokenHash(JwtService.sha256Hex(rawChallengeToken.trim()))
                .ifPresent(challenge -> {
                    if (challenge.getUsedAt() == null) {
                        loginChallengeRepository.markUsedIfActive(challenge.getId(), currentInstant());
                    }
                });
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

        // Lock order: Challenge row FOR UPDATE -> User row FOR UPDATE -> RecoveryCode row
        TotpLoginChallengeEntity challenge = loginChallengeRepository
                .findLockedByTokenHash(JwtService.sha256Hex(rawChallengeToken.trim()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOTP_CHALLENGE",
                        "Two-factor authentication session is invalid or expired. Log in again."));

        Instant now = currentInstant();
        if (challenge.getUsedAt() != null || challenge.getExpiresAt().isBefore(now)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "EXPIRED_TOTP_CHALLENGE",
                    "Two-factor authentication challenge expired. Log in again.");
        }

        if (challenge.getAttempts() >= challenge.getMaxAttempts()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOTP_CHALLENGE_LOCKED",
                    "Maximum two-factor verification attempts exceeded. Log in again or wait before retrying.");
        }

        UserEntity user = requireLockedEnabledUser(challenge.getUserId());
        if ("SUSPENDED".equalsIgnoreCase(user.getAccountStatus()) || "DISABLED".equalsIgnoreCase(user.getAccountStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }

        enforceNotLockedOut(user, now);

        boolean verifiedByRecovery = false;
        String candidateRecovery = StringUtils.hasText(recoveryCode) ? recoveryCode : null;
        String candidateTotp = StringUtils.hasText(totpCode) ? totpCode : null;

        if (candidateRecovery != null) {
            if (!consumeRecoveryCode(user, candidateRecovery, now)) {
                recordChallengeFailure(challenge);
                recordFailedAttempt(user, ipAddress, "login_recovery_code", now);
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_RECOVERY_CODE",
                        "Invalid or already used recovery code.");
            }
            verifiedByRecovery = true;
        } else if (candidateTotp != null) {
            verifyUserTotpCodeStrict(user, challenge, candidateTotp, ipAddress, now);
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_CODE_REQUIRED",
                    "Enter a 6-digit authenticator code or a single-use recovery code.");
        }

        int markedUsed = loginChallengeRepository.markUsedIfActive(challenge.getId(), now);
        if (markedUsed != 1) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "EXPIRED_TOTP_CHALLENGE",
                    "Two-factor authentication challenge expired or was already consumed. Log in again.");
        }
        challenge.setUsedAt(now);

        user.setTotpFailedAttempts(0);
        user.setTotpLockedUntil(null);
        user.setLastLoginAt(now);
        rotateUserSecretInPlaceIfNeeded(user);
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

    @Transactional
    public boolean rotateUserTotpSecretIfNeeded(UUID userId) {
        UserEntity user = requireLockedUser(userId);
        if (!user.isTotpEnabled() || !StringUtils.hasText(user.getTotpSecretEncrypted())) {
            return false;
        }
        boolean rotated = rotateUserSecretInPlaceIfNeeded(user);
        if (rotated) {
            userRepository.save(user);
            auditService.record(userId, "TOTP_SECRET_KEY_ROTATED", "USER", userId.toString(),
                    "SUCCESS", null, Map.of("keyId", totpCryptoService.getActiveKeyId()));
        }
        return rotated;
    }

    @Scheduled(fixedDelay = 300_000)
    @Transactional
    public void scheduledChallengeCleanup() {
        cleanupExpiredAndConsumedChallenges(
                currentInstant().minus(CONSUMED_CHALLENGE_RETENTION),
                currentInstant().minus(EXPIRED_CHALLENGE_RETENTION),
                CLEANUP_BATCH_SIZE);
    }

    @Transactional
    public int cleanupExpiredAndConsumedChallenges(
            Instant consumedBefore,
            Instant expiredBefore,
            int batchSize) {
        int boundedBatch = Math.max(1, Math.min(1000, batchSize));
        int totalDeleted = 0;
        for (int i = 0; i < CLEANUP_MAX_BATCHES_PER_RUN; i++) {
            int deleted = loginChallengeRepository.deleteExpiredOrConsumedBatch(
                    consumedBefore, expiredBefore, boundedBatch);
            totalDeleted += deleted;
            if (deleted < boundedBatch) {
                break;
            }
        }
        return totalDeleted;
    }

    private void verifyManagementReauth(
            UserEntity user,
            String currentPassword,
            String totpCode,
            String recoveryCode,
            boolean allowRecoveryCode,
            String ipAddress,
            Instant now) {
        enforceNotLockedOut(user, now);

        if (StringUtils.hasText(user.getPasswordHash())) {
            if (!StringUtils.hasText(currentPassword)
                    || !passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
                recordFailedAttempt(user, ipAddress, "manage_password", now);
                auditService.record(user.getId(), "TOTP_MANAGE_REAUTH_FAILED", "USER",
                        user.getId().toString(), "FAILURE", ipAddress, Map.of("reason", "bad_password"));
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Enter your current password to modify two-factor authentication.");
            }
        }

        if (allowRecoveryCode && StringUtils.hasText(recoveryCode)) {
            if (!consumeRecoveryCode(user, recoveryCode, now)) {
                recordFailedAttempt(user, ipAddress, "manage_recovery_code", now);
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_RECOVERY_CODE",
                        "Invalid or already used recovery code.");
            }
            return;
        }

        if (!StringUtils.hasText(totpCode)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_CODE_REQUIRED",
                    "Enter a current 6-digit code from your authenticator app to confirm.");
        }

        verifyUserTotpCodeStrict(user, null, totpCode, ipAddress, now);
    }

    private void verifyUserTotpCodeStrict(
            UserEntity user,
            TotpLoginChallengeEntity challenge,
            String rawCode,
            String ipAddress,
            Instant now) {
        String secret = totpCryptoService.decrypt(user.getId(), "active", user.getTotpSecretEncrypted());
        Long matchedStep = verifyCodeAndResolveStep(secret, rawCode);
        if (matchedStep == null) {
            recordChallengeFailure(challenge);
            recordFailedAttempt(user, ipAddress, "totp_code", now);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TOTP_CODE",
                    "Invalid 6-digit authenticator code.");
        }

        if (user.getTotpLastVerifiedStep() != null && matchedStep <= user.getTotpLastVerifiedStep()) {
            auditService.record(user.getId(), "TOTP_REPLAY_REJECTED", "USER", user.getId().toString(),
                    "BLOCKED", ipAddress, Map.of("step", matchedStep));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "TOTP_CODE_REPLAYED",
                    "This authenticator code was already used. Wait for the next 30-second code.");
        }

        int updated = userRepository.advanceTotpStepIfNewer(user.getId(), matchedStep, now);
        if (updated != 1) {
            auditService.record(user.getId(), "TOTP_REPLAY_REJECTED", "USER", user.getId().toString(),
                    "BLOCKED", ipAddress, Map.of("step", matchedStep));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "TOTP_CODE_REPLAYED",
                    "This authenticator code was already used. Wait for the next 30-second code.");
        }
        user.setTotpLastVerifiedStep(matchedStep);
    }

    private boolean rotateUserSecretInPlaceIfNeeded(UserEntity user) {
        String currentEncrypted = user.getTotpSecretEncrypted();
        if (!StringUtils.hasText(currentEncrypted) || !totpCryptoService.needsReencryption(currentEncrypted)) {
            return false;
        }
        String reencrypted = totpCryptoService.reencryptIfNeeded(user.getId(), "active", currentEncrypted);
        if (reencrypted != null) {
            user.setTotpSecretEncrypted(reencrypted);
            return true;
        }
        return false;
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
        return null;
    }

    private boolean consumeRecoveryCode(UserEntity user, String rawCode, Instant now) {
        String normalized = normalizeRecoveryCode(rawCode);
        if (normalized.length() < 8) {
            return false;
        }
        List<UserTotpRecoveryCodeEntity> activeCodes = recoveryCodeRepository
                .findByUserIdAndUsedAtIsNullOrderByCreatedAtAsc(user.getId());
        for (UserTotpRecoveryCodeEntity entity : activeCodes) {
            if (matchesStoredRecoveryHash(user.getId(), normalized, entity)) {
                int consumed = recoveryCodeRepository.consumeUnusedCode(entity.getId(), user.getId(), now);
                if (consumed == 1) {
                    entity.setUsedAt(now);
                    return true;
                }
                return false;
            }
        }
        return false;
    }

    private boolean matchesStoredRecoveryHash(
            UUID userId,
            String normalizedCode,
            UserTotpRecoveryCodeEntity entity) {
        String storedHash = entity.getCodeHash();
        if (!StringUtils.hasText(storedHash)) {
            return false;
        }
        byte[] storedBytes = storedHash.getBytes(StandardCharsets.UTF_8);
        if (entity.getKeyVersion() == 0 && !storedHash.contains(":")) {
            // Legacy v0 pre-V45 unsalted SHA-256 verification for smooth transition until regenerated
            String legacy = JwtService.sha256Hex(userId + ":" + normalizedCode);
            return MessageDigest.isEqual(legacy.getBytes(StandardCharsets.UTF_8), storedBytes);
        }

        String pepper = resolvePepperForVersion(entity.getKeyVersion());
        if (StringUtils.hasText(pepper)) {
            String expected = formatPepperHash(entity.getKeyVersion(), userId, normalizedCode, pepper);
            if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), storedBytes)) {
                return true;
            }
        }
        for (String candidatePepper : unversionedPreviousPeppers) {
            String expected = formatPepperHash(entity.getKeyVersion(), userId, normalizedCode, candidatePepper);
            if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), storedBytes)) {
                return true;
            }
        }
        return false;
    }

    private String resolvePepperForVersion(int version) {
        if (version == activeRecoveryPepperVersion && StringUtils.hasText(activeRecoveryPepper)) {
            return activeRecoveryPepper;
        }
        return previousRecoveryPeppers.get(version);
    }

    private List<String> replaceRecoveryCodes(UUID userId, Instant now) {
        ensureRecoveryPepperConfigured();
        recoveryCodeRepository.deleteByUserId(userId);
        List<String> plaintextCodes = new ArrayList<>(RECOVERY_CODE_COUNT);
        List<UserTotpRecoveryCodeEntity> entities = new ArrayList<>(RECOVERY_CODE_COUNT);

        for (int i = 0; i < RECOVERY_CODE_COUNT; i++) {
            String raw = generateRecoveryCode();
            plaintextCodes.add(raw);
            UserTotpRecoveryCodeEntity row = new UserTotpRecoveryCodeEntity();
            row.setId(UUID.randomUUID());
            row.setUserId(userId);
            row.setKeyVersion(activeRecoveryPepperVersion);
            row.setCodeHash(formatPepperHash(
                    activeRecoveryPepperVersion,
                    userId,
                    normalizeRecoveryCode(raw),
                    activeRecoveryPepper));
            row.setCreatedAt(now);
            entities.add(row);
        }
        recoveryCodeRepository.saveAll(entities);
        return Collections.unmodifiableList(plaintextCodes);
    }

    private void ensureRecoveryPepperConfigured() {
        if (!StringUtils.hasText(activeRecoveryPepper) || activeRecoveryPepper.length() < 16) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_PEPPER_NOT_CONFIGURED",
                    "TOTP recovery code pepper is disabled until RATVIC_TOTP_RECOVERY_PEPPER is configured.");
        }
    }

    private String generateRecoveryCode() {
        StringBuilder sb = new StringBuilder(RECOVERY_CODE_LENGTH + 3);
        for (int i = 0; i < RECOVERY_CODE_LENGTH; i++) {
            if (i > 0 && i % 4 == 0) {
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

    private String formatPepperHash(int version, UUID userId, String normalizedCode, String pepper) {
        return "v" + version + ":" + hmacSha256Hex(pepper, userId + ":" + normalizedCode);
    }

    private static String hmacSha256Hex(String pepper, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(pepper.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("HmacSHA256 unavailable", ex);
        }
    }

    private void enforceNotLockedOut(UserEntity user, Instant now) {
        if (user.getTotpLockedUntil() != null && user.getTotpLockedUntil().isAfter(now)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOTP_LOCKED",
                    "Too many failed two-factor authentication attempts. Try again later or use a recovery code after cooldown.");
        }
    }

    private void recordChallengeFailure(TotpLoginChallengeEntity challenge) {
        if (challenge == null) return;
        loginChallengeRepository.incrementAttemptsIfActive(challenge.getId());
        challenge.setAttempts(challenge.getAttempts() + 1);
    }

    private void recordFailedAttempt(UserEntity user, String ipAddress, String context, Instant now) {
        Instant lockUntil = now.plus(LOCKOUT_DURATION);
        userRepository.incrementTotpFailuresAtomically(user.getId(), MAX_FAILED_ATTEMPTS, lockUntil, now);
        int nextFailures = user.getTotpFailedAttempts() + 1;
        user.setTotpFailedAttempts(nextFailures);
        boolean lockedNow = nextFailures >= MAX_FAILED_ATTEMPTS;
        if (lockedNow) {
            user.setTotpLockedUntil(lockUntil);
        }
        auditService.record(
                user.getId(),
                lockedNow ? "TOTP_LOCKED" : "TOTP_FAILED",
                "USER",
                user.getId().toString(),
                lockedNow ? "BLOCKED" : "FAILURE",
                ipAddress,
                Map.of("context", context, "attemptCount", nextFailures, "locked", lockedNow));
    }

    private Instant currentInstant() {
        return clock.instant();
    }

    private UserEntity requireUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
    }

    private UserEntity requireLockedUser(UUID userId) {
        return userRepository.findLockedById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
    }

    private UserEntity requireLockedEnabledUser(UUID userId) {
        UserEntity user = requireLockedUser(userId);
        if (!user.isTotpEnabled() || !StringUtils.hasText(user.getTotpSecretEncrypted())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TOTP_NOT_ENABLED",
                    "Two-factor authentication is not enabled on this account.");
        }
        return user;
    }
}
