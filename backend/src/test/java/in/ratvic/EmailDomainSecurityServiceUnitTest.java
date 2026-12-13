package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import in.ratvic.config.RateLimitFilter;
import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AdminSystemHealthService;
import in.ratvic.service.AuditService;
import in.ratvic.service.EmailDomainSecurityService;
import in.ratvic.web.exception.ApiException;
import java.io.IOException;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;

class EmailDomainSecurityServiceUnitTest {

    private RatvicProperties properties;
    private AdminSystemHealthService configService;
    private AuditService auditService;

    @BeforeEach
    void setUp() {
        properties = new RatvicProperties();
        properties.getAuth().setVerifyEmailMx(false);
        properties.getAuth().setReputationApiEnabled(false);
        configService = mock(AdminSystemHealthService.class);
        when(configService.getStringConfig(anyString(), anyString())).thenReturn("");
        auditService = mock(AuditService.class);
    }

    @Test
    void permitsAllMajorLegitimateProvidersRelaysAndHandlesIdnPunycodeAndNormalization() {
        EmailDomainSecurityService svc = new EmailDomainSecurityService(
                properties,
                configService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.VALID,
                (email, domain) -> EmailDomainSecurityService.ReputationVerdict.INDETERMINATE,
                url -> "");

        assertThat(svc.loadedDomainCount()).isGreaterThanOrEqualTo(10_000);

        for (String ok : new String[] {
            "  User@Gmail.com  ",
            "Finance@Outlook.COM",
            "buyer@yahoo.com",
            "member@icloud.com",
            "lead@proton.me",
            "ops@zoho.com",
            "controller@fastmail.com",
            "alias@privaterelay.appleid.com",
            "relay@mozmail.com",
            "fx@relay.firefox.com",
            "shield@duck.com",
            "inbox@simplelogin.com",
            "forward@addy.io",
            "Ops@Acme-Manufacturing.IN."
        }) {
            assertThat(svc.normalizeAndValidateForSignup(ok, "127.0.0.1")).contains("@");
        }

        // IDN / Punycode normalization converts internationalized hostname to lowercase ASCII Punycode
        assertThat(svc.normalizeAndValidateForSignup("  CFO@Bücher-Operations.DE. ", "127.0.0.1"))
                .isEqualTo("cfo@xn--bcher-operations-jzb.de");

        for (String blocked : new String[] {
            "burner@mailinator.com",
            "Throwaway@YOPMAIL.COM",
            "temp@temp-mail.org",
            "sub@eu.mailinator.com",
            "sub@mx.guerrillamail.com",
            "tenmin@10minutemail.com"
        }) {
            assertThatThrownBy(() -> svc.normalizeAndValidateForSignup(blocked, "127.0.0.1"))
                    .isInstanceOf(ApiException.class)
                    .hasMessage(EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);
        }

        for (String invalid : new String[] {
            "", "invalid", "a@b", "user@bad..domain.com", ".leading@gmail.com", "trailing.@gmail.com", "a..b@gmail.com"
        }) {
            assertThatThrownBy(() -> svc.normalizeAndValidateForSignup(invalid, "127.0.0.1"))
                    .isInstanceOf(ApiException.class);
        }
    }

