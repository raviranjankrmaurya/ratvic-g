// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * Issues and verifies an HMAC-SHA256 HttpOnly cookie binding an OAuth2 linking flow
 * to the currently authenticated user ID so cross-provider linking cannot be forged.
 */
@Component
public class HttpCookieOAuth2LinkIntentHelper {

    public static final String LINK_INTENT_COOKIE = "ratvic_oauth2_link";
    private static final String HMAC_ALG = "HmacSHA256";
    private static final int TTL_SECONDS = 300;

    private final byte[] macKeyBytes;
    private final RatvicProperties properties;

    public HttpCookieOAuth2LinkIntentHelper(RatvicProperties properties) {
        this.properties = properties;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String source = "ratvic-oauth2-link:" + (properties.getJwt().getSecret() == null ? "" : properties.getJwt().getSecret());
            this.macKeyBytes = md.digest(source.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    public record LinkIntent(UUID userId, String provider) {}

    public void setLinkIntentCookie(HttpServletRequest req, HttpServletResponse res, UUID userId, String provider) {
        long expiresAt = Instant.now().plusSeconds(TTL_SECONDS).getEpochSecond();
        String payloadRaw = userId + "|" + provider.toLowerCase(Locale.ROOT) + "|" + expiresAt;
        String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payloadRaw.getBytes(StandardCharsets.UTF_8));
        String value = payloadB64 + "." + sign(payloadB64);
        writeCookie(req, res, value, TTL_SECONDS);
    }

    public Optional<LinkIntent> readAndConsumeLinkIntent(
            HttpServletRequest req, HttpServletResponse res, String activeProvider) {
        if (req == null || req.getCookies() == null) {
            return Optional.empty();
        }
        String raw = null;
        for (Cookie c : req.getCookies()) {
            if (LINK_INTENT_COOKIE.equals(c.getName())) {
                raw = c.getValue();
                break;
            }
        }
        if (raw == null || raw.isBlank()) {
            return Optional.empty();
        }
        clearCookie(req, res);

        String[] parts = raw.split("\\.");
        if (parts.length != 2) {
            return Optional.empty();
        }
        String expectedSig = sign(parts[0]);
        if (!MessageDigest.isEqual(
                parts[1].getBytes(StandardCharsets.UTF_8),
                expectedSig.getBytes(StandardCharsets.UTF_8))) {
            return Optional.empty();
        }
        try {
            String decoded = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
            String[] fields = decoded.split("\\|");
            if (fields.length != 3) {
                return Optional.empty();
            }
            UUID userId = UUID.fromString(fields[0]);
            String intentProvider = fields[1];
            long expiresAt = Long.parseLong(fields[2]);
            if (Instant.now().getEpochSecond() > expiresAt) {
                return Optional.empty();
            }
            if (activeProvider == null || !intentProvider.equalsIgnoreCase(activeProvider)) {
                return Optional.empty();
            }
            return Optional.of(new LinkIntent(userId, intentProvider));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    public void clearCookie(HttpServletRequest req, HttpServletResponse res) {
        writeCookie(req, res, "", 0);
    }

    private void writeCookie(HttpServletRequest req, HttpServletResponse res, String value, long maxAge) {
        boolean secure = properties.getCookies().isSecure()
                || "https".equalsIgnoreCase(req.getHeader("X-Forwarded-Proto"))
                || req.isSecure();
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(LINK_INTENT_COOKIE, value)
                .httpOnly(true)
                .secure(secure)
                .path("/")
                .maxAge(maxAge)
                .sameSite("Lax");
        String domain = properties.getCookies().getDomain();
        if (domain != null && !domain.isBlank() && isRatvicRequestHost(req)) {
            builder.domain(domain);
        }
        res.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    private boolean isRatvicRequestHost(HttpServletRequest req) {
        String host = req.getServerName();
        String origin = req.getHeader("Origin");
        if (origin != null && origin.contains("ratvic.in")) {
            return true;
        }
        return host != null && (host.equalsIgnoreCase("ratvic.in") || host.endsWith(".ratvic.in"));
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALG);
            mac.init(new SecretKeySpec(macKeyBytes, HMAC_ALG));
            byte[] digest = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC sign error", ex);
        }
    }
}
