package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.OAuthAccountRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.CookieUtil;
import in.ratvic.security.HttpCookieOAuth2AuthorizationRequestRepository;
import in.ratvic.security.JwtService;
import in.ratvic.security.OAuth2FailureHandler;
import in.ratvic.security.OAuth2SuccessHandler;
import in.ratvic.service.AuthService;
import jakarta.servlet.http.Cookie;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class OAuthAndSecurityIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private HttpCookieOAuth2AuthorizationRequestRepository authRequestRepository;

    @Autowired
    private OAuth2SuccessHandler oauth2SuccessHandler;

    @Autowired
    private OAuth2FailureHandler oauth2FailureHandler;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OAuthAccountRepository oauthAccountRepository;

    @Autowired
    private RatvicProperties properties;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private AuthService authService;

    @Test
    void healthPingAllowsAnonymousGetAndHeadButProtectedAuthEndpointRemainsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/health/ping"))
                .andExpect(status().isOk());

        mockMvc.perform(head("/api/v1/health/ping"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void oauthAuthorizationUsesFrontendUrlDespiteRenderProxyHostHeaders() throws Exception {
        for (String provider : List.of("google", "linkedin")) {
            MvcResult res = mockMvc.perform(get("/oauth2/authorization/" + provider)
                            .header("Host", "ratvic-g.onrender.com")
                            .header("X-Forwarded-Host", "ratvic-g.onrender.com")
                            .header("X-Forwarded-Proto", "https"))
                    .andExpect(status().isFound())
                    .andReturn();

            String location = res.getResponse().getHeader(HttpHeaders.LOCATION);
            assertThat(location).isNotBlank();
            String decoded = URLDecoder.decode(location, StandardCharsets.UTF_8);
            assertThat(decoded)
                    .contains("redirect_uri=" + properties.getFrontendUrl() + "/login/oauth2/code/" + provider)
                    .doesNotContain("ratvic-g.onrender.com");

            Cookie stateCookie = res.getResponse()
                    .getCookie(HttpCookieOAuth2AuthorizationRequestRepository.OAUTH2_AUTH_REQUEST_COOKIE);
            assertThat(stateCookie).isNotNull();
            assertThat(stateCookie.isHttpOnly()).isTrue();
            assertThat(stateCookie.getValue()).contains(".");
            assertThat(res.getResponse().getCookie("JSESSIONID")).isNull();
        }
    }

    @Test
    void meEndpointPrefersJwtPrincipalOverOAuthAuthenticationTokenAndNeverThrows500() throws Exception {
        DefaultOAuth2User oauthUser = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", "jwt-override-sub", "email", "jwt-override@ratvic-test.in", "email_verified", true),
                "sub");
        OAuth2AuthenticationToken existingOAuth =
                new OAuth2AuthenticationToken(oauthUser, oauthUser.getAuthorities(), "google");

        // Perform OAuth login first so user + cookies are issued
        MockHttpServletRequest oauthReq = new MockHttpServletRequest("GET", "/login/oauth2/code/google");
        MockHttpServletResponse oauthRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(oauthReq, oauthRes, existingOAuth);
        Cookie accessCookie = oauthRes.getCookie(CookieUtil.ACCESS_COOKIE);
        assertThat(accessCookie).isNotNull();

        // Even if SecurityContext holds a non-RatvicUserPrincipal OAuth2AuthenticationToken,
        // /api/v1/auth/me without JWT returns 401 (never 500 NPE), and with JWT returns 200.
        mockMvc.perform(get("/api/v1/auth/me")
                        .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors
                                .authentication(existingOAuth)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/auth/me")
                        .cookie(accessCookie)
                        .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors
                                .authentication(existingOAuth)))
                .andExpect(status().isOk());
    }

    @Test
    void signedOAuthRequestCookieDetectsTamperingAndRestoresValidRequest() {
        MockHttpServletRequest saveReq = new MockHttpServletRequest();
        MockHttpServletResponse saveRes = new MockHttpServletResponse();

        OAuth2AuthorizationRequest original = OAuth2AuthorizationRequest.authorizationCode()
                .authorizationUri("https://accounts.google.com/o/oauth2/v2/auth")
                .clientId("client-id")
                .redirectUri("https://ratvic.in/login/oauth2/code/google")
                .scopes(Set.of("openid", "email", "profile"))
                .state("state-12345")
                .attributes(attrs -> attrs.put("registration_id", "google"))
                .build();

        authRequestRepository.saveAuthorizationRequest(original, saveReq, saveRes);
        Cookie cookie = saveRes.getCookie(HttpCookieOAuth2AuthorizationRequestRepository.OAUTH2_AUTH_REQUEST_COOKIE);
        assertThat(cookie).isNotNull();

        MockHttpServletRequest loadReq = new MockHttpServletRequest();
        loadReq.setCookies(cookie);
        OAuth2AuthorizationRequest loaded = authRequestRepository.loadAuthorizationRequest(loadReq);
        assertThat(loaded).isNotNull();
        assertThat(loaded.getState()).isEqualTo("state-12345");
        assertThat(loaded.getRedirectUri()).isEqualTo("https://ratvic.in/login/oauth2/code/google");

        Cookie tampered = new Cookie(
                HttpCookieOAuth2AuthorizationRequestRepository.OAUTH2_AUTH_REQUEST_COOKIE,
                cookie.getValue() + "tamper");
        MockHttpServletRequest tamperedReq = new MockHttpServletRequest();
        tamperedReq.setCookies(tampered);
        assertThat(authRequestRepository.loadAuthorizationRequest(tamperedReq)).isNull();
    }

    @Test
    void oauthSuccessHandlerHandlesNewUserOnboardingAndBlocksSuspendedAndUnverifiedUsers() throws Exception {
        // 1. Unverified OIDC email claim rejected cleanly
        DefaultOAuth2User unverifiedUser = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", "sub-unverified", "email", "unverified-oauth@ratvic-test.in", "email_verified", false),
                "sub");
        OAuth2AuthenticationToken unverifiedToken =
                new OAuth2AuthenticationToken(unverifiedUser, unverifiedUser.getAuthorities(), "google");

        MockHttpServletResponse unverifiedRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(new MockHttpServletRequest(), unverifiedRes, unverifiedToken);
        assertThat(unverifiedRes.getRedirectedUrl())
                .isEqualTo(properties.getFrontendUrl() + "/auth-error?reason=email_not_verified");

        // 2. Missing email rejected cleanly
        DefaultOAuth2User missingEmailUser = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", "sub-no-email"),
                "sub");
        OAuth2AuthenticationToken missingEmailToken =
                new OAuth2AuthenticationToken(missingEmailUser, missingEmailUser.getAuthorities(), "linkedin");
        MockHttpServletResponse missingEmailRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(new MockHttpServletRequest(), missingEmailRes, missingEmailToken);
        assertThat(missingEmailRes.getRedirectedUrl())
                .isEqualTo(properties.getFrontendUrl() + "/auth-error?reason=missing_email");

        // 3. Valid new OAuth user created -> cookies set -> redirected to /onboarding
        String oauthEmail = "sso-user@ratvic-test.in";
        DefaultOAuth2User validUser = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of(
                        "sub", "google-sub-9001",
                        "email", oauthEmail,
                        "email_verified", true,
                        "name", "Kiran Deshmukh"),
                "sub");
        OAuth2AuthenticationToken validToken =
                new OAuth2AuthenticationToken(validUser, validUser.getAuthorities(), "google");
        MockHttpServletRequest validReq = new MockHttpServletRequest("GET", "/login/oauth2/code/google");
        validReq.addHeader("X-Forwarded-For", "198.51.100.42");
        MockHttpServletResponse validRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(validReq, validRes, validToken);

        assertThat(validRes.getRedirectedUrl()).isEqualTo(properties.getFrontendUrl() + "/onboarding");
        assertThat(validRes.getHeaders(HttpHeaders.SET_COOKIE))
                .anySatisfy(h -> assertThat(h).contains("ratvic_access=").contains("HttpOnly"));
        assertThat(oauthAccountRepository.findByProviderAndProviderUserId("google", "google-sub-9001")).isPresent();

        // 4. Mark onboarded -> subsequent login redirects to DASHBOARD_URL
        UserEntity persisted = userRepository.findByEmailIgnoreCase(oauthEmail).orElseThrow();
        persisted.setOnboardingCompleted(true);
        userRepository.save(persisted);

        MockHttpServletResponse dashboardRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(validReq, dashboardRes, validToken);
        assertThat(dashboardRes.getRedirectedUrl()).isEqualTo(properties.getDashboardUrl());

        // 5. Suspend account -> OAuth login blocked safely
        persisted.setAccountStatus("SUSPENDED");
        userRepository.save(persisted);

        MockHttpServletResponse suspendedRes = new MockHttpServletResponse();
        oauth2SuccessHandler.onAuthenticationSuccess(validReq, suspendedRes, validToken);
        assertThat(suspendedRes.getRedirectedUrl())
                .isEqualTo(properties.getFrontendUrl() + "/auth-error?reason=account_suspended");
    }

    @Test
    void oauthFailureHandlerSanitizesErrorsAndOriginValidationRejectsUntrustedCrossOriginMutations() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/login/oauth2/code/google");
        MockHttpServletResponse res = new MockHttpServletResponse();
        oauth2FailureHandler.onAuthenticationFailure(
                req,
                res,
                new OAuth2AuthenticationException(
                        new OAuth2Error("authorization_request_not_found"),
                        "Internal stack detail should not leak"));
        assertThat(res.getRedirectedUrl())
                .isEqualTo(properties.getFrontendUrl() + "/auth-error?reason=oauth_session_expired");

        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Origin", "https://evil.vercel.app"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));

        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Origin", "https://app.ratvic.in"))
                .andExpect(status().isOk());
    }

    @Test
    void cookieUtilResolvesRatvicDomainBehindProxyWhileOmittingForPreviewHosts() {
        RatvicProperties props = new RatvicProperties();
        props.setFrontendUrl("https://ratvic.in");
        props.getCookies().setSecure(true);
        props.getCookies().setSameSite("Lax");
        props.getCookies().setDomain(".ratvic.in");
        CookieUtil util = new CookieUtil(props);

        // Vercel -> Render proxy overwrites X-Forwarded-Host to onrender.com, Origin preserves ratvic.in
        MockHttpServletRequest ratvicApiReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        ratvicApiReq.addHeader("X-Forwarded-Host", "ratvic-g.onrender.com");
        ratvicApiReq.addHeader("Origin", "https://ratvic.in");
        MockHttpServletResponse ratvicApiRes = new MockHttpServletResponse();
        util.setAuthCookies(ratvicApiReq, ratvicApiRes, "acc-1", "ref-1");
        assertThat(ratvicApiRes.getHeaders(HttpHeaders.SET_COOKIE))
                .allSatisfy(h -> assertThat(h).contains("Domain=.ratvic.in").contains("SameSite=Lax"));

        // OAuth callback via Vercel -> Render carries Google Referer & onrender host, but path matches frontendUrl host
        MockHttpServletRequest oauthCbReq = new MockHttpServletRequest("GET", "/login/oauth2/code/google");
        oauthCbReq.addHeader("X-Forwarded-Host", "ratvic-g.onrender.com");
        oauthCbReq.addHeader("Referer", "https://accounts.google.com/");
        MockHttpServletResponse oauthCbRes = new MockHttpServletResponse();
        util.setAuthCookies(oauthCbReq, oauthCbRes, "acc-2", "ref-2");
        assertThat(oauthCbRes.getHeaders(HttpHeaders.SET_COOKIE))
                .allSatisfy(h -> assertThat(h).contains("Domain=.ratvic.in"));

        // Vercel preview URL must NOT receive Domain=.ratvic.in
        MockHttpServletRequest previewReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        previewReq.addHeader("X-Forwarded-Host", "ratvic-g.onrender.com");
        previewReq.addHeader("Origin", "https://ratvic-g-mu.vercel.app");
        MockHttpServletResponse previewRes = new MockHttpServletResponse();
        util.setAuthCookies(previewReq, previewRes, "acc-3", "ref-3");
        assertThat(previewRes.getHeaders(HttpHeaders.SET_COOKIE))
                .allSatisfy(h -> assertThat(h).doesNotContain("Domain=.ratvic.in"));

        MockHttpServletRequest ipReq = new MockHttpServletRequest();
        ipReq.addHeader("X-Forwarded-For", "203.0.113.9, 10.0.0.1");
        assertThat(ClientIpResolver.resolve(ipReq)).isEqualTo("203.0.113.9");
    }

    @Test
    void rbacIsolationSuspendedRefreshAndOAuthAccountLinkingEnforced() throws Exception {
        // 1. Existing user links LinkedIn OAuth cleanly without duplicating UserEntity
        String sharedEmail = "linked-sso-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        UserEntity member = new UserEntity();
        member.setEmail(sharedEmail);
        member.setFullName("Member Ops");
        member.setRole("MEMBER");
        member.setAccountStatus("ACTIVE");
        member.setEmailVerified(true);
        member.setEmailVerifiedAt(Instant.now());
        member = userRepository.save(member);

        long userCountBefore = userRepository.count();
        AuthService.TokenPair linkedinPair = authService.upsertOAuthLogin(
                "linkedin", "ln-sub-100", sharedEmail, "Member Ops", null, "JUnit", "127.0.0.1");
        assertThat(userRepository.count()).isEqualTo(userCountBefore);
        assertThat(linkedinPair.user().id()).isEqualTo(member.getId());
        assertThat(oauthAccountRepository.findByProviderAndProviderUserId("linkedin", "ln-sub-100")).isPresent();

        // 2. Role hierarchy enforcement across Customer / CRM / Admin Console APIs
        Cookie memberCookie = new Cookie("ratvic_access", linkedinPair.accessToken());
        mockMvc.perform(get("/api/v1/crm/overview").cookie(memberCookie)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(memberCookie)).andExpect(status().isForbidden());

        UserEntity crmMgr = new UserEntity();
        crmMgr.setEmail("crm-mgr-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in");
        crmMgr.setFullName("CRM Manager");
        crmMgr.setRole("CRM_MANAGER");
        crmMgr.setAccountStatus("ACTIVE");
        crmMgr.setEmailVerified(true);
        crmMgr.setEmailVerifiedAt(Instant.now());
        crmMgr = userRepository.save(crmMgr);
        Cookie crmCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(crmMgr));
        mockMvc.perform(get("/api/v1/crm/overview").cookie(crmCookie)).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(crmCookie)).andExpect(status().isForbidden());

        UserEntity admin = new UserEntity();
        admin.setEmail("sys-admin-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in");
        admin.setFullName("Platform Admin");
        admin.setRole("ADMIN");
        admin.setAccountStatus("ACTIVE");
        admin.setEmailVerified(true);
        admin.setEmailVerifiedAt(Instant.now());
        admin = userRepository.save(admin);
        Cookie adminCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(admin));
        mockMvc.perform(get("/api/v1/admin/overview").cookie(adminCookie)).andExpect(status().isOk());

        // 3. Suspending user blocks both access JWT AND refresh cookie rotation
        member.setAccountStatus("SUSPENDED");
        userRepository.save(member);
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("ratvic_refresh", linkedinPair.refreshToken())))
                .andExpect(status().isForbidden());
    }

    @Test
    void oauthMfaUsesHttpOnlyChallengeCookieClearsPriorSessionAndRejectsUrlLeak() throws Exception {
        String email = "oauth-mfa-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in";
        UserEntity user = new UserEntity();
        user.setEmail(email);
        user.setFullName("OAuth MFA Operator");
        user.setRole("MEMBER");
        user.setAccountStatus("ACTIVE");
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(Instant.now());
        user.setOnboardingCompleted(true);
        user = userRepository.save(user);

        // Enroll TOTP
        var totpServiceBean = org.springframework.test.util.ReflectionTestUtils.getField(authService, "totpService");
        assertThat(totpServiceBean).isInstanceOf(in.ratvic.service.TotpService.class);
        in.ratvic.service.TotpService totp = (in.ratvic.service.TotpService) totpServiceBean;
        var setup = totp.initiateEnrollment(user.getId(), "127.0.0.1");
        dev.samstevens.totp.code.DefaultCodeGenerator gen =
                new dev.samstevens.totp.code.DefaultCodeGenerator(dev.samstevens.totp.code.HashingAlgorithm.SHA1, 6);
        long enrollStep = Math.floorDiv(Instant.now().getEpochSecond(), 30L) - 1;
        totp.confirmEnrollment(user.getId(), gen.generate(setup.manualKey(), enrollStep), "127.0.0.1");

        // Trigger OAuth2SuccessHandler while browser holds stale ratvic_access cookie
        DefaultOAuth2User principal = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", "google-mfa-" + user.getId(), "email", email, "email_verified", true, "name", "OAuth MFA"),
                "sub");
        OAuth2AuthenticationToken oauthToken =
                new OAuth2AuthenticationToken(principal, principal.getAuthorities(), "google");
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/login/oauth2/code/google");
        req.setCookies(new Cookie(CookieUtil.ACCESS_COOKIE, "stale-other-user-token"));
        MockHttpServletResponse res = new MockHttpServletResponse();

        oauth2SuccessHandler.onAuthenticationSuccess(req, res, oauthToken);

        // Redirect must NEVER leak challenge token in query string
        assertThat(res.getRedirectedUrl()).isEqualTo(properties.getFrontendUrl() + "/login?mfa=required");
        assertThat(res.getRedirectedUrl()).doesNotContain("mfaChallenge");

        // Prior auth cookies cleared, HttpOnly MFA challenge cookie issued, zero active access token issued
        Cookie mfaCookie = res.getCookie(CookieUtil.MFA_CHALLENGE_COOKIE);
        assertThat(mfaCookie).isNotNull();
        assertThat(mfaCookie.isHttpOnly()).isTrue();
        Cookie clearedAccess = res.getCookie(CookieUtil.ACCESS_COOKIE);
        assertThat(clearedAccess).isNotNull();
        assertThat(clearedAccess.getMaxAge()).isZero();

        // /mfa-challenge inspects status without leaking raw token
        mockMvc.perform(get("/api/v1/auth/mfa-challenge").cookie(mfaCookie))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.pending").value(true))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.loginMethod").value("OAUTH_GOOGLE"));

        // Verify via HttpOnly cookie with empty JSON challengeToken succeeds once, then replay rejects
        String otpCode = gen.generate(setup.manualKey(), enrollStep + 1);
        MvcResult verifyRes = mockMvc.perform(post("/api/v1/auth/verify-totp")
                        .cookie(mfaCookie)
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"" + otpCode + "\"}"))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.status").value("AUTHENTICATED"))
                .andReturn();
        assertThat(verifyRes.getResponse().getCookie(CookieUtil.ACCESS_COOKIE)).isNotNull();
        Cookie clearedMfa = verifyRes.getResponse().getCookie(CookieUtil.MFA_CHALLENGE_COOKIE);
        assertThat(clearedMfa).isNotNull();
        assertThat(clearedMfa.getMaxAge()).isZero();

        mockMvc.perform(post("/api/v1/auth/verify-totp")
                        .cookie(mfaCookie)
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"" + otpCode + "\"}"))
                .andExpect(status().isUnauthorized());
    }
}
