// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.web.exception.ApiException;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

@Service
public class TurnstileVerificationService {

    private static final Logger log = LoggerFactory.getLogger(TurnstileVerificationService.class);

    private final RatvicProperties properties;
    private final RestClient restClient;

    @Autowired
    public TurnstileVerificationService(RatvicProperties properties, RestClient.Builder builder) {
        this(properties, buildClient(properties, builder));
    }

    public TurnstileVerificationService(RatvicProperties properties, RestClient restClient) {
        this.properties = properties;
        this.restClient = restClient;
    }

    private static RestClient buildClient(RatvicProperties properties, RestClient.Builder builder) {
        int timeoutMs = Math.max(1000, properties.getTurnstile().getTimeoutMs());
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        return builder.requestFactory(factory).build();
    }

    public boolean isEnforced() {
        RatvicProperties.Turnstile cfg = properties.getTurnstile();
        return cfg.isEnabled() || StringUtils.hasText(cfg.getSecretKey());
    }

    public void verifyOrThrow(String captchaToken, String remoteIp) {
        if (!isEnforced()) {
            return;
        }
        String secret = properties.getTurnstile().getSecretKey();
        if (!StringUtils.hasText(secret)) {
            log.warn("[TURNSTILE] Enforcement enabled without TURNSTILE_SECRET_KEY configured");
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "CAPTCHA_UNAVAILABLE",
                    "Security verification service is temporarily unavailable.");
        }
        if (!StringUtils.hasText(captchaToken)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CAPTCHA_VERIFICATION_FAILED",
                    "Please complete the security verification check and try again.");
        }

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("secret", secret.trim());
        form.add("response", captchaToken.trim());
        if (StringUtils.hasText(remoteIp)) {
            form.add("remoteip", remoteIp.trim());
        }

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> body = restClient
                    .post()
                    .uri(properties.getTurnstile().getVerifyUrl())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(Map.class);

            Object successObj = body != null ? body.get("success") : null;
            if (!Boolean.TRUE.equals(successObj)) {
                log.info("[TURNSTILE] Verification rejected errors={}", body != null ? body.get("error-codes") : null);
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "CAPTCHA_VERIFICATION_FAILED",
                        "Security verification failed or expired. Please try again.");
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("[TURNSTILE] Verification request error: {}", ex.getMessage());
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "CAPTCHA_VERIFICATION_ERROR",
                    "Unable to verify security check right now. Please try again.");
        }
    }
}
