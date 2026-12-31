// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.JwtService;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AuthService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Duration OTP_EXPIRY = Duration.ofMinutes(15);
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(30);
    private static final Duration RESET_EXPIRY = Duration.ofMinutes(30);

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository organizationMemberRepository;
    private final EmailVerificationTokenRepository verificationTokenRepository;
    private final EmailChangeRequestRepository emailChangeRequestRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final OAuthAccountRepository oauthAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final AuditService auditService;
    private final RatvicProperties properties;
    private final AdminSystemHealthService systemConfigService;
    private final EmailDomainSecurityService emailDomainSecurityService;
    private final TotpService totpService;
    private final WelcomeEmailService welcomeEmailService;

    public AuthService(
            UserRepository userRepository,
            OrganizationRepository organizationRepository,
            OrganizationMemberRepository organizationMemberRepository,
            EmailVerificationTokenRepository verificationTokenRepository,
            EmailChangeRequestRepository emailChangeRequestRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            RefreshTokenRepository refreshTokenRepository,
            OAuthAccountRepository oauthAccountRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            AuditService auditService,
            RatvicProperties properties,
            AdminSystemHealthService systemConfigService,
            EmailDomainSecurityService emailDomainSecurityService) {
        this(
                userRepository,
                organizationRepository,
                organizationMemberRepository,
                verificationTokenRepository,
                emailChangeRequestRepository,
                passwordResetTokenRepository,
                refreshTokenRepository,
                oauthAccountRepository,
                passwordEncoder,
                jwtService,
                emailService,
                auditService,
                properties,
                systemConfigService,
                emailDomainSecurityService,
                null,
                null);
    }

    @Autowired
    public AuthService(
            UserRepository userRepository,
            OrganizationRepository organizationRepository,
            OrganizationMemberRepository organizationMemberRepository,
            EmailVerificationTokenRepository verificationTokenRepository,
            EmailChangeRequestRepository emailChangeRequestRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            RefreshTokenRepository refreshTokenRepository,
            OAuthAccountRepository oauthAccountRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            AuditService auditService,
            RatvicProperties properties,
            AdminSystemHealthService systemConfigService,
            EmailDomainSecurityService emailDomainSecurityService,
            TotpService totpService,
            WelcomeEmailService welcomeEmailService) {
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.organizationMemberRepository = organizationMemberRepository;
        this.verificationTokenRepository = verificationTokenRepository;
        this.emailChangeRequestRepository = emailChangeRequestRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.oauthAccountRepository = oauthAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.auditService = auditService;
        this.properties = properties;
        this.systemConfigService = systemConfigService;
        this.emailDomainSecurityService = emailDomainSecurityService;
        this.totpService = totpService;
        this.welcomeEmailService = welcomeEmailService;
    }

    public record TokenPair(String accessToken, String refreshToken, UserProfileResponse user) {}

    public record LoginOutcome(TokenPair tokenPair, String mfaChallengeToken) {
        public boolean mfaRequired() {
            return mfaChallengeToken != null && !mfaChallengeToken.isBlank();
        }
    }

    @Transactional
    public AuthMessageResponse signUp(SignUpRequest req, String ipAddress) {
        String email = emailDomainSecurityService.normalizeAndValidateForSignup(req.email(), ipAddress);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_REGISTERED",
                    "An account with this email address already exists.");
        }

        UserEntity user = new UserEntity();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setFullName(req.fullName().trim());
        user.setJobTitle(StringUtils.hasText(req.jobTitle()) ? req.jobTitle().trim() : null);
        user.setRole("MEMBER");
        user.setAccountStatus("PENDING_VERIFICATION");
        user.setEmailVerified(false);
        user = userRepository.save(user);

        if (StringUtils.hasText(req.companyName())) {
            createOrganizationForUser(user, req.companyName().trim());
        }

        issueVerificationChallenge(user);
        auditService.record(user.getId(), "USER_SIGNUP", "USER", user.getId().toString(), "SUCCESS", ipAddress,
                Map.of("email", email));

        return new AuthMessageResponse(
                "VERIFICATION_REQUIRED",
                "Account created. Enter the 6-digit verification code sent to your email.",
                toProfile(user));
    }

    @Transactional
    public LoginOutcome loginWithMfaSupport(LoginRequest req, String userAgent, String ipAddress) {
        UserEntity user = authenticatePasswordUser(req, ipAddress);
        if (user.isTotpEnabled() && totpService != null) {
            String challengeToken = totpService.createLoginChallenge(user, "PASSWORD");
            auditService.record(user.getId(), "TOTP_CHALLENGE_ISSUED", "USER", user.getId().toString(),
                    "PENDING", ipAddress, Map.of("method", "PASSWORD"));
            return new LoginOutcome(null, challengeToken);
        }
        return new LoginOutcome(finalizePasswordLogin(user, userAgent, ipAddress), null);
    }

    @Transactional
    public TokenPair login(LoginRequest req, String userAgent, String ipAddress) {
        UserEntity user = authenticatePasswordUser(req, ipAddress);
        if (user.isTotpEnabled()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "MFA_REQUIRED",
                    "Two-factor authentication is required for this account.");
        }
        return finalizePasswordLogin(user, userAgent, ipAddress);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TokenPair completeTotpLogin(VerifyTotpLoginRequest req, String userAgent, String ipAddress) {
        if (totpService == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_UNAVAILABLE",
                    "Two-factor authentication service is unavailable.");
        }
        UserEntity user = totpService.verifyLoginChallenge(
                req.challengeToken(),
                req.code(),
                req.recoveryCode(),
                ipAddress);
        return issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress);
    }

    private UserEntity authenticatePasswordUser(LoginRequest req, String ipAddress) {
        String email = emailDomainSecurityService.normalizeForLookup(req.email());
        UserEntity user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Invalid email or password."));

        if (!StringUtils.hasText(user.getPasswordHash())
                || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            auditService.record(user.getId(), "USER_LOGIN", "USER", user.getId().toString(), "FAILURE", ipAddress,
                    Map.of("reason", "bad_credentials"));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                    "Invalid email or password.");
        }

        if (isAccountBlockedStatus(user.getAccountStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }

        if (emailDomainSecurityService.isAccountEmailDisposable(user.getEmail())) {
            auditService.record(user.getId(), "LOGIN_DISPOSABLE_EMAIL_REMEDIATION_REQUIRED", "USER",
                    user.getId().toString(), "BLOCKED", ipAddress,
                    Map.of("domain", safeDomain(user.getEmail())));
            throw new ApiException(HttpStatus.FORBIDDEN, "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED",
                    "Your account email uses a temporary or disposable domain. Replace it with a permanent email address and verify to log in.");
        }

        if (!user.isEmailVerified()) {
            auditService.record(user.getId(), "USER_LOGIN", "USER", user.getId().toString(), "BLOCKED", ipAddress,
                    Map.of("reason", "email_not_verified"));
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Please verify your email address with the 6-digit OTP before logging in.");
        }

        return user;
    }

    private TokenPair finalizePasswordLogin(UserEntity user, String userAgent, String ipAddress) {
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        TokenPair pair = issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress);
        auditService.record(user.getId(), "USER_LOGIN", "USER", user.getId().toString(), "SUCCESS", ipAddress, Map.of());
        return pair;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TokenPair verifyOtp(VerifyOtpRequest req, String userAgent, String ipAddress) {
        String email = emailDomainSecurityService.normalizeForLookup(req.email());
        UserEntity user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND",
                        "No account found for that email address."));

        EmailVerificationTokenEntity token = verificationTokenRepository
                .findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "OTP_NOT_FOUND",
                        "No active verification code found. Request a new code."));

        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP_EXPIRED",
                    "Verification code expired. Please request a new code.");
        }

        if (token.getAttempts() >= token.getMaxAttempts()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_MAX_ATTEMPTS",
                    "Maximum verification attempts reached. Request a new code.");
        }

        String submittedHash = JwtService.sha256Hex(req.otpCode().trim());
        if (!submittedHash.equals(token.getOtpCodeHash())) {
            token.setAttempts(token.getAttempts() + 1);
            verificationTokenRepository.save(token);
            int remaining = Math.max(0, token.getMaxAttempts() - token.getAttempts());
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OTP",
                    "Invalid verification code. " + remaining + " attempt(s) remaining.");
        }

        return completeEmailVerification(user, token, userAgent, ipAddress);
    }

    @Transactional
    public TokenPair verifyEmailByToken(VerifyEmailTokenRequest req, String userAgent, String ipAddress) {
        String tokenHash = JwtService.sha256Hex(req.token().trim());
        EmailVerificationTokenEntity token = verificationTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VERIFICATION_TOKEN",
                        "Verification link is invalid or already used."));

        if (token.getUsedAt() != null || token.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EXPIRED_VERIFICATION_TOKEN",
                    "Verification link has expired. Request a new verification code.");
        }

        UserEntity user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        return completeEmailVerification(user, token, userAgent, ipAddress);
    }

    @Transactional
    public AuthMessageResponse resendOtp(ResendOtpRequest req, String ipAddress) {
        String email = emailDomainSecurityService.normalizeForLookup(req.email());
        UserEntity user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND",
                        "No account found for that email address."));

        if (user.isEmailVerified()) {
            return new AuthMessageResponse("ALREADY_VERIFIED", "Email is already verified.", toProfile(user));
        }

        verificationTokenRepository.findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                .ifPresent(existing -> {
                    Instant cooldownEnds = existing.getCreatedAt().plus(RESEND_COOLDOWN);
                    if (cooldownEnds.isAfter(Instant.now())) {
                        long secondsLeft = Duration.between(Instant.now(), cooldownEnds).toSeconds() + 1;
                        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RESEND_COOLDOWN",
                                "Please wait " + secondsLeft + " seconds before requesting a new code.");
                    }
                    existing.setUsedAt(Instant.now());
                    verificationTokenRepository.save(existing);
                });

        issueVerificationChallenge(user);
        auditService.record(user.getId(), "OTP_RESENT", "USER", user.getId().toString(), "SUCCESS", ipAddress, Map.of());
        return new AuthMessageResponse("OTP_SENT", "A new 6-digit verification code has been sent.", toProfile(user));
    }

    @Transactional
    public AuthMessageResponse forgotPassword(ForgotPasswordRequest req, String ipAddress) {
        String email = emailDomainSecurityService.normalizeForLookup(req.email());
        UserEntity user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "USER_NOT_REGISTERED",
                        "This email is not registered yet. Please register an account first."));

        Instant now = Instant.now();
        passwordResetTokenRepository.findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                .ifPresent(existing -> {
                    existing.setUsedAt(now);
                    passwordResetTokenRepository.save(existing);
                });

        String otpCode = String.format("%06d", RANDOM.nextInt(1_000_000));
        String rawToken = generateOpaqueToken();

        PasswordResetTokenEntity reset = new PasswordResetTokenEntity();
        reset.setUserId(user.getId());
        reset.setTokenHash(JwtService.sha256Hex(rawToken));
        reset.setOtpCodeHash(JwtService.sha256Hex(otpCode));
        reset.setAttempts(0);
        reset.setMaxAttempts(5);
        reset.setExpiresAt(now.plus(RESET_EXPIRY));
        passwordResetTokenRepository.save(reset);

        emailService.sendPasswordResetOtpAndLink(user.getEmail(), user.getFullName(), otpCode, rawToken);
        auditService.record(user.getId(), "PASSWORD_RESET_REQUEST", "USER", user.getId().toString(),
                "SUCCESS", ipAddress, Map.of());

        return new AuthMessageResponse(
                "RESET_OTP_SENT",
                "A 6-digit recovery OTP and password reset link have been sent to your registered email.",
                null);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthMessageResponse resetPassword(ResetPasswordRequest req, String ipAddress) {
        Instant now = Instant.now();
        PasswordResetTokenEntity token;
        UserEntity user;

        if (StringUtils.hasText(req.token())) {
            String tokenHash = JwtService.sha256Hex(req.token().trim());
            token = passwordResetTokenRepository.findByTokenHash(tokenHash)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_TOKEN",
                            "Reset token is invalid."));

            if (token.getUsedAt() != null || token.getExpiresAt().isBefore(now)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "EXPIRED_RESET_TOKEN",
                        "Reset token has expired. Request a new password reset.");
            }

            user = userRepository.findById(token.getUserId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        } else if (StringUtils.hasText(req.email()) && StringUtils.hasText(req.otpCode())) {
            String email = emailDomainSecurityService.normalizeForLookup(req.email());
            user = userRepository.findByEmailIgnoreCase(email)
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.NOT_FOUND,
                            "USER_NOT_REGISTERED",
                            "This email is not registered yet. Please register an account first."));

            token = passwordResetTokenRepository.findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "RESET_OTP_NOT_FOUND",
                            "No active password recovery OTP found. Request a new reset code."));

            if (token.getExpiresAt().isBefore(now)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "EXPIRED_RESET_OTP",
                        "Recovery OTP has expired. Request a new password reset.");
            }

            if (token.getAttempts() >= token.getMaxAttempts()) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RESET_OTP_MAX_ATTEMPTS",
                        "Maximum recovery attempts reached. Request a new password reset.");
            }

            String submittedOtp = req.otpCode().trim();
            if (!submittedOtp.matches("^[0-9]{6}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_OTP",
                        "Enter the 6-digit recovery code sent to your email.");
            }

            String submittedHash = JwtService.sha256Hex(submittedOtp);
            if (!StringUtils.hasText(token.getOtpCodeHash()) || !submittedHash.equals(token.getOtpCodeHash())) {
                token.setAttempts(token.getAttempts() + 1);
                passwordResetTokenRepository.save(token);
                int remaining = Math.max(0, token.getMaxAttempts() - token.getAttempts());
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_OTP",
                        "Invalid recovery OTP. " + remaining + " attempt(s) remaining.");
            }
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_REQUEST",
                    "Provide either your email and 6-digit recovery OTP, or a valid password reset token link.");
        }

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);

        token.setUsedAt(now);
        passwordResetTokenRepository.save(token);

        refreshTokenRepository.revokeAllForUser(user.getId(), now);
        auditService.record(user.getId(), "PASSWORD_RESET_COMPLETE", "USER", user.getId().toString(),
                "SUCCESS", ipAddress, Map.of());

        return new AuthMessageResponse("PASSWORD_UPDATED", "Password updated. You may now log in.", null);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TokenPair refreshSession(String rawRefreshToken, String userAgent, String ipAddress) {
        if (!StringUtils.hasText(rawRefreshToken)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "MISSING_REFRESH_TOKEN", "Refresh token missing.");
        }

        String hash = JwtService.sha256Hex(rawRefreshToken);
        // Lock the refresh token row FOR UPDATE to serialize concurrent multi-tab / multi-subdomain refresh requests.
        RefreshTokenEntity current = refreshTokenRepository.findLockedByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                        "Session expired. Please log in again."));

        if (current.getRevokedAt() != null) {
            // Reuse detection: atomically revoke the entire token family immediately and record incident.
            int revokedInFamily = refreshTokenRepository.revokeFamily(current.getFamilyId(), Instant.now());
            auditService.record(current.getUserId(), "REFRESH_TOKEN_REUSE_DETECTED", "REFRESH_FAMILY",
                    current.getFamilyId().toString(), "REVOKED", ipAddress,
                    Map.of(
                            "familyId", current.getFamilyId().toString(),
                            "tokenId", current.getId().toString(),
                            "newlyRevokedTokens", revokedInFamily,
                            "previouslyRevokedAt", current.getRevokedAt().toString()));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_REUSED",
                    "Security alert: refresh token reuse detected. Please log in again.");
        }

        if (current.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED",
                    "Session expired. Please log in again.");
        }

        UserEntity user = userRepository.findById(current.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "User not found."));

        if (isAccountBlockedStatus(user.getAccountStatus())) {
            refreshTokenRepository.revokeFamily(current.getFamilyId(), Instant.now());
            auditService.record(user.getId(), "REFRESH_SESSION", "USER", user.getId().toString(),
                    "BLOCKED", ipAddress, Map.of("reason", "account_suspended"));
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }

        if (!user.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Email verification is required before renewing session.");
        }

        TokenPair nextPair = issueTokenPair(user, current.getFamilyId(), userAgent, ipAddress);
        RefreshTokenEntity nextStored = refreshTokenRepository.findByTokenHash(JwtService.sha256Hex(nextPair.refreshToken()))
                .orElse(null);

        current.setRevokedAt(Instant.now());
        if (nextStored != null) {
            current.setReplacedByTokenId(nextStored.getId());
        }
        refreshTokenRepository.save(current);

        return nextPair;
    }

    @Transactional
    public void logout(String rawRefreshToken, UUID userId, String ipAddress) {
        if (StringUtils.hasText(rawRefreshToken)) {
            refreshTokenRepository.findByTokenHash(JwtService.sha256Hex(rawRefreshToken))
                    .ifPresent(rt -> refreshTokenRepository.revokeFamily(rt.getFamilyId(), Instant.now()));
        }
        if (userId != null) {
            auditService.record(userId, "USER_LOGOUT", "USER", userId.toString(), "SUCCESS", ipAddress, Map.of());
        }
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        return toProfile(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request, String ipAddress) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        user.setFullName(request.fullName().trim());
        user.setJobTitle(StringUtils.hasText(request.jobTitle()) ? request.jobTitle().trim() : null);
        String avatarUrl = request.avatarUrl() == null ? "" : request.avatarUrl().trim();
        if (!avatarUrl.isEmpty()
                && !avatarUrl.matches("^https://[^\\s]{1,500}$")
                && !AvatarStorageService.isSelfManagedAvatarUrl(userId, avatarUrl)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR_URL",
                    "Profile photo URL must be a valid HTTPS URL or an uploaded RATVIC avatar.");
        }
        user.setAvatarUrl(avatarUrl.isEmpty() ? null : avatarUrl);
        user = userRepository.save(user);
        auditService.record(userId, "USER_PROFILE_UPDATED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("fields", "fullName,jobTitle,avatarUrl"));
        return toProfile(user);
    }

    @Transactional(readOnly = true)
    public List<ActiveSessionResponse> listActiveSessions(UUID userId) {
        return listActiveSessions(userId, null);
    }

    @Transactional(readOnly = true)
    public List<ActiveSessionResponse> listActiveSessions(UUID userId, String currentRefreshToken) {
        UUID currentFamilyId = resolveCurrentFamilyId(userId, currentRefreshToken);
        return refreshTokenRepository
                .findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(userId, Instant.now())
                .stream()
                .map(rt -> new ActiveSessionResponse(
                        rt.getId(),
                        rt.getFamilyId(),
                        rt.getUserAgent(),
                        rt.getIpAddress(),
                        rt.getCreatedAt(),
                        rt.getExpiresAt(),
                        currentFamilyId != null && currentFamilyId.equals(rt.getFamilyId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> summarizeActiveSessions(UUID userId, String currentRefreshToken) {
        List<ActiveSessionResponse> active = listActiveSessions(userId, currentRefreshToken);
        long distinctIps = active.stream()
                .map(ActiveSessionResponse::ipAddress)
                .filter(ip -> ip != null && !ip.isBlank())
                .distinct()
                .count();
        long distinctAgents = active.stream()
                .map(ActiveSessionResponse::userAgent)
                .filter(ua -> ua != null && !ua.isBlank())
                .distinct()
                .count();
        boolean elevatedCount = active.size() > 5 || distinctIps > 3;
        Map<String, Object> summary = new java.util.LinkedHashMap<>();
        summary.put("activeSessionCount", active.size());
        summary.put("distinctIpCount", distinctIps);
        summary.put("distinctDeviceCount", distinctAgents);
        summary.put("reviewRecommended", elevatedCount);
        summary.put("advisory", elevatedCount
                ? "Multiple unrevoked login families detected (often repeated OAuth or browser logins). Review unfamiliar IPs or revoke other sessions without logging out this browser."
                : "Session count is within normal operating range.");
        return summary;
    }

    @Transactional
    public int revokeOtherSessions(UUID userId, String currentRefreshToken, String ipAddress) {
        UUID keepFamilyId = resolveCurrentFamilyId(userId, currentRefreshToken);
        int revoked = keepFamilyId != null
                ? refreshTokenRepository.revokeAllExceptFamilyForUser(userId, keepFamilyId, Instant.now())
                : refreshTokenRepository.revokeAllForUser(userId, Instant.now());
        auditService.record(userId, "OTHER_SESSIONS_REVOKED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("revokedCount", revoked, "preservedCurrentSession", keepFamilyId != null));
        return revoked;
    }

    private UUID resolveCurrentFamilyId(UUID userId, String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return null;
        }
        String hash = JwtService.sha256Hex(rawRefreshToken);
        return refreshTokenRepository.findByTokenHash(hash)
                .filter(rt -> rt.getUserId().equals(userId) && rt.getRevokedAt() == null)
                .map(RefreshTokenEntity::getFamilyId)
                .orElse(null);
    }

    @Transactional
    public void revokeSession(UUID userId, UUID sessionId, String ipAddress) {
        RefreshTokenEntity rt = refreshTokenRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND",
                        "Session not found for current user."));
        refreshTokenRepository.revokeFamily(rt.getFamilyId(), Instant.now());
        auditService.record(userId, "SESSION_REVOKED", "REFRESH_SESSION", sessionId.toString(),
                "SUCCESS", ipAddress, Map.of("familyId", rt.getFamilyId().toString()));
    }

    @Transactional
    public int revokeAllSessions(UUID userId, String ipAddress) {
        int revoked = refreshTokenRepository.revokeAllForUser(userId, Instant.now());
        auditService.record(userId, "ALL_SESSIONS_REVOKED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("revokedCount", revoked));
        return revoked;
    }

    @Transactional
    public LoginOutcome handleOAuthLoginWithMfa(
            String provider,
            String providerUserId,
            String email,
            String fullName,
            String avatarUrl,
            String userAgent,
            String ipAddress) {
        UserEntity user = upsertAndResolveOAuthUser(provider, providerUserId, email, fullName, avatarUrl, ipAddress);
        if (user.isTotpEnabled() && totpService != null) {
            String challengeToken = totpService.createLoginChallenge(user, "OAUTH_" + provider.toUpperCase(Locale.ROOT));
            auditService.record(user.getId(), "TOTP_CHALLENGE_ISSUED", "USER", user.getId().toString(),
                    "PENDING", ipAddress, Map.of("method", "OAUTH", "provider", provider));
            return new LoginOutcome(null, challengeToken);
        }
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);
        auditService.record(user.getId(), "OAUTH_LOGIN", "USER", user.getId().toString(), "SUCCESS", ipAddress,
                Map.of("provider", provider));
        return new LoginOutcome(issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress), null);
    }

    @Transactional
    public TokenPair upsertOAuthLogin(
            String provider,
            String providerUserId,
            String email,
            String fullName,
            String avatarUrl,
            String userAgent,
            String ipAddress) {
        UserEntity user = upsertAndResolveOAuthUser(provider, providerUserId, email, fullName, avatarUrl, ipAddress);
        if (user.isTotpEnabled()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "MFA_REQUIRED",
                    "Two-factor authentication is required for this account.");
        }
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        auditService.record(user.getId(), "OAUTH_LOGIN", "USER", user.getId().toString(), "SUCCESS", ipAddress,
                Map.of("provider", provider));
        return issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress);
    }

    private UserEntity upsertAndResolveOAuthUser(
            String provider,
            String providerUserId,
            String email,
            String fullName,
            String avatarUrl,
            String ipAddress) {
        String normalizedEmail = emailDomainSecurityService.normalizeForLookup(email);
        if (emailDomainSecurityService.isAccountEmailDisposable(normalizedEmail)) {
            auditService.record(null, "OAUTH_DISPOSABLE_EMAIL_BLOCKED", "oauth_login",
                    safeDomain(normalizedEmail), "DENIED", ipAddress,
                    Map.of("provider", provider, "domain", safeDomain(normalizedEmail)));
            throw new ApiException(HttpStatus.BAD_REQUEST, "DISPOSABLE_EMAIL_NOT_ALLOWED",
                    EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);
        }
        Optional<OAuthAccountEntity> existingLink = oauthAccountRepository
                .findByProviderAndProviderUserId(provider, providerUserId);

        boolean[] newlyCreated = new boolean[] {false};
        UserEntity user;
        if (existingLink.isPresent()) {
            user = userRepository.findById(existingLink.get().getUserId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Linked user not found."));
        } else {
            user = userRepository.findByEmailIgnoreCase(normalizedEmail).orElseGet(() -> {
                newlyCreated[0] = true;
                UserEntity created = new UserEntity();
                created.setEmail(normalizedEmail);
                created.setFullName(StringUtils.hasText(fullName) ? fullName.trim() : normalizedEmail);
                created.setAvatarUrl(avatarUrl);
                created.setRole("MEMBER");
                created.setAccountStatus("ACTIVE");
                created.setEmailVerified(true);
                created.setEmailVerifiedAt(Instant.now());
                // Flush before JDBC outbox insert so welcome_email_outbox FK sees the new users row.
                return userRepository.saveAndFlush(created);
            });

            OAuthAccountEntity link = new OAuthAccountEntity();
            link.setUserId(user.getId());
            link.setProvider(provider);
            link.setProviderUserId(providerUserId);
            link.setEmail(normalizedEmail);
            link.setProfileName(fullName);
            link.setAvatarUrl(avatarUrl);
            oauthAccountRepository.save(link);
        }

        if (isAccountBlockedStatus(user.getAccountStatus())) {
            auditService.record(user.getId(), "OAUTH_LOGIN", "USER", user.getId().toString(), "BLOCKED", ipAddress,
                    Map.of("provider", provider, "reason", "account_suspended"));
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }
        if (emailDomainSecurityService.isAccountEmailDisposable(user.getEmail())) {
            auditService.record(user.getId(), "LOGIN_DISPOSABLE_EMAIL_REMEDIATION_REQUIRED", "USER",
                    user.getId().toString(), "BLOCKED", ipAddress,
                    Map.of("provider", provider, "domain", safeDomain(user.getEmail())));
            throw new ApiException(HttpStatus.FORBIDDEN, "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED",
                    "Your account email uses a temporary or disposable domain. Replace it with a permanent email address and verify to log in.");
        }

        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(Instant.now());
            user.setAccountStatus("ACTIVE");
        }
        if (StringUtils.hasText(avatarUrl) && !StringUtils.hasText(user.getAvatarUrl())) {
            user.setAvatarUrl(avatarUrl);
        }
        if (newlyCreated[0] && welcomeEmailService != null) {
            welcomeEmailService.enqueueOnVerificationCommit(
                    user.getId(), user.getEmail(), user.getFullName(), null);
        }
        return user;
    }

    private TokenPair completeEmailVerification(
            UserEntity user,
            EmailVerificationTokenEntity token,
            String userAgent,
            String ipAddress) {
        if (isAccountBlockedStatus(user.getAccountStatus())) {
            auditService.record(user.getId(), "EMAIL_VERIFIED", "USER", user.getId().toString(), "BLOCKED", ipAddress,
                    Map.of("reason", "account_suspended"));
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }
        Instant now = Instant.now();
        token.setUsedAt(now);
        verificationTokenRepository.save(token);

        user.setEmailVerified(true);
        user.setEmailVerifiedAt(now);
        user.setAccountStatus("ACTIVE");
        user.setLastLoginAt(now);
        userRepository.save(user);

        if (welcomeEmailService != null) {
            String orgName = organizationMemberRepository.findByUserIdOrderByCreatedAtAsc(user.getId()).stream()
                    .findFirst()
                    .flatMap(m -> organizationRepository.findById(m.getOrganizationId()))
                    .map(OrganizationEntity::getName)
                    .orElse(null);
            welcomeEmailService.enqueueOnVerificationCommit(
                    user.getId(), user.getEmail(), user.getFullName(), orgName);
        }

        auditService.record(user.getId(), "EMAIL_VERIFIED", "USER", user.getId().toString(), "SUCCESS", ipAddress, Map.of());
        return issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress);
    }

    public IssuedVerificationChallenge issueVerificationChallengeForTestAccess(UserEntity user) {
        return issueVerificationChallenge(user);
    }

    public record IssuedVerificationChallenge(String otpCode, String rawToken) {}

    private IssuedVerificationChallenge issueVerificationChallenge(UserEntity user) {
        String otpCode = String.format("%06d", RANDOM.nextInt(1_000_000));
        String rawToken = generateOpaqueToken();

        int otpExpiryMins = Math.max(5, Math.min(60, systemConfigService.getIntConfig("otp_expiry_minutes", 15)));
        int otpMaxAttempts = Math.max(3, Math.min(10, systemConfigService.getIntConfig("otp_max_verification_attempts", 5)));

        EmailVerificationTokenEntity entity = new EmailVerificationTokenEntity();
        entity.setUserId(user.getId());
        entity.setTokenHash(JwtService.sha256Hex(rawToken));
        entity.setOtpCodeHash(JwtService.sha256Hex(otpCode));
        entity.setAttempts(0);
        entity.setMaxAttempts(otpMaxAttempts);
        entity.setExpiresAt(Instant.now().plus(Duration.ofMinutes(otpExpiryMins)));
        verificationTokenRepository.save(entity);

        emailService.sendVerificationOtpAndLink(user.getEmail(), user.getFullName(), otpCode, rawToken);
        return new IssuedVerificationChallenge(otpCode, rawToken);
    }

    private TokenPair issueTokenPair(UserEntity user, UUID familyId, String userAgent, String ipAddress) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = generateOpaqueToken();

        RefreshTokenEntity rt = new RefreshTokenEntity();
        rt.setUserId(user.getId());
        rt.setFamilyId(familyId);
        rt.setTokenHash(JwtService.sha256Hex(rawRefreshToken));
        rt.setExpiresAt(Instant.now().plusSeconds(properties.getJwt().getRefreshTtlSeconds()));
        rt.setUserAgent(userAgent);
        rt.setIpAddress(ipAddress);
        refreshTokenRepository.save(rt);

        return new TokenPair(accessToken, rawRefreshToken, toProfile(user));
    }

    private void createOrganizationForUser(UserEntity user, String companyName) {
        String baseSlug = companyName.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        if (baseSlug.isEmpty()) {
            baseSlug = "org";
        }
        String uniqueSlug = baseSlug + "-" + UUID.randomUUID().toString().substring(0, 6);

        OrganizationEntity org = new OrganizationEntity();
        org.setName(companyName);
        org.setSlug(uniqueSlug);
        org = organizationRepository.save(org);

        OrganizationMemberEntity member = new OrganizationMemberEntity();
        member.setOrganizationId(org.getId());
        member.setUserId(user.getId());
        member.setMemberRole("OWNER");
        organizationMemberRepository.save(member);
    }

    private UserProfileResponse toProfile(UserEntity user) {
        OrganizationEntity org = organizationMemberRepository.findByUserIdOrderByCreatedAtAsc(user.getId()).stream()
                .findFirst()
                .flatMap(m -> organizationRepository.findById(m.getOrganizationId()))
                .orElse(null);

        int remainingCodes = (user.isTotpEnabled() && totpService != null)
                ? totpService.getStatus(user.getId()).remainingRecoveryCodes()
                : 0;
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getJobTitle(),
                user.getAvatarUrl(),
                user.getRole(),
                user.getAccountStatus(),
                user.isEmailVerified(),
                user.isOnboardingCompleted(),
                org != null ? org.getId() : null,
                org != null ? org.getName() : null,
                user.getLastLoginAt(),
                user.isTotpEnabled(),
                remainingCodes,
                StringUtils.hasText(user.getPasswordHash()));
    }

    @Transactional
    public AuthMessageResponse requestEmailChange(UUID userId, RequestEmailChangeRequest req, String ipAddress) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        String normalizedNewEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                req.newEmail(), "email_change", userId, ipAddress);
        validateAvailableNewEmail(user, normalizedNewEmail);

        issueEmailChangeChallenge(user, normalizedNewEmail, "EMAIL_CHANGE");
        auditService.record(user.getId(), "EMAIL_CHANGE_REQUESTED", "USER", user.getId().toString(),
                "SUCCESS", ipAddress, Map.of("newDomain", safeDomain(normalizedNewEmail)));
        return new AuthMessageResponse(
                "EMAIL_CHANGE_OTP_SENT",
                "Enter the 6-digit verification code sent to your new email address to confirm the change.",
                toProfile(user));
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TokenPair confirmEmailChange(
            UUID userId,
            ConfirmEmailChangeRequest req,
            String userAgent,
            String ipAddress) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        EmailChangeRequestEntity challenge = resolveEmailChangeChallenge(user.getId(), req.token());
        verifyEmailChangeChallengeSecret(challenge, req.token(), req.otpCode());
        return completeEmailChange(user, challenge, "EMAIL_CHANGED", userAgent, ipAddress);
    }

    @Transactional
    public AuthMessageResponse requestDisposableEmailRemediation(
            DisposableEmailRemediationRequest req,
            String ipAddress) {
        String currentEmail = emailDomainSecurityService.normalizeSyntaxOnly(req.currentEmail());
        UserEntity user = userRepository.findByEmailIgnoreCase(currentEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Invalid email or password."));

        if (!StringUtils.hasText(user.getPasswordHash())
                || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            auditService.record(user.getId(), "DISPOSABLE_EMAIL_REMEDIATION_AUTH_FAILED", "USER",
                    user.getId().toString(), "FAILURE", ipAddress, Map.of("reason", "bad_credentials"));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password.");
        }

        if ("SUSPENDED".equalsIgnoreCase(user.getAccountStatus()) || "DISABLED".equalsIgnoreCase(user.getAccountStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }

        String normalizedNewEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                req.newEmail(), "disposable_email_remediation", user.getId(), ipAddress);
        validateAvailableNewEmail(user, normalizedNewEmail);

        issueEmailChangeChallenge(user, normalizedNewEmail, "DISPOSABLE_REMEDIATION");
        auditService.record(user.getId(), "DISPOSABLE_EMAIL_REMEDIATION_REQUESTED", "USER",
                user.getId().toString(), "SUCCESS", ipAddress, Map.of("newDomain", safeDomain(normalizedNewEmail)));
        return new AuthMessageResponse(
                "EMAIL_CHANGE_OTP_SENT",
                "Enter the 6-digit verification code sent to your new permanent email address to restore access.",
                null);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TokenPair confirmDisposableEmailRemediation(
            DisposableEmailConfirmRequest req,
            String userAgent,
            String ipAddress) {
        String currentEmail = emailDomainSecurityService.normalizeSyntaxOnly(req.currentEmail());
        String normalizedNewEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                req.newEmail(), "disposable_email_remediation_confirm", null, ipAddress);

        UserEntity user = userRepository.findByEmailIgnoreCase(currentEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "EMAIL_CHANGE_NOT_FOUND",
                        "No active email update verification request found."));

        EmailChangeRequestEntity challenge = emailChangeRequestRepository
                .findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "EMAIL_CHANGE_NOT_FOUND",
                        "No active email update verification request found."));

        if (!challenge.getNewEmail().equalsIgnoreCase(normalizedNewEmail)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMAIL_CHANGE_MISMATCH",
                    "New email address does not match the active verification request.");
        }

        verifyEmailChangeChallengeSecret(challenge, null, req.otpCode());
        return completeEmailChange(user, challenge, "DISPOSABLE_EMAIL_REMEDIATED", userAgent, ipAddress);
    }

    private void validateAvailableNewEmail(UserEntity user, String normalizedNewEmail) {
        if (normalizedNewEmail.equalsIgnoreCase(user.getEmail())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMAIL_UNCHANGED",
                    "Enter a different permanent email address.");
        }
        if (userRepository.existsByEmailIgnoreCase(normalizedNewEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_REGISTERED",
                    "An account with this email address already exists.");
        }
    }

    private IssuedVerificationChallenge issueEmailChangeChallenge(UserEntity user, String newEmail, String purpose) {
        Instant now = Instant.now();
        emailChangeRequestRepository.expireActiveForUser(user.getId(), now);
        emailChangeRequestRepository.findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId())
                .ifPresent(existing -> {
                    existing.setUsedAt(now);
                    emailChangeRequestRepository.save(existing);
                });

        String otpCode = String.format("%06d", RANDOM.nextInt(1_000_000));
        String rawToken = generateOpaqueToken();
        int otpExpiryMins = Math.max(5, Math.min(60, systemConfigService.getIntConfig("otp_expiry_minutes", 15)));
        int otpMaxAttempts = Math.max(3, Math.min(10, systemConfigService.getIntConfig("otp_max_verification_attempts", 5)));

        EmailChangeRequestEntity challenge = new EmailChangeRequestEntity();
        challenge.setUserId(user.getId());
        challenge.setNewEmail(newEmail);
        challenge.setTokenHash(JwtService.sha256Hex(rawToken));
        challenge.setOtpCodeHash(JwtService.sha256Hex(otpCode));
        challenge.setAttempts(0);
        challenge.setMaxAttempts(otpMaxAttempts);
        challenge.setPurpose(purpose);
        challenge.setExpiresAt(now.plus(Duration.ofMinutes(otpExpiryMins)));
        emailChangeRequestRepository.save(challenge);

        emailService.sendEmailChangeOtpAndLink(newEmail, user.getFullName(), otpCode, rawToken);
        return new IssuedVerificationChallenge(otpCode, rawToken);
    }

    private EmailChangeRequestEntity resolveEmailChangeChallenge(UUID userId, String rawToken) {
        if (StringUtils.hasText(rawToken)) {
            EmailChangeRequestEntity byToken = emailChangeRequestRepository
                    .findByTokenHash(JwtService.sha256Hex(rawToken.trim()))
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VERIFICATION_TOKEN",
                            "Email change confirmation token is invalid."));
            if (!userId.equals(byToken.getUserId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Token does not belong to current account.");
            }
            return byToken;
        }
        return emailChangeRequestRepository.findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "EMAIL_CHANGE_NOT_FOUND",
                        "No active email change request found."));
    }

    private void verifyEmailChangeChallengeSecret(EmailChangeRequestEntity challenge, String rawToken, String otpCode) {
        if (challenge.getUsedAt() != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP_ALREADY_USED",
                    "Verification code has already been used or superseded. Request a new code.");
        }
        if (challenge.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP_EXPIRED",
                    "Verification code expired. Please request a new code.");
        }
        if (StringUtils.hasText(rawToken)) {
            if (!JwtService.sha256Hex(rawToken.trim()).equals(challenge.getTokenHash())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VERIFICATION_TOKEN",
                        "Email change confirmation token is invalid.");
            }
            return;
        }
        if (!StringUtils.hasText(otpCode)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OTP",
                    "Enter the 6-digit verification code sent to your new email.");
        }
        if (challenge.getAttempts() >= challenge.getMaxAttempts()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_MAX_ATTEMPTS",
                    "Maximum verification attempts reached. Request a new code.");
        }
        String submittedHash = JwtService.sha256Hex(otpCode.trim());
        if (!submittedHash.equals(challenge.getOtpCodeHash())) {
            challenge.setAttempts(challenge.getAttempts() + 1);
            emailChangeRequestRepository.save(challenge);
            int remaining = Math.max(0, challenge.getMaxAttempts() - challenge.getAttempts());
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OTP",
                    "Invalid verification code. " + remaining + " attempt(s) remaining.");
        }
    }

    private TokenPair completeEmailChange(
            UserEntity user,
            EmailChangeRequestEntity challenge,
            String auditEvent,
            String userAgent,
            String ipAddress) {
        String verifiedNewEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                challenge.getNewEmail(), "email_change_confirm", user.getId(), ipAddress);
        validateAvailableNewEmail(user, verifiedNewEmail);

        Instant now = Instant.now();
        String previousDomain = safeDomain(user.getEmail());
        challenge.setUsedAt(now);
        emailChangeRequestRepository.save(challenge);

        user.setEmail(verifiedNewEmail);
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(now);
        if ("PENDING_VERIFICATION".equalsIgnoreCase(user.getAccountStatus())) {
            user.setAccountStatus("ACTIVE");
        }
        user.setLastLoginAt(now);
        try {
            user = userRepository.save(user);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_REGISTERED",
                    "An account with this email address already exists.");
        }

        refreshTokenRepository.revokeAllForUser(user.getId(), now);
        auditService.record(user.getId(), auditEvent, "USER", user.getId().toString(), "SUCCESS", ipAddress,
                Map.of("previousDomain", previousDomain, "newDomain", safeDomain(verifiedNewEmail)));
        return issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress);
    }

    private static boolean isAccountBlockedStatus(String status) {
        return "SUSPENDED".equalsIgnoreCase(status) || "DISABLED".equalsIgnoreCase(status);
    }

    private String safeDomain(String email) {
        String extracted = emailDomainSecurityService.extractDomainSafe(email);
        return extracted != null ? extracted : "unknown";
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
