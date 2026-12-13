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

    public AuthService(
            UserRepository userRepository,
            OrganizationRepository organizationRepository,
            OrganizationMemberRepository organizationMemberRepository,
            EmailVerificationTokenRepository verificationTokenRepository,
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
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.organizationMemberRepository = organizationMemberRepository;
        this.verificationTokenRepository = verificationTokenRepository;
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
    }

    public record TokenPair(String accessToken, String refreshToken, UserProfileResponse user) {}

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
    public TokenPair login(LoginRequest req, String userAgent, String ipAddress) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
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

        if (!user.isEmailVerified()) {
            auditService.record(user.getId(), "USER_LOGIN", "USER", user.getId().toString(), "BLOCKED", ipAddress,
                    Map.of("reason", "email_not_verified"));
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Please verify your email address with the 6-digit OTP before signing in.");
        }

        if ("SUSPENDED".equalsIgnoreCase(user.getAccountStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }

        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        TokenPair pair = issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress);
        auditService.record(user.getId(), "USER_LOGIN", "USER", user.getId().toString(), "SUCCESS", ipAddress, Map.of());
        return pair;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TokenPair verifyOtp(VerifyOtpRequest req, String userAgent, String ipAddress) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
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
        String email = req.email().trim().toLowerCase(Locale.ROOT);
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
        String email = req.email().trim().toLowerCase(Locale.ROOT);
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
            String email = req.email().trim().toLowerCase(Locale.ROOT);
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

        return new AuthMessageResponse("PASSWORD_UPDATED", "Password updated. You may now sign in.", null);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public TokenPair refreshSession(String rawRefreshToken, String userAgent, String ipAddress) {
        if (!StringUtils.hasText(rawRefreshToken)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "MISSING_REFRESH_TOKEN", "Refresh token missing.");
        }

        String hash = JwtService.sha256Hex(rawRefreshToken);
        RefreshTokenEntity current = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                        "Session expired. Please sign in again."));

        if (current.getRevokedAt() != null) {
            // Reuse detection: revoke entire token family immediately
            refreshTokenRepository.revokeFamily(current.getFamilyId(), Instant.now());
            auditService.record(current.getUserId(), "REFRESH_TOKEN_REUSE_DETECTED", "REFRESH_FAMILY",
                    current.getFamilyId().toString(), "REVOKED", ipAddress, Map.of());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_REUSED",
                    "Security alert: refresh token reuse detected. Please sign in again.");
        }

        if (current.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED",
                    "Session expired. Please sign in again.");
        }

        UserEntity user = userRepository.findById(current.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "User not found."));

        if ("SUSPENDED".equalsIgnoreCase(user.getAccountStatus())) {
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

    @Transactional(readOnly = true)
    public List<ActiveSessionResponse> listActiveSessions(UUID userId) {
        return refreshTokenRepository
                .findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(userId, Instant.now())
                .stream()
                .map(rt -> new ActiveSessionResponse(
                        rt.getId(),
                        rt.getFamilyId(),
                        rt.getUserAgent(),
                        rt.getIpAddress(),
                        rt.getCreatedAt(),
                        rt.getExpiresAt()))
                .toList();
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
    public TokenPair upsertOAuthLogin(
            String provider,
            String providerUserId,
            String email,
            String fullName,
            String avatarUrl,
            String userAgent,
            String ipAddress) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        Optional<OAuthAccountEntity> existingLink = oauthAccountRepository
                .findByProviderAndProviderUserId(provider, providerUserId);

        UserEntity user;
        if (existingLink.isPresent()) {
            user = userRepository.findById(existingLink.get().getUserId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Linked user not found."));
        } else {
            user = userRepository.findByEmailIgnoreCase(normalizedEmail).orElseGet(() -> {
                UserEntity created = new UserEntity();
                created.setEmail(normalizedEmail);
                created.setFullName(StringUtils.hasText(fullName) ? fullName.trim() : normalizedEmail);
                created.setAvatarUrl(avatarUrl);
                created.setRole("MEMBER");
                created.setAccountStatus("ACTIVE");
                created.setEmailVerified(true);
                created.setEmailVerifiedAt(Instant.now());
                return userRepository.save(created);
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

        if ("SUSPENDED".equalsIgnoreCase(user.getAccountStatus())) {
            auditService.record(user.getId(), "OAUTH_LOGIN", "USER", user.getId().toString(), "BLOCKED", ipAddress,
                    Map.of("provider", provider, "reason", "account_suspended"));
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED",
                    "This account has been suspended. Contact operations@ratvic.in.");
        }

        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(Instant.now());
            user.setAccountStatus("ACTIVE");
        }
        if (StringUtils.hasText(avatarUrl) && !StringUtils.hasText(user.getAvatarUrl())) {
            user.setAvatarUrl(avatarUrl);
        }
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        auditService.record(user.getId(), "OAUTH_LOGIN", "USER", user.getId().toString(), "SUCCESS", ipAddress,
                Map.of("provider", provider));
        return issueTokenPair(user, UUID.randomUUID(), userAgent, ipAddress);
    }

    private TokenPair completeEmailVerification(
            UserEntity user,
            EmailVerificationTokenEntity token,
            String userAgent,
            String ipAddress) {
        if ("SUSPENDED".equalsIgnoreCase(user.getAccountStatus())) {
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
                user.getLastLoginAt());
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
