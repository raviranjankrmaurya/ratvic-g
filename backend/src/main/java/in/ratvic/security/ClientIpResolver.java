// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import jakarta.servlet.http.HttpServletRequest;
import java.util.regex.Pattern;
import org.springframework.util.StringUtils;

/**
 * Resolves and validates the originating client IP behind trusted reverse proxies (Cloudflare -> Render),
 * rejecting malformed/multi-value spoofing strings before rate-limit key construction.
 */
public final class ClientIpResolver {

    private static final Pattern SAFE_IP_PATTERN = Pattern.compile("^[0-9a-fA-F.:]{3,45}$");

    private ClientIpResolver() {}

    public static String resolve(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String cfConnectingIp = normalizeCandidate(request.getHeader("CF-Connecting-IP"));
        if (cfConnectingIp != null) {
            return cfConnectingIp;
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(forwarded)) {
            String first = normalizeCandidate(forwarded.split(",")[0]);
            if (first != null) {
                return first;
            }
        }
        String realIp = normalizeCandidate(request.getHeader("X-Real-IP"));
        if (realIp != null) {
            return realIp;
        }
        String remote = normalizeCandidate(request.getRemoteAddr());
        return remote != null ? remote : "unknown";
    }

    private static String normalizeCandidate(String raw) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        String trimmed = raw.trim();
        return SAFE_IP_PATTERN.matcher(trimmed).matches() ? trimmed : null;
    }
}
