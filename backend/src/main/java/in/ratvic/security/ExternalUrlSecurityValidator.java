// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.web.exception.ApiException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.Proxy;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.URL;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SNIHostName;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;

/**
 * Shared SSRF-safe external URL validator & pinned-address HTTP(S) executor.
 *
 * <p>Protections:
 * <ul>
 *   <li>Rejects non-HTTP(S) schemes, embedded userinfo, and production plaintext HTTP.</li>
 *   <li>Rejects non-canonical numeric/octal/hex/shorthand IPv4 formats and parses IPv6 literals strictly.</li>
 *   <li>Rejects loopback, RFC 1918 private, CGNAT (100.64/10), link-local/cloud metadata (169.254/16, fe80::/10),
 *       192.0.0.0/24, 198.18.0.0/15, 224/4 multicast, 240/4 reserved/broadcast, IPv6 ULA (fc00::/7),
 *       IPv4-mapped IPv6 (::ffff:0:0/96), IPv4-compatible IPv6 (::/96), NAT64 (64:ff9b::/96, 64:ff9b:1::/48),
 *       Teredo (2001::/32), 6to4 (2002::/16), and discard-only (100::/64).</li>
 *   <li>Prevents DNS rebinding TOCTOU by validating DNS once and pinning the resolved IP directly into
 *       the socket connection while preserving TLS SNI and strict hostname verification.</li>
 *   <li>Disables HTTP redirect following and rejects 3xx redirect responses.</li>
 * </ul>
 */
public final class ExternalUrlSecurityValidator {

    static {
        System.setProperty("sun.net.http.allowRestrictedHeaders", "true");
    }

    private static final Pattern CANONICAL_IPV4 = Pattern.compile(
            "^(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(\\.(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}$");
    private static final Pattern NON_CANONICAL_NUMERIC_HOST = Pattern.compile(
            "^(?:[0-9]+|0[xX][0-9a-fA-F]+|(?:(?:0[0-9]+|0[xX][0-9a-fA-F]+|\\d+)\\.){1,3}(?:0[0-9]+|0[xX][0-9a-fA-F]+|\\d+))$");

    @FunctionalInterface
    public interface DnsResolver {
        InetAddress[] resolve(String host) throws UnknownHostException;
    }

    @FunctionalInterface
    interface ConnectionOpener {
        HttpURLConnection open(URL target) throws IOException;
    }

    public record ValidatedEndpoint(URI uri, List<InetAddress> validatedAddresses, InetAddress pinnedAddress) {}

    public record PinnedHttpResponse(int statusCode, String body) {}

    private ExternalUrlSecurityValidator() {}

    public static URI validatePublicUrl(String rawUrl, boolean requireHttps, boolean resolveDns) {
        return validateAndResolve(rawUrl, requireHttps, resolveDns, InetAddress::getAllByName).uri();
    }

