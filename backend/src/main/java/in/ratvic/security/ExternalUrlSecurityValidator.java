// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.web.exception.ApiException;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;

/**
 * Shared SSRF-safe external URL validator rejecting non-HTTP(S) schemes, embedded credentials,
 * loopback addresses, RFC 1918 private networks, CGNAT (100.64.0.0/10), IPv6 ULA (fc00::/7),
 * and cloud metadata endpoints.
 */
public final class ExternalUrlSecurityValidator {

    private ExternalUrlSecurityValidator() {}

    public static URI validatePublicUrl(String rawUrl, boolean requireHttps, boolean resolveDns) {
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
        if (requireHttps && !"https".equals(scheme)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TLS_REQUIRED_EXTERNAL_URL",
                    "Endpoint URL must use https://.");
        }
        if (!"https".equals(scheme) && !"http".equals(scheme)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXTERNAL_URL",
                    "Endpoint URL must use https:// or http://.");
        }
        if (uri.getUserInfo() != null) {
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
                    "Internal, loopback, and metadata hostnames are not permitted.");
        }
        if (resolveDns) {
            try {
                InetAddress[] resolved = InetAddress.getAllByName(host);
                if (resolved.length == 0) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "UNRESOLVABLE_EXTERNAL_URL",
                            "Endpoint hostname could not be resolved.");
                }
                for (InetAddress addr : resolved) {
                    if (isForbiddenAddress(addr)) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "UNSAFE_EXTERNAL_URL",
                                "Endpoint resolved to a restricted internal or metadata network address.");
                    }
                }
            } catch (UnknownHostException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNRESOLVABLE_EXTERNAL_URL",
                        "Endpoint hostname could not be resolved cleanly.");
            }
        }
        return uri;
    }

    public static boolean isForbiddenHostname(String lowerHost) {
        String unwrapped = lowerHost.startsWith("[") && lowerHost.endsWith("]")
                ? lowerHost.substring(1, lowerHost.length() - 1)
                : lowerHost;
        if ("localhost".equals(unwrapped)
                || unwrapped.endsWith(".localhost")
                || unwrapped.endsWith(".local")
                || unwrapped.endsWith(".internal")
                || unwrapped.endsWith(".cluster.local")
                || "metadata.google.internal".equals(unwrapped)
                || "169.254.169.254".equals(unwrapped)
                || unwrapped.startsWith("127.")
                || unwrapped.startsWith("10.")
                || unwrapped.startsWith("192.168.")
                || unwrapped.startsWith("169.254.")
                || unwrapped.equals("0.0.0.0")
                || unwrapped.equals("::1")
                || unwrapped.equals("::")
                || unwrapped.startsWith("fe80:")
                || unwrapped.startsWith("fc")
                || unwrapped.startsWith("fd")
                || unwrapped.startsWith("::ffff:127.")
                || unwrapped.startsWith("::ffff:10.")
                || unwrapped.startsWith("::ffff:169.254.")
                || unwrapped.startsWith("::ffff:192.168.")) {
            return true;
        }
        // RFC 1918 172.16.0.0/12 literal host
        if (unwrapped.startsWith("172.")) {
            String[] parts = unwrapped.split("\\.");
            if (parts.length == 4) {
                try {
                    int second = Integer.parseInt(parts[1]);
                    if (second >= 16 && second <= 31) {
                        return true;
                    }
                } catch (NumberFormatException ignored) {
                    return false;
                }
            }
        }
        // CGNAT 100.64.0.0/10 literal host
        if (unwrapped.startsWith("100.")) {
            String[] parts = unwrapped.split("\\.");
            if (parts.length == 4) {
                try {
                    int second = Integer.parseInt(parts[1]);
                    if (second >= 64 && second <= 127) {
                        return true;
                    }
                } catch (NumberFormatException ignored) {
                    return false;
                }
            }
        }
        return false;
    }

    public static boolean isForbiddenAddress(InetAddress addr) {
        if (addr.isAnyLocalAddress()
                || addr.isLoopbackAddress()
                || addr.isLinkLocalAddress()
                || addr.isSiteLocalAddress()
                || addr.isMulticastAddress()) {
            return true;
        }
        byte[] bytes = addr.getAddress();
        if (bytes.length == 4) {
            int b0 = bytes[0] & 0xFF;
            int b1 = bytes[1] & 0xFF;
            // 100.64.0.0/10 (Carrier-grade NAT) or 192.0.0.0/24 or 198.18.0.0/15 or 0.0.0.0/8
            if (b0 == 0 || (b0 == 100 && b1 >= 64 && b1 <= 127) || (b0 == 198 && (b1 == 18 || b1 == 19))) {
                return true;
            }
        } else if (bytes.length == 16) {
            int firstByte = bytes[0] & 0xFF;
            // IPv6 Unique Local Addresses fc00::/7 (0xfc or 0xfd)
            if ((firstByte & 0xFE) == 0xFC) {
                return true;
            }
        }
        return false;
    }
}
