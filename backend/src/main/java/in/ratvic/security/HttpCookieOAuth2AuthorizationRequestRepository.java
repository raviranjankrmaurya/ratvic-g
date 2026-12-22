// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.config.RatvicProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.client.web.AuthorizationRequestRepository;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Stateless, HMAC-SHA256 authenticated cookie repository for OAuth2 authorization requests.
 * Eliminates reliance on single-JVM in-memory JSESSIONID state across proxy hops and backend restarts
 * while avoiding unsafe Java serialization and preserving strict OAuth state/nonce/PKCE checks.
 */
@Component
public class HttpCookieOAuth2AuthorizationRequestRepository
        implements AuthorizationRequestRepository<OAuth2AuthorizationRequest> {

    public static final String OAUTH2_AUTH_REQUEST_COOKIE = "ratvic_oauth2_auth_req";
    private static final int COOKIE_EXPIRE_SECONDS = 300;
    private static final String HMAC_ALG = "HmacSHA256";

    private final ObjectMapper objectMapper;
    private final RatvicProperties properties;
    private final byte[] macKeyBytes;

    public HttpCookieOAuth2AuthorizationRequestRepository(
            ObjectMapper objectMapper,
            RatvicProperties properties) {
        this.objectMapper = objectMapper;
        this.properties = properties;
        this.macKeyBytes = deriveKeyBytes(properties.getJwt().getSecret());
    }

    @Override
    public OAuth2AuthorizationRequest loadAuthorizationRequest(HttpServletRequest request) {
        String rawCookie = extractCookie(request, OAUTH2_AUTH_REQUEST_COOKIE);
        if (!StringUtils.hasText(rawCookie)) {
            return null;
        }
        return deserialize(rawCookie);
    }

    @Override
    public void saveAuthorizationRequest(
            OAuth2AuthorizationRequest authorizationRequest,
            HttpServletRequest request,
            HttpServletResponse response) {
        if (authorizationRequest == null) {
            clearCookie(response);
            return;
        }
        String signed = serialize(authorizationRequest);
        ResponseCookie cookie = ResponseCookie.from(OAUTH2_AUTH_REQUEST_COOKIE, signed)
                .httpOnly(true)
                .secure(properties.getCookies().isSecure())
                .path("/")
                .maxAge(Duration.ofSeconds(COOKIE_EXPIRE_SECONDS))
                .sameSite("Lax")
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    @Override
    public OAuth2AuthorizationRequest removeAuthorizationRequest(
            HttpServletRequest request,
            HttpServletResponse response) {
        OAuth2AuthorizationRequest existing = loadAuthorizationRequest(request);
        clearCookie(response);
        return existing;
    }

    public void clearCookie(HttpServletResponse response) {
        ResponseCookie cookie = ResponseCookie.from(OAUTH2_AUTH_REQUEST_COOKIE, "")
                .httpOnly(true)
                .secure(properties.getCookies().isSecure())
                .path("/")
                .maxAge(0)
                .sameSite("Lax")
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String serialize(OAuth2AuthorizationRequest req) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("authorizationUri", req.getAuthorizationUri());
            payload.put("clientId", req.getClientId());
            payload.put("redirectUri", req.getRedirectUri());
            payload.put("scopes", req.getScopes());
            payload.put("state", req.getState());
            payload.put("additionalParameters", req.getAdditionalParameters());
            payload.put("authorizationRequestUri", req.getAuthorizationRequestUri());
            payload.put("attributes", req.getAttributes());
            payload.put("exp", Instant.now().getEpochSecond() + COOKIE_EXPIRE_SECONDS);

            byte[] jsonBytes = objectMapper.writeValueAsBytes(payload);
            String encodedPayload = Base64.getUrlEncoder().withoutPadding().encodeToString(jsonBytes);
            String sig = sign(encodedPayload);
            return encodedPayload + "." + sig;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to serialize OAuth2 authorization request", ex);
        }
    }

    @SuppressWarnings("unchecked")
    private OAuth2AuthorizationRequest deserialize(String cookieValue) {
        try {
            int dotIdx = cookieValue.indexOf('.');
            if (dotIdx <= 0 || dotIdx >= cookieValue.length() - 1) {
                return null;
            }
            String encodedPayload = cookieValue.substring(0, dotIdx);
            String providedSig = cookieValue.substring(dotIdx + 1);
            String expectedSig = sign(encodedPayload);

            if (!MessageDigest.isEqual(
                    providedSig.getBytes(StandardCharsets.UTF_8),
                    expectedSig.getBytes(StandardCharsets.UTF_8))) {
                return null;
            }

            byte[] jsonBytes = Base64.getUrlDecoder().decode(encodedPayload);
            Map<String, Object> payload = objectMapper.readValue(jsonBytes, new TypeReference<>() {});
            Object expObj = payload.get("exp");
            if (!(expObj instanceof Number expNum) || Instant.now().getEpochSecond() > expNum.longValue()) {
                return null;
            }

            Set<String> scopes = new LinkedHashSet<>();
            Object scopesObj = payload.get("scopes");
            if (scopesObj instanceof List<?> list) {
                for (Object s : list) {
                    if (s != null) {
                        scopes.add(String.valueOf(s));
                    }
                }
            }

            Map<String, Object> additionalParams = payload.get("additionalParameters") instanceof Map<?, ?> m
                    ? (Map<String, Object>) m
                    : Map.of();
            Map<String, Object> attributes = payload.get("attributes") instanceof Map<?, ?> m
                    ? (Map<String, Object>) m
                    : Map.of();

            return OAuth2AuthorizationRequest.authorizationCode()
                    .authorizationUri((String) payload.get("authorizationUri"))
                    .clientId((String) payload.get("clientId"))
                    .redirectUri((String) payload.get("redirectUri"))
                    .scopes(scopes)
                    .state((String) payload.get("state"))
                    .additionalParameters(additionalParams)
                    .authorizationRequestUri((String) payload.get("authorizationRequestUri"))
                    .attributes(attrs -> attrs.putAll(attributes))
                    .build();
        } catch (Exception ex) {
            return null;
        }
    }

    private String sign(String data) throws Exception {
        Mac mac = Mac.getInstance(HMAC_ALG);
        mac.init(new SecretKeySpec(macKeyBytes, HMAC_ALG));
        byte[] digest = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
    }

    private static byte[] deriveKeyBytes(String secret) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String source = "ratvic-oauth2-auth-req:" + (secret == null ? "" : secret);
            return md.digest(source.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private String extractCookie(HttpServletRequest request, String name) {
        if (request == null || request.getCookies() == null) {
            return null;
        }
        for (Cookie cookie : request.getCookies()) {
            if (name.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }
}