    public static ValidatedEndpoint validateAndResolve(
            String rawUrl,
            boolean requireHttps,
            boolean resolveDns,
            DnsResolver dnsResolver) {
        if (!StringUtils.hasText(rawUrl)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXTERNAL_URL",
                    "A valid external endpoint URL is required.");
        }
        String trimmed = rawUrl.trim();
        if (trimmed.length() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXTERNAL_URL",
                    "Endpoint URL must be 500 characters or fewer.");
        }
        URI uri;
        try {
            uri = URI.create(trimmed);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXTERNAL_URL",
                    "Endpoint URL syntax is invalid.");
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!"https".equals(scheme) && !"http".equals(scheme)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXTERNAL_URL",
                    "Endpoint URL must use https:// or http://.");
        }
        if (requireHttps && !"https".equals(scheme)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TLS_REQUIRED_EXTERNAL_URL",
                    "Endpoint URL must use https:// in production.");
        }
        if (uri.getUserInfo() != null || (uri.getRawAuthority() != null && uri.getRawAuthority().contains("@"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSAFE_EXTERNAL_URL",
                    "Embedded credentials in URLs are forbidden.");
        }
        String host = uri.getHost();
        if (!StringUtils.hasText(host)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXTERNAL_URL",
                    "Endpoint URL must include a valid hostname.");
        }
        String lowerHost = host.toLowerCase(Locale.ROOT);
        if (isForbiddenHostname(lowerHost)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSAFE_EXTERNAL_URL",
                    "Internal, loopback, non-canonical numeric, reserved, and metadata endpoints are not permitted.");
        }

        if (!resolveDns) {
            return new ValidatedEndpoint(uri, List.of(), null);
        }

        DnsResolver effectiveResolver = dnsResolver != null ? dnsResolver : InetAddress::getAllByName;
        InetAddress[] resolved;
        try {
            resolved = effectiveResolver.resolve(host);
        } catch (UnknownHostException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNRESOLVABLE_EXTERNAL_URL",
                    "Endpoint hostname could not be resolved cleanly.");
        }
        if (resolved == null || resolved.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNRESOLVABLE_EXTERNAL_URL",
                    "Endpoint hostname could not be resolved.");
        }
        List<InetAddress> validList = new ArrayList<>(resolved.length);
        for (InetAddress addr : resolved) {
            if (addr == null || isForbiddenAddress(addr)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNSAFE_EXTERNAL_URL",
                        "Endpoint resolved to a restricted internal, reserved, or metadata network address.");
            }
            validList.add(addr);
        }
        return new ValidatedEndpoint(uri, List.copyOf(validList), validList.get(0));
    }

    /**
     * Executes an HTTP(S) call pinned strictly to the single pre-validated {@link InetAddress},
     * preventing DNS rebinding TOCTOU while keeping full TLS CA verification, SNI, and hostname verification.
     */
    public static PinnedHttpResponse executePinnedRequest(
            String rawUrl,
            boolean requireHttps,
            String method,
            Map<String, String> headers,
            byte[] body,
            int connectTimeoutMs,
            int readTimeoutMs,
            DnsResolver dnsResolver) throws IOException {
        ValidatedEndpoint endpoint = validateAndResolve(rawUrl, requireHttps, true, dnsResolver);
        return executeValidated(endpoint, method, headers, body, connectTimeoutMs, readTimeoutMs,
                target -> (HttpURLConnection) target.openConnection(Proxy.NO_PROXY));
    }

    /**
     * Testable package-accessible transport entrypoint accepting custom connection opener.
     */
    static PinnedHttpResponse executeValidated(
            ValidatedEndpoint endpoint,
            String method,
            Map<String, String> headers,
            byte[] body,
            int connectTimeoutMs,
            int readTimeoutMs,
            ConnectionOpener connectionOpener) throws IOException {
        InetAddress pinned = endpoint.pinnedAddress();
        if (pinned == null || isForbiddenAddress(pinned)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSAFE_EXTERNAL_URL",
                    "Pinned destination address is restricted by SSRF policy.");
        }
        URI original = endpoint.uri();
        String scheme = original.getScheme().toLowerCase(Locale.ROOT);
        String rawOriginalHost = original.getHost();
        String originalHost = rawOriginalHost;
        while (originalHost.endsWith(".")) {
            originalHost = originalHost.substring(0, originalHost.length() - 1);
        }
        if (originalHost.startsWith("[") && originalHost.endsWith("]")) {
            originalHost = originalHost.substring(1, originalHost.length() - 1);
        }
        final String verifyHost = originalHost;
        int port = original.getPort() > 0 ? original.getPort() : ("https".equals(scheme) ? 443 : 80);

        String ipLiteral = pinned.getAddress().length == 16
                ? "[" + pinned.getHostAddress() + "]"
                : pinned.getHostAddress();
        String rawPath = (original.getRawPath() == null || original.getRawPath().isEmpty()) ? "/" : original.getRawPath();
        String rawQuery = original.getRawQuery() != null ? "?" + original.getRawQuery() : "";
        URL pinnedUrl = URI.create(scheme + "://" + ipLiteral + ":" + port + rawPath + rawQuery).toURL();

        HttpURLConnection conn = connectionOpener.open(pinnedUrl);
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(Math.max(500, connectTimeoutMs));
        conn.setReadTimeout(Math.max(500, readTimeoutMs));
        conn.setRequestMethod(method);

        int defaultPort = "https".equals(scheme) ? 443 : 80;
        String hostHeaderHost = originalHost.contains(":") ? "[" + originalHost + "]" : originalHost;
        String hostHeader = (original.getPort() > 0 && original.getPort() != defaultPort)
                ? hostHeaderHost + ":" + original.getPort()
                : hostHeaderHost;
        conn.setRequestProperty("Host", hostHeader);

        if (headers != null) {
            headers.forEach(conn::setRequestProperty);
        }

        if (conn instanceof HttpsURLConnection https) {
            SSLSocketFactory defaultFactory = (SSLSocketFactory) SSLSocketFactory.getDefault();
            https.setSSLSocketFactory(new PinnedHostSniSocketFactory(defaultFactory, originalHost));
            // Verify certificate chain via JVM default X509TrustManager AND hostname strictly against originalHost.
            https.setHostnameVerifier((_ipHost, session) ->
                    HttpsURLConnection.getDefaultHostnameVerifier().verify(verifyHost, session));
        }

        if (body != null && body.length > 0) {
            conn.setDoOutput(true);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(body);
            }
        }

        int status;
        try {
            status = conn.getResponseCode();
        } catch (SocketTimeoutException timeoutEx) {
            throw timeoutEx;
        }
        if (status >= 300 && status < 400) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSAFE_EXTERNAL_URL",
                    "HTTP redirects on external endpoints are blocked by SSRF policy (HTTP " + status + ").");
        }
        InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
        String responseBody = "";
        if (stream != null) {
            try (InputStream in = stream) {
                byte[] bytes = in.readNBytes(512 * 1024);
                responseBody = new String(bytes, StandardCharsets.UTF_8);
            }
        }
        return new PinnedHttpResponse(status, responseBody);
    }

    public static boolean isForbiddenHostname(String lowerHost) {
        if (!StringUtils.hasText(lowerHost)) {
            return true;
        }
        String unwrapped = lowerHost.startsWith("[") && lowerHost.endsWith("]")
                ? lowerHost.substring(1, lowerHost.length() - 1)
                : lowerHost;
        while (unwrapped.endsWith(".")) {
            unwrapped = unwrapped.substring(0, unwrapped.length() - 1);
        }
        if (!StringUtils.hasText(unwrapped)) {
            return true;
        }
        // Strip IPv6 zone ID if present (e.g. fe80::1%en0)
        int zoneIdx = unwrapped.indexOf('%');
        if (zoneIdx >= 0) {
            return true;
        }
        if ("localhost".equals(unwrapped)
                || unwrapped.endsWith(".localhost")
                || unwrapped.endsWith(".local")
                || unwrapped.endsWith(".internal")
                || unwrapped.endsWith(".cluster.local")
                || "metadata.google.internal".equals(unwrapped)
                || "metadata.goog".equals(unwrapped)) {
            return true;
        }

        // Strict canonical IPv4 check vs non-canonical numeric/hex/octal/shorthand IPv4 bypasses
        if (CANONICAL_IPV4.matcher(unwrapped).matches()) {
            byte[] v4 = parseCanonicalIpv4(unwrapped);
            return v4 == null || isForbiddenAddressBytes(v4);
        }
        if (NON_CANONICAL_NUMERIC_HOST.matcher(unwrapped).matches()) {
            return true;
        }

        // Bracketed or unbracketed IPv6 literal check
        if (lowerHost.startsWith("[") || unwrapped.contains(":")) {
            byte[] v6 = parseIpv6Literal(unwrapped);
            if (v6 == null) {
                return true;
            }
            return isForbiddenAddressBytes(v6);
        }

        return false;
    }

    public static boolean isForbiddenAddress(InetAddress addr) {
        if (addr == null) {
            return true;
        }
        if (addr.isAnyLocalAddress()
                || addr.isLoopbackAddress()
                || addr.isLinkLocalAddress()
                || addr.isSiteLocalAddress()
                || addr.isMulticastAddress()) {
            return true;
        }
        return isForbiddenAddressBytes(addr.getAddress());
    }

    public static boolean isForbiddenAddressBytes(byte[] bytes) {
        if (bytes == null) {
            return true;
        }
        if (bytes.length == 4) {
            int b0 = bytes[0] & 0xFF;
            int b1 = bytes[1] & 0xFF;
            int b2 = bytes[2] & 0xFF;
            if (b0 == 0                                          // 0.0.0.0/8 unspecified
                    || b0 == 10                                  // 10.0.0.0/8 RFC 1918
                    || (b0 == 100 && b1 >= 64 && b1 <= 127)      // 100.64.0.0/10 CGNAT
                    || b0 == 127                                 // 127.0.0.0/8 loopback
                    || (b0 == 169 && b1 == 254)                  // 169.254.0.0/16 link-local & cloud metadata
                    || (b0 == 172 && b1 >= 16 && b1 <= 31)       // 172.16.0.0/12 RFC 1918
                    || (b0 == 192 && b1 == 0 && b2 == 0)         // 192.0.0.0/24 IETF protocol assignments
                    || (b0 == 192 && b1 == 88 && b2 == 99)       // 192.88.99.0/24 deprecated 6to4 anycast
                    || (b0 == 192 && b1 == 168)                  // 192.168.0.0/16 RFC 1918
                    || (b0 == 198 && (b1 == 18 || b1 == 19))     // 198.18.0.0/15 benchmarking
                    || b0 >= 224) {                              // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast
                return true;
            }
            return false;
        }

        if (bytes.length == 16) {
            int b0 = bytes[0] & 0xFF;
            int b1 = bytes[1] & 0xFF;
            int b2 = bytes[2] & 0xFF;
            int b3 = bytes[3] & 0xFF;

            // Unspecified ::/128 or Loopback ::1/128
            boolean first15Zero = true;
            for (int i = 0; i < 15; i++) {
                if (bytes[i] != 0) {
                    first15Zero = false;
                    break;
                }
            }
            if (first15Zero && ((bytes[15] & 0xFF) == 0 || (bytes[15] & 0xFF) == 1)) {
                return true;
            }

            // IPv4-compatible IPv6 (::/96) - deprecated & can tunnel loopback/private IPv4
            boolean first12Zero = true;
            for (int i = 0; i < 12; i++) {
                if (bytes[i] != 0) {
                    first12Zero = false;
                    break;
                }
            }
            if (first12Zero) {
                return true;
            }

            // IPv4-mapped IPv6 (::ffff:0:0/96) -> inspect embedded IPv4
            boolean first10Zero = true;
            for (int i = 0; i < 10; i++) {
                if (bytes[i] != 0) {
                    first10Zero = false;
                    break;
                }
            }
            if (first10Zero && (bytes[10] & 0xFF) == 0xFF && (bytes[11] & 0xFF) == 0xFF) {
                byte[] embeddedV4 = new byte[] { bytes[12], bytes[13], bytes[14], bytes[15] };
                return isForbiddenAddressBytes(embeddedV4);
            }

            // NAT64 well-known (64:ff9b::/96) and local-use (64:ff9b:1::/48)
            if (b0 == 0x00 && b1 == 0x64 && b2 == 0xFF && b3 == 0x9B) {
                return true;
            }
            // Discard-Only (100::/64)
            if (b0 == 0x01 && b1 == 0x00 && b2 == 0x00 && b3 == 0x00
                    && bytes[4] == 0 && bytes[5] == 0 && bytes[6] == 0 && bytes[7] == 0) {
                return true;
            }
            // Teredo tunneling (2001::/32)
            if (b0 == 0x20 && b1 == 0x01 && b2 == 0x00 && b3 == 0x00) {
                return true;
            }
            // 6to4 tunneling (2002::/16)
            if (b0 == 0x20 && b1 == 0x02) {
                return true;
            }
            // Unique Local Addresses (fc00::/7)
            if ((b0 & 0xFE) == 0xFC) {
                return true;
            }
            // Link-Local (fe80::/10) & Deprecated Site-Local (fec0::/10)
            if (b0 == 0xFE && ((b1 & 0xC0) == 0x80 || (b1 & 0xC0) == 0xC0)) {
                return true;
            }
            // Multicast (ff00::/8)
            if (b0 == 0xFF) {
                return true;
            }
            return false;
        }
        return true;
    }

    private static byte[] parseCanonicalIpv4(String s) {
        String[] parts = s.split("\\.");
        if (parts.length != 4) {
            return null;
        }
        byte[] out = new byte[4];
        for (int i = 0; i < 4; i++) {
            out[i] = (byte) Integer.parseInt(parts[i]);
        }
        return out;
    }

    /**
     * Pure syntactic RFC 4291 IPv6 parser (never triggers DNS).
     */
    static byte[] parseIpv6Literal(String raw) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        String s = raw;
        byte[] embeddedV4 = null;
        int lastColon = s.lastIndexOf(':');
        if (lastColon >= 0 && s.indexOf('.') > lastColon) {
            String v4Part = s.substring(lastColon + 1);
            if (!CANONICAL_IPV4.matcher(v4Part).matches()) {
                return null;
            }
            embeddedV4 = parseCanonicalIpv4(v4Part);
            s = s.substring(0, lastColon + 1) + "0:0";
        }

        int doubleColon = s.indexOf("::");
        if (doubleColon != -1 && s.indexOf("::", doubleColon + 2) != -1) {
            return null;
        }

        String[] leftParts;
        String[] rightParts;
        if (doubleColon != -1) {
            String left = s.substring(0, doubleColon);
            String right = s.substring(doubleColon + 2);
            leftParts = left.isEmpty() ? new String[0] : left.split(":", -1);
            rightParts = right.isEmpty() ? new String[0] : right.split(":", -1);
            int total = leftParts.length + rightParts.length;
            if (total > 7) {
                return null;
            }
        } else {
            leftParts = s.split(":", -1);
            rightParts = new String[0];
            if (leftParts.length != 8) {
                return null;
            }
        }

        int[] hextets = new int[8];
        int idx = 0;
        for (String lp : leftParts) {
            int val = parseHextet(lp);
            if (val < 0) return null;
            hextets[idx++] = val;
        }
        int zeroFill = 8 - leftParts.length - rightParts.length;
        idx += zeroFill;
        for (String rp : rightParts) {
            int val = parseHextet(rp);
            if (val < 0) return null;
            hextets[idx++] = val;
        }

        byte[] out = new byte[16];
        for (int i = 0; i < 8; i++) {
            out[2 * i] = (byte) ((hextets[i] >> 8) & 0xFF);
            out[2 * i + 1] = (byte) (hextets[i] & 0xFF);
        }
        if (embeddedV4 != null) {
            System.arraycopy(embeddedV4, 0, out, 12, 4);
        }
        return out;
    }

    private static int parseHextet(String part) {
        if (part.isEmpty() || part.length() > 4) {
            return -1;
        }
        try {
            return Integer.parseInt(part, 16);
        } catch (NumberFormatException ex) {
            return -1;
        }
    }

    private static final class PinnedHostSniSocketFactory extends SSLSocketFactory {
        private final SSLSocketFactory delegate;
        private final String sniHost;

        private PinnedHostSniSocketFactory(SSLSocketFactory delegate, String sniHost) {
            this.delegate = delegate;
            this.sniHost = sniHost;
        }

        private java.net.Socket configureSni(java.net.Socket socket) {
            if (socket instanceof SSLSocket ssl && sniHost != null && !sniHost.isEmpty()
                    && !sniHost.contains(":") && !sniHost.matches("^\\d{1,3}(?:\\.\\d{1,3}){3}$")) {
                SSLParameters params = ssl.getSSLParameters();
                params.setServerNames(List.of(new SNIHostName(sniHost)));
                ssl.setSSLParameters(params);
            }
            return socket;
        }

        @Override
        public String[] getDefaultCipherSuites() { return delegate.getDefaultCipherSuites(); }

        @Override
        public String[] getSupportedCipherSuites() { return delegate.getSupportedCipherSuites(); }

        @Override
        public java.net.Socket createSocket() throws IOException {
            return configureSni(delegate.createSocket());
        }

        @Override
        public java.net.Socket createSocket(java.net.Socket s, String host, int port, boolean autoClose) throws IOException {
            return configureSni(delegate.createSocket(s, sniHost, port, autoClose));
        }

        @Override
        public java.net.Socket createSocket(String host, int port) throws IOException {
            return configureSni(delegate.createSocket(host, port));
        }

        @Override
        public java.net.Socket createSocket(String host, int port, InetAddress localHost, int localPort) throws IOException {
            return configureSni(delegate.createSocket(host, port, localHost, localPort));
        }

        @Override
        public java.net.Socket createSocket(InetAddress host, int port) throws IOException {
            return configureSni(delegate.createSocket(host, port));
        }

        @Override
        public java.net.Socket createSocket(InetAddress address, int port, InetAddress localAddress, int localPort) throws IOException {
            return configureSni(delegate.createSocket(address, port, localAddress, localPort));
        }
    }
}
