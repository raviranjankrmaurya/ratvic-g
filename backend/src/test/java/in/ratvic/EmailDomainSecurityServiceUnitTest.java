package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AdminSystemHealthService;
import in.ratvic.service.AuditService;
import in.ratvic.service.EmailDomainSecurityService;
import in.ratvic.web.exception.ApiException;
import java.io.IOException;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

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
    void permitsLegitimateProvidersAndRelaysWhileBlockingDisposableAndSubdomains() {
        EmailDomainSecurityService svc = new EmailDomainSecurityService(
                properties,
                configService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.VALID,
                (email, domain) -> EmailDomainSecurityService.ReputationVerdict.INDETERMINATE,
                url -> "");

        assertThat(svc.loadedDomainCount()).isGreaterThanOrEqualTo(5000);

        for (String ok : new String[] {
            "User@Gmail.com",
            "Finance@Outlook.COM",
            "ops@zoho.com",
            "lead@proton.me",
            "member@icloud.com",
            "alias@privaterelay.appleid.com",
            "relay@mozmail.com",
            "Ops@Acme-Manufacturing.IN."
        }) {
            assertThat(svc.normalizeAndValidateForSignup(ok, "127.0.0.1")).contains("@");
        }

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

        for (String invalid : new String[] {"", "invalid", "a@b", "user@bad..domain.com", "a..b@gmail.com"}) {
            assertThatThrownBy(() -> svc.normalizeAndValidateForSignup(invalid, "127.0.0.1"))
                    .isInstanceOf(ApiException.class);
        }
    }

    @Test
    void externalReputationTimeoutFollowsFallbackPolicyAndBlocklistUpdaterProtectsLegitDomains() {
        properties.getAuth().setReputationApiEnabled(true);
        String mockRemoteFeed = IntStream.range(0, 120)
                .mapToObj(i -> "dynamic-throwaway-" + i + ".example")
                .collect(Collectors.joining("\n"))
                + "\ngmail.com\nprivaterelay.appleid.com\n";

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

        // External timeout still permits legitimate domain under fallback policy
        assertThat(svc.normalizeAndValidateForSignup("controller@trusted-corp.com", "127.0.0.1"))
                .isEqualTo("controller@trusted-corp.com");

        // Reputation verdict DISPOSABLE rejects non-protected domain
        assertThatThrownBy(() -> svc.normalizeAndValidateForSignup("test@api-flagged-burner.org", "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessage(EmailDomainSecurityService.DISPOSABLE_EMAIL_MESSAGE);

        // Scheduled refresh adds valid dynamic domains but refuses to block protected providers
        EmailDomainSecurityService.RefreshOutcome outcome = svc.refreshBlocklistNow();
        assertThat(outcome.updated()).isTrue();
        assertThatThrownBy(() -> svc.normalizeAndValidateForSignup("a@dynamic-throwaway-5.example", "127.0.0.1"))
                .isInstanceOf(ApiException.class);
        assertThat(svc.normalizeAndValidateForSignup("safe@gmail.com", "127.0.0.1"))
                .isEqualTo("safe@gmail.com");
        assertThat(svc.normalizeAndValidateForSignup("safe@privaterelay.appleid.com", "127.0.0.1"))
                .isEqualTo("safe@privaterelay.appleid.com");

        // Fetch IOException retains existing domains cleanly
        EmailDomainSecurityService failingUpdater = new EmailDomainSecurityService(
                properties,
                configService,
                auditService,
                domain -> EmailDomainSecurityService.MxStatus.VALID,
                (email, domain) -> EmailDomainSecurityService.ReputationVerdict.INDETERMINATE,
                url -> {
                    throw new IOException("Network timeout");
                });
        assertThat(failingUpdater.refreshBlocklistNow().updated()).isFalse();
        assertThat(failingUpdater.loadedDomainCount()).isGreaterThanOrEqualTo(5000);
    }
}
