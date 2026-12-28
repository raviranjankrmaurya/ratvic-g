// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.ratvic.security.ExternalUrlSecurityValidator.DnsResolver;
import in.ratvic.security.ExternalUrlSecurityValidator.PinnedHttpResponse;
import in.ratvic.security.ExternalUrlSecurityValidator.ValidatedEndpoint;
import in.ratvic.web.exception.ApiException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class ExternalUrlSecurityValidatorTest {

    @Test
    void rejectsAllForbiddenHostsNonCanonicalLiteralsAndPrivateOrReservedRanges() {
        List<String> blockedUrls = List.of(
                "http://127.0.0.1/hook",
                "http://2130706433/hook",
                "http://0x7f000001/hook",
                "http://0177.0.0.1/hook",
                "http://127.1/hook",
                "http://169.254.169.254/latest/meta-data",
                "http://localhost./hook",
                "http://metadata.google.internal/computeMetadata/v1/",
                "http://metadata.google.internal./computeMetadata/v1/",
                "http://10.0.0.1/erp",
                "http://172.16.5.4/erp",
                "http://192.168.1.10/erp",
                "http://192.88.99.1/6to4",
                "http://100.64.0.1/erp",
                "http://192.0.0.1/erp",
                "http://240.0.0.1/erp",
                "http://255.255.255.255/erp",
                "http://[::1]/erp",
                "http://[0:0:0:0:0:0:0:1]/erp",
                "http://[::ffff:127.0.0.1]/erp",
                "http://[::ffff:7f00:1]/erp",
                "http://[::ffff:169.254.169.254]/erp",
                "http://[::ffff:172.16.0.1]/erp",
                "http://[fe80::1]/erp",
                "http://[fec0::1]/site-local",
                "http://[fd00:ec2::254]/latest",
                "http://[2001::1]/teredo",
                "http://[2002:7f00:1::]/6to4",
                "http://[64:ff9b::127.0.0.1]/nat64",
                "http://[::127.0.0.1]/v4compat",
                "http://[100::1]/discard",
                "file:///etc/passwd",
                "ftp://example.com/file",
                "https://user:pass@example.com/v1"
        );

        for (String url : blockedUrls) {
            assertThatThrownBy(() -> ExternalUrlSecurityValidator.validatePublicUrl(url, false, false))
                    .as("Expected SSRF rejection for %s", url)
                    .isInstanceOf(ApiException.class);
        }
    }

    @Test
    void enforcesHttpsInProductionAndAllowsHttpsPublicDestinations() {
        assertThatThrownBy(() -> ExternalUrlSecurityValidator.validatePublicUrl(
                "http://erp.example.com/api", true, false))
                .isInstanceOf(ApiException.class)
                .hasFieldOrPropertyWithValue("code", "TLS_REQUIRED_EXTERNAL_URL");

        assertThat(ExternalUrlSecurityValidator.validatePublicUrl(
                "https://erp.example.com/api", true, false).toString())
                .isEqualTo("https://erp.example.com/api");
    }

    @Test
    void dnsRebindingSimulationResolvesOnceAndNeverTouchesReboundPrivateIp() throws Exception {
        InetAddress publicIp = InetAddress.getByAddress("rebind.example.com", new byte[] { 93, (byte) 184, (byte) 216, 34 });
        InetAddress loopbackIp = InetAddress.getByAddress("rebind.example.com", new byte[] { 127, 0, 0, 1 });

        AtomicInteger lookupCount = new AtomicInteger(0);
        DnsResolver rebindingResolver = host -> lookupCount.incrementAndGet() == 1
                ? new InetAddress[] { publicIp }
                : new InetAddress[] { loopbackIp };

        ValidatedEndpoint ep = ExternalUrlSecurityValidator.validateAndResolve(
                "https://rebind.example.com/v1/chat/completions", true, true, rebindingResolver);
        assertThat(lookupCount.get()).isEqualTo(1);
        assertThat(ep.pinnedAddress()).isEqualTo(publicIp);

        // Verify pinned transport uses the pre-validated IP literal directly (never re-resolves DNS) and sends Host header.
        AtomicReference<URL> connectedUrl = new AtomicReference<>();
        AtomicReference<String> seenHostHeader = new AtomicReference<>();
        AtomicReference<Boolean> followRedirectsFlag = new AtomicReference<>();

        PinnedHttpResponse response = ExternalUrlSecurityValidator.executeValidated(
                ep,
                "POST",
                Map.of("Content-Type", "application/json"),
                "{\"ok\":true}".getBytes(StandardCharsets.UTF_8),
                2000,
                2000,
                url -> {
                    connectedUrl.set(url);
                    return new StubHttpUrlConnection(url, 200, "{\"choices\":[]}", followRedirectsFlag, seenHostHeader);
                });

        assertThat(lookupCount.get()).isEqualTo(1);
        assertThat(connectedUrl.get().getHost()).isEqualTo("93.184.216.34");
        assertThat(seenHostHeader.get()).isEqualTo("rebind.example.com");
        assertThat(followRedirectsFlag.get()).isFalse();
        assertThat(response.statusCode()).isEqualTo(200);

        // If DNS resolves to private IP (including mixed records), fail closed before connection.
        DnsResolver mixedResolver = host -> new InetAddress[] { publicIp, loopbackIp };
        assertThatThrownBy(() -> ExternalUrlSecurityValidator.validateAndResolve(
                "https://dual.example.com/v1", true, true, mixedResolver))
                .isInstanceOf(ApiException.class)
                .hasFieldOrPropertyWithValue("code", "UNSAFE_EXTERNAL_URL");
    }

    @Test
    void redirectToPrivateDestinationIsRejectedBeforeFollowing() throws Exception {
        InetAddress publicIp = InetAddress.getByAddress("redir.example.com", new byte[] { 93, (byte) 184, (byte) 216, 34 });
        ValidatedEndpoint ep = ExternalUrlSecurityValidator.validateAndResolve(
                "https://redir.example.com/hook", true, true, h -> new InetAddress[] { publicIp });

        AtomicReference<Boolean> followRedirectsFlag = new AtomicReference<>();
        AtomicReference<String> seenHost = new AtomicReference<>();

        assertThatThrownBy(() -> ExternalUrlSecurityValidator.executeValidated(
                ep,
                "HEAD",
                Map.of(),
                null,
                2000,
                2000,
                url -> new StubHttpUrlConnection(url, 302, "", followRedirectsFlag, seenHost)))
                .isInstanceOf(ApiException.class)
                .hasFieldOrPropertyWithValue("code", "UNSAFE_EXTERNAL_URL");
        assertThat(followRedirectsFlag.get()).isFalse();
    }

    private static final class StubHttpUrlConnection extends HttpURLConnection {
        private final int status;
        private final String body;
        private final AtomicReference<Boolean> followRedirectsRef;
        private final AtomicReference<String> hostHeaderRef;

        StubHttpUrlConnection(
                URL u,
                int status,
                String body,
                AtomicReference<Boolean> followRedirectsRef,
                AtomicReference<String> hostHeaderRef) {
            super(u);
            this.status = status;
            this.body = body;
            this.followRedirectsRef = followRedirectsRef;
            this.hostHeaderRef = hostHeaderRef;
        }

        @Override
        public void setInstanceFollowRedirects(boolean followRedirects) {
            super.setInstanceFollowRedirects(followRedirects);
            followRedirectsRef.set(followRedirects);
        }

        @Override
        public void setRequestProperty(String key, String value) {
            super.setRequestProperty(key, value);
            if ("Host".equalsIgnoreCase(key)) {
                hostHeaderRef.set(value);
            }
        }

        @Override
        public java.io.OutputStream getOutputStream() {
            return new java.io.ByteArrayOutputStream();
        }

        @Override
        public int getResponseCode() throws IOException {
            return status;
        }

        @Override
        public java.io.InputStream getInputStream() {
            return new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8));
        }

        @Override
        public void disconnect() {}

        @Override
        public boolean usingProxy() { return false; }

        @Override
        public void connect() {}
    }
}
