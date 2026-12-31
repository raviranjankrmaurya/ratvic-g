package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.JwtService;
import in.ratvic.service.*;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class EmailProtectionWorkflowUnitTest {

    private UserRepository userRepository;
    private OrganizationRepository organizationRepository;
    private OrganizationMemberRepository organizationMemberRepository;
    private EmailVerificationTokenRepository verificationTokenRepository;
    private EmailChangeRequestRepository emailChangeRequestRepository;
    private PasswordResetTokenRepository passwordResetTokenRepository;
    private RefreshTokenRepository refreshTokenRepository;
    private OAuthAccountRepository oauthAccountRepository;
    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private EmailService emailService;
    private AuditService auditService;
    private AdminSystemHealthService systemConfigService;
    private EmailDomainSecurityService emailDomainSecurityService;
    private AuthService authService;
    private CustomerAppService customerAppService;
    private AdminControlPlaneService adminControlPlaneService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        organizationRepository = mock(OrganizationRepository.class);
        organizationMemberRepository = mock(OrganizationMemberRepository.class);
        verificationTokenRepository = mock(EmailVerificationTokenRepository.class);
        emailChangeRequestRepository = mock(EmailChangeRequestRepository.class);
        passwordResetTokenRepository = mock(PasswordResetTokenRepository.class);
        refreshTokenRepository = mock(RefreshTokenRepository.class);
        oauthAccountRepository = mock(OAuthAccountRepository.class);
        passwordEncoder = new BCryptPasswordEncoder(4);

        RatvicProperties props = new RatvicProperties();
        props.getJwt().setSecret("unit-test-secret-signing-key-at-least-256-bits-long-2026");
        props.getAuth().setVerifyEmailMx(false);
        props.getAuth().setReputationApiEnabled(false);

        jwtService = new JwtService(props);
        emailService = mock(EmailService.class);
        auditService = mock(AuditService.class);
        systemConfigService = mock(AdminSystemHealthService.class);
        when(systemConfigService.getStringConfig(anyString(), anyString())).thenReturn("");
        when(systemConfigService.getIntConfig("otp_expiry_minutes", 15)).thenReturn(15);
        when(systemConfigService.getIntConfig("otp_max_verification_attempts", 5)).thenReturn(5);

        emailDomainSecurityService = new EmailDomainSecurityService(
                props,
                systemConfigService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.VALID,
                (email, domain) -> EmailDomainSecurityService.ReputationVerdict.INDETERMINATE,
                url -> "");

        authService = new AuthService(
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
                props,
                systemConfigService,
                emailDomainSecurityService);

        TenantContextService tenantContext = mock(TenantContextService.class);
        when(tenantContext.resolveAndBindOrganization(any())).thenReturn(UUID.fromString("00000000-0000-0000-0000-000000000010"));
        customerAppService = new CustomerAppService(
                tenantContext,
                mock(AiAgentRepository.class),
                mock(AutomationRepository.class),
                mock(IntegrationRepository.class),
                mock(DocumentRepository.class),
                mock(DocumentExtractionJobRepository.class),
                mock(ReconciliationRunRepository.class),
                organizationRepository,
                organizationMemberRepository,
                userRepository,
                mock(AuditLogRepository.class),
                mock(ReconciliationService.class),
                mock(RustEngineClient.class),
                auditService,
                systemConfigService,
                emailDomainSecurityService,
                mock(DocumentMalwareScanner.class),
                mock(NeonObjectStorageService.class));

        adminControlPlaneService = new AdminControlPlaneService(
                organizationRepository,
                organizationMemberRepository,
                userRepository,
                refreshTokenRepository,
                mock(PlatformProductRepository.class),
                mock(PlatformProductPriceHistoryRepository.class),
                mock(AiAgentRepository.class),
                mock(IntegrationRepository.class),
                mock(DocumentRepository.class),
                mock(AdminProjectRepository.class),
                mock(AdminProjectMilestoneRepository.class),
                mock(AdminProjectHistoryRepository.class),
                mock(OrganizationSubscriptionRepository.class),
                mock(BillingInvoiceRepository.class),
                mock(BillingAdjustmentRepository.class),
                mock(SupportTicketRepository.class),
                mock(SupportTicketMessageRepository.class),
                mock(AuditLogRepository.class),
                mock(SecurityAlertRepository.class),
                systemConfigService,
                auditService,
                emailDomainSecurityService,
                passwordEncoder);
    }

    @Test
    void signupOAuthInviteAdminCreateAndEmailChangeBlockDisposableWhileExistingLoginWorks() {
        // 1. Signup rejects disposable email before saving user
        assertThatThrownBy(() -> authService.signUp(
                new SignUpRequest("Temp User", "test@mailinator.com", "StrongPass#2026", "Acme", "Ops"), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessage(EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);

        // 2. OAuth rejects disposable provider address and allows new & linked legitimate OAuth logins
        assertThatThrownBy(() -> authService.upsertOAuthLogin(
                "google", "sub-disp", "burner@yopmail.com", "Burner", null, "JUnit", "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("DISPOSABLE_EMAIL_NOT_ALLOWED"));

        when(oauthAccountRepository.findByProviderAndProviderUserId("google", "sub-legit")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("oauth@gmail.com")).thenReturn(Optional.empty());
        org.mockito.stubbing.Answer<UserEntity> saveUserAnswer = inv -> {
            UserEntity u = inv.getArgument(0);
            if (u.getId() == null) u.setId(UUID.randomUUID());
            return u;
        };
        when(userRepository.save(any(UserEntity.class))).thenAnswer(saveUserAnswer);
        when(userRepository.saveAndFlush(any(UserEntity.class))).thenAnswer(saveUserAnswer);
        AuthService.TokenPair oauthPair = authService.upsertOAuthLogin(
                "google", "sub-legit", "oauth@gmail.com", "OAuth User", null, "JUnit", "127.0.0.1");
        assertThat(oauthPair.user().email()).isEqualTo("oauth@gmail.com");
        assertThat(oauthPair.user().emailVerified()).isTrue();
        verify(oauthAccountRepository).save(any(OAuthAccountEntity.class));

        // 3. Org invite rejects disposable email
        UUID actorId = UUID.randomUUID();
        assertThatThrownBy(() -> customerAppService.inviteMember(actorId, "invitee@yopmail.com", "MEMBER", "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessage(EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);

        // 4. Admin user creation rejects disposable email & admin manual blocklist refresh succeeds safely
        assertThatThrownBy(() -> adminControlPlaneService.createUser(
                actorId,
                Map.of("fullName", "Admin Created", "email", "tmp@temp-mail.org", "role", "MEMBER"),
                "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessage(EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);
        Map<String, Object> refreshResult = adminControlPlaneService.refreshDisposableBlocklist(actorId, "127.0.0.1");
        assertThat(refreshResult).containsKey("refreshStatus");

        // 5. Authenticated email change rejects disposable email
        UserEntity legitUser = new UserEntity();
        legitUser.setId(UUID.randomUUID());
        legitUser.setEmail("ops@gmail.com");
        legitUser.setFullName("Legit User");
        legitUser.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
        legitUser.setRole("MEMBER");
        legitUser.setAccountStatus("ACTIVE");
        legitUser.setEmailVerified(true);
        when(userRepository.findById(legitUser.getId())).thenReturn(Optional.of(legitUser));
        when(userRepository.findByEmailIgnoreCase("ops@gmail.com")).thenReturn(Optional.of(legitUser));
        when(organizationMemberRepository.findByUserIdOrderByCreatedAtAsc(legitUser.getId())).thenReturn(List.of());

        assertThatThrownBy(() -> authService.requestEmailChange(
                legitUser.getId(), new RequestEmailChangeRequest("swap@mailinator.com"), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessage(EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);

        // 6. Existing legitimate verified user login succeeds
        AuthService.TokenPair pair = authService.login(
                new LoginRequest("ops@gmail.com", "StrongPass#2026"), "JUnit", "127.0.0.1");
        assertThat(pair.user().email()).isEqualTo("ops@gmail.com");
    }

    @Test
    void existingDisposableAccountRemediationAndOtpFailureExpiryReplayAndConcurrency() {
        UserEntity legacy = new UserEntity();
        legacy.setId(UUID.randomUUID());
        legacy.setEmail("legacy@yopmail.com");
        legacy.setFullName("Legacy Account");
        legacy.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
        legacy.setRole("MEMBER");
        legacy.setAccountStatus("ACTIVE");
        legacy.setEmailVerified(true);

        when(userRepository.findAll()).thenReturn(List.of(legacy));
        when(userRepository.findById(legacy.getId())).thenReturn(Optional.of(legacy));
        when(userRepository.findByEmailIgnoreCase("legacy@yopmail.com")).thenReturn(Optional.of(legacy));
        when(userRepository.existsByEmailIgnoreCase("permanent@ratvic-corp.in")).thenReturn(false);
        when(organizationMemberRepository.findByUserIdOrderByCreatedAtAsc(legacy.getId())).thenReturn(List.of());
        when(userRepository.save(any(UserEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        // Non-destructive admin audit report identifies existing disposable account
        Map<String, Object> report = adminControlPlaneService.getDisposableEmailAuditReport();
        assertThat(report.get("flaggedCount")).isEqualTo(1);
        assertThat(legacy.getAccountStatus()).isEqualTo("ACTIVE");

        // Login prompts remediation rather than deleting or suspending
        assertThatThrownBy(() -> authService.login(
                new LoginRequest("legacy@yopmail.com", "StrongPass#2026"), "JUnit", "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("DISPOSABLE_EMAIL_REMEDIATION_REQUIRED"));

        AtomicReference<EmailChangeRequestEntity> activeChallenge = new AtomicReference<>();
        when(emailChangeRequestRepository.findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(legacy.getId()))
                .thenAnswer(inv -> Optional.ofNullable(activeChallenge.get()).filter(c -> c.getUsedAt() == null));
        when(emailChangeRequestRepository.expireActiveForUser(eq(legacy.getId()), any(Instant.class)))
                .thenAnswer(inv -> {
                    EmailChangeRequestEntity cur = activeChallenge.get();
                    if (cur != null && cur.getUsedAt() == null) {
                        cur.setUsedAt(inv.getArgument(1));
                        return 1;
                    }
                    return 0;
                });
        when(emailChangeRequestRepository.save(any(EmailChangeRequestEntity.class))).thenAnswer(inv -> {
            EmailChangeRequestEntity entity = inv.getArgument(0);
            if (entity.getUsedAt() == null) {
                activeChallenge.set(entity);
            }
            return entity;
        });

        // First remediation request
        authService.requestDisposableEmailRemediation(
                new DisposableEmailRemediationRequest("legacy@yopmail.com", "StrongPass#2026", "permanent@ratvic-corp.in"),
                "127.0.0.1");
        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).sendEmailChangeOtpAndLink(
                eq("permanent@ratvic-corp.in"), anyString(), otpCaptor.capture(), anyString());
        String firstOtp = otpCaptor.getValue();

        // Concurrent / second remediation request invalidates first OTP
        authService.requestDisposableEmailRemediation(
                new DisposableEmailRemediationRequest("legacy@yopmail.com", "StrongPass#2026", "permanent@ratvic-corp.in"),
                "127.0.0.1");
        verify(emailService, atLeastOnce()).sendEmailChangeOtpAndLink(
                eq("permanent@ratvic-corp.in"), anyString(), otpCaptor.capture(), anyString());
        String secondOtp = otpCaptor.getValue();

        if (!firstOtp.equals(secondOtp)) {
            assertThatThrownBy(() -> authService.confirmDisposableEmailRemediation(
                    new DisposableEmailConfirmRequest("legacy@yopmail.com", "permanent@ratvic-corp.in", firstOtp),
                    "JUnit",
                    "127.0.0.1"))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("INVALID_OTP"));
        }

        // Expired OTP fails cleanly
        activeChallenge.get().setExpiresAt(Instant.now().minusSeconds(60));
        assertThatThrownBy(() -> authService.confirmDisposableEmailRemediation(
                new DisposableEmailConfirmRequest("legacy@yopmail.com", "permanent@ratvic-corp.in", secondOtp),
                "JUnit",
                "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("OTP_EXPIRED"));

        // Restore expiry, exhaust max attempts -> OTP_MAX_ATTEMPTS
        activeChallenge.get().setExpiresAt(Instant.now().plusSeconds(300));
        activeChallenge.get().setAttempts(5);
        assertThatThrownBy(() -> authService.confirmDisposableEmailRemediation(
                new DisposableEmailConfirmRequest("legacy@yopmail.com", "permanent@ratvic-corp.in", secondOtp),
                "JUnit",
                "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("OTP_MAX_ATTEMPTS"));

        // Reset attempts & confirm successfully
        activeChallenge.get().setAttempts(0);
        AuthService.TokenPair restored = authService.confirmDisposableEmailRemediation(
                new DisposableEmailConfirmRequest("legacy@yopmail.com", "permanent@ratvic-corp.in", secondOtp),
                "JUnit",
                "127.0.0.1");
        assertThat(restored.user().email()).isEqualTo("permanent@ratvic-corp.in");
        assertThat(restored.user().emailVerified()).isTrue();

        // Replay of used OTP cannot succeed
        assertThatThrownBy(() -> authService.confirmEmailChange(
                legacy.getId(), new ConfirmEmailChangeRequest(null, secondOtp), "JUnit", "127.0.0.1"))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void businessEmailLookupNormalizationAndDisabledAccountLoginChecks() {
        assertThat(emailDomainSecurityService.normalizeForLookup("  Employee@Company.COM.  "))
                .isEqualTo("employee@company.com");
        assertThat(emailDomainSecurityService.normalizeForLookup("  Finance@ExportCompany.in "))
                .isEqualTo("finance@exportcompany.in");
        assertThat(emailDomainSecurityService.normalizeForLookup("CFO@Bücher-Operations.DE."))
                .isEqualTo("cfo@xn--bcher-operations-jzb.de");
        assertThat(emailDomainSecurityService.normalizeForLookup("accounts@company.in"))
                .isEqualTo("accounts@company.in");
        assertThat(emailDomainSecurityService.normalizeForLookup("admin@manufacturing-company.com"))
                .isEqualTo("admin@manufacturing-company.com");
        assertThat(emailDomainSecurityService.normalizeForLookup("user@custom-domain.org"))
                .isEqualTo("user@custom-domain.org");

        String rawPw = "CorporatePass#2026";
        String encodedPw = passwordEncoder.encode(rawPw);

        UserEntity corpUser = new UserEntity();
        corpUser.setId(UUID.randomUUID());
        corpUser.setEmail("finance@exportcompany.in");
        corpUser.setFullName("Finance Controller");
        corpUser.setPasswordHash(encodedPw);
        corpUser.setRole("MEMBER");
        corpUser.setAccountStatus("ACTIVE");
        corpUser.setEmailVerified(true);

        UserEntity idnUser = new UserEntity();
        idnUser.setId(UUID.randomUUID());
        idnUser.setEmail("cfo@xn--bcher-operations-jzb.de");
        idnUser.setFullName("IDN Finance");
        idnUser.setPasswordHash(encodedPw);
        idnUser.setRole("MEMBER");
        idnUser.setAccountStatus("ACTIVE");
        idnUser.setEmailVerified(true);

        UserEntity disabledUser = new UserEntity();
        disabledUser.setId(UUID.randomUUID());
        disabledUser.setEmail("disabled@custom-domain.org");
        disabledUser.setFullName("Disabled User");
        disabledUser.setPasswordHash(encodedPw);
        disabledUser.setRole("MEMBER");
        disabledUser.setAccountStatus("DISABLED");
        disabledUser.setEmailVerified(true);

        when(userRepository.findByEmailIgnoreCase("finance@exportcompany.in")).thenReturn(Optional.of(corpUser));
        when(userRepository.findByEmailIgnoreCase("cfo@xn--bcher-operations-jzb.de")).thenReturn(Optional.of(idnUser));
        when(userRepository.findByEmailIgnoreCase("disabled@custom-domain.org")).thenReturn(Optional.of(disabledUser));
        when(userRepository.save(any(UserEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(refreshTokenRepository.save(any(RefreshTokenEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(organizationMemberRepository.findByUserIdOrderByCreatedAtAsc(any())).thenReturn(List.of());

        AuthService.TokenPair corpSession = authService.login(
                new LoginRequest("  FINANCE@ExportCompany.IN.  ", rawPw), "JUnit", "127.0.0.1");
        assertThat(corpSession.user().email()).isEqualTo("finance@exportcompany.in");

        AuthService.TokenPair idnSession = authService.login(
                new LoginRequest("  CFO@Bücher-Operations.DE  ", rawPw), "JUnit", "127.0.0.1");
        assertThat(idnSession.user().email()).isEqualTo("cfo@xn--bcher-operations-jzb.de");

        assertThatThrownBy(() -> authService.login(
                new LoginRequest("disabled@custom-domain.org", rawPw), "JUnit", "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getCode()).isEqualTo("ACCOUNT_SUSPENDED"));
    }
}