    @Test
    void honorsAllowlistOverridePersistsRefreshStateAndRejectsInvalidOrOversizedFeeds() {
        when(configService.getStringConfig(EmailDomainSecurityService.ALLOWLIST_CONFIG_KEY, ""))
                .thenReturn("mailinator.com, xn--bcher-kva.example");

        properties.getAuth().setReputationApiEnabled(true);
        String mockRemoteFeed = IntStream.range(0, 120)
                .mapToObj(i -> "dynamic-throwaway-" + i + ".example")
                .collect(Collectors.joining("\n"))
                + "\ngmail.com\nprivaterelay.appleid.com\nfastmail.com\n";

        EmailDomainSecurityService svc = new EmailDomainSecurityService(
                properties,
                configService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.INDETERMINATE,
                (email, domain) -> {
                    if ("api-flagged-burner.org".equals(domain)) {
                        return EmailDomainSecurityService.ReputationVerdict.DISPOSABLE;
                    }
                    throw new RuntimeException("Simulated external timeout");
                },
                url -> mockRemoteFeed);

        // Allowlist permits explicitly allowed disposable domain without touching bundled set
        assertThat(svc.normalizeAndValidateForSignup("Sandbox@Mailinator.com", "127.0.0.1"))
                .isEqualTo("sandbox@mailinator.com");

        // External timeout still permits legitimate domain under fallback policy
        assertThat(svc.normalizeAndValidateForSignup("controller@trusted-corp.com", "127.0.0.1"))
                .isEqualTo("controller@trusted-corp.com");

        // Reputation verdict DISPOSABLE rejects non-protected domain
        assertThatThrownBy(() -> svc.normalizeAndValidateForSignup("test@api-flagged-burner.org", "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessage(EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);

        // Scheduled refresh updates dynamic list, persists state, and refuses to block protected providers
        EmailDomainSecurityService.RefreshOutcome outcome = svc.refreshBlocklistNow();
        assertThat(outcome.updated()).isTrue();
        assertThat(outcome.status()).isEqualTo("UPDATED");
        verify(configService, atLeastOnce()).upsertSystemConfigValue(
                eq(EmailDomainSecurityService.LAST_REFRESH_STATUS_CONFIG_KEY), eq("UPDATED"), eq("SECURITY"), anyString());
        assertThatThrownBy(() -> svc.normalizeAndValidateForSignup("a@dynamic-throwaway-5.example", "127.0.0.1"))
                .isInstanceOf(ApiException.class);
        assertThat(svc.normalizeAndValidateForSignup("safe@gmail.com", "127.0.0.1")).isEqualTo("safe@gmail.com");
        assertThat(svc.normalizeAndValidateForSignup("safe@fastmail.com", "127.0.0.1")).isEqualTo("safe@fastmail.com");

        // HTML / insufficient-domain feed retains bundled dataset without throwing
        EmailDomainSecurityService htmlFeedSvc = new EmailDomainSecurityService(
                properties, configService, auditService,
                d -> EmailDomainSecurityService.MxStatus.VALID,
                (e, d) -> EmailDomainSecurityService.ReputationVerdict.INDETERMINATE,
                url -> "<html><body>502 Bad Gateway</body></html>");
        assertThat(htmlFeedSvc.refreshBlocklistNow().status()).isEqualTo("INSUFFICIENT_DOMAINS_FALLBACK");
        assertThat(htmlFeedSvc.loadedDomainCount()).isGreaterThanOrEqualTo(10_000);

        // Oversized (>2 MiB) feed is rejected cleanly
        String oversizedFeed = "a".repeat(2 * 1024 * 1024 + 512);
        EmailDomainSecurityService oversizedSvc = new EmailDomainSecurityService(
                properties, configService, auditService,
                d -> EmailDomainSecurityService.MxStatus.VALID,
                (e, d) -> EmailDomainSecurityService.ReputationVerdict.INDETERMINATE,
                url -> oversizedFeed);
        assertThat(oversizedSvc.refreshBlocklistNow().status()).isEqualTo("OVERSIZED_RESPONSE_FALLBACK");

        // Network IO exception retains existing domains cleanly
        EmailDomainSecurityService failingUpdater = new EmailDomainSecurityService(
                properties, configService, auditService,
                d -> EmailDomainSecurityService.MxStatus.VALID,
                (e, d) -> EmailDomainSecurityService.ReputationVerdict.INDETERMINATE,
                url -> {
                    throw new IOException("Network timeout");
                });
        assertThat(failingUpdater.refreshBlocklistNow().status()).isEqualTo("FETCH_ERROR_FALLBACK");
        assertThat(failingUpdater.loadedDomainCount()).isGreaterThanOrEqualTo(10_000);
    }

    @Test
    @SuppressWarnings("unchecked")
    void rateLimitFilterSupportsDistributedRedisAndInMemoryFallback() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        when(redis.execute(org.mockito.ArgumentMatchers.any(RedisScript.class), eq(List.of("ratvic:rl:10.0.0.1:signup_otp")), eq("60000")))
                .thenReturn(1L, 10L, 11L);

        ObjectProvider<StringRedisTemplate> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(redis);

        TestableRateLimitFilter distributed = new TestableRateLimitFilter(provider);
        assertThat(distributed.isDistributedRedisActive()).isTrue();
        assertThat(distributed.allow("10.0.0.1:signup_otp", 10)).isTrue();
        assertThat(distributed.allow("10.0.0.1:signup_otp", 10)).isTrue();
        assertThat(distributed.allow("10.0.0.1:signup_otp", 10)).isFalse();

        // Fallback works cleanly without Redis
        RateLimitFilter memoryOnly = new RateLimitFilter();
        assertThat(memoryOnly.isDistributedRedisActive()).isFalse();
    }

    private static final class TestableRateLimitFilter extends RateLimitFilter {
        TestableRateLimitFilter(ObjectProvider<StringRedisTemplate> provider) {
            super(provider);
        }

        boolean allow(String key, int capacity) {
            return isRequestAllowed(key, capacity);
        }
    }
}
