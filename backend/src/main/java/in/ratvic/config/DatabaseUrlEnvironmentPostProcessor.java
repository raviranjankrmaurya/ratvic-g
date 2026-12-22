// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.config;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.util.StringUtils;

/**
 * Normalizes Render environment variables (postgres:// DATABASE_URL, empty OAuth placeholders,
 * empty optional env vars) before Spring Boot properties validation runs.
 */
public class DatabaseUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        Map<String, Object> overrides = new LinkedHashMap<>();

        normalizeDatabaseUrl(environment, overrides);
        fallbackIfBlank(environment, overrides, "GOOGLE_OAUTH_CLIENT_ID",
                "spring.security.oauth2.client.registration.google.client-id", "disabled-google-client-id");
        fallbackIfBlank(environment, overrides, "GOOGLE_OAUTH_CLIENT_SECRET",
                "spring.security.oauth2.client.registration.google.client-secret", "disabled-google-client-secret");
        fallbackIfBlank(environment, overrides, "LINKEDIN_OAUTH_CLIENT_ID",
                "spring.security.oauth2.client.registration.linkedin.client-id", "disabled-linkedin-client-id");
        fallbackIfBlank(environment, overrides, "LINKEDIN_OAUTH_CLIENT_SECRET",
                "spring.security.oauth2.client.registration.linkedin.client-secret", "disabled-linkedin-client-secret");
        fallbackIfBlank(environment, overrides, "REDIS_URL",
                "spring.data.redis.url", "redis://localhost:6379");
        fallbackIfBlank(environment, overrides, "RUST_ENGINE_URL",
                "ratvic.rust-engine.base-url", "http://localhost:8081");
        fallbackIfBlank(environment, overrides, "JWT_SECRET",
                "ratvic.jwt.secret", "change-me-in-production-ratvic-256-bit-minimum-signing-secret-key-2026");

        if (!overrides.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("ratvicRenderEnvOverrides", overrides));
        }
    }

    private void normalizeDatabaseUrl(ConfigurableEnvironment environment, Map<String, Object> overrides) {
        String rawUrl = environment.getProperty("DATABASE_URL");
        if (!StringUtils.hasText(rawUrl)) {
            rawUrl = environment.getProperty("spring.datasource.url");
        }
        if (!StringUtils.hasText(rawUrl)) {
            return;
        }

        String trimmed = rawUrl.trim();
        if (!(trimmed.startsWith("postgres://") || trimmed.startsWith("postgresql://"))) {
            return;
        }

        URI uri = URI.create(trimmed);
        String host = uri.getHost();
        if (!StringUtils.hasText(host)) {
            return;
        }

        int port = uri.getPort() > 0 ? uri.getPort() : 5432;
        String path = uri.getPath() != null ? uri.getPath() : "/ratvic";
        String query = StringUtils.hasText(uri.getRawQuery()) ? "?" + uri.getRawQuery() : "";
        String jdbcUrl = "jdbc:postgresql://" + host + ":" + port + path + query;

        overrides.put("spring.datasource.url", jdbcUrl);

        String userInfo = uri.getRawUserInfo();
        if (StringUtils.hasText(userInfo)) {
            String[] parts = userInfo.split(":", 2);
            if (parts.length >= 1 && StringUtils.hasText(parts[0])) {
                overrides.put("spring.datasource.username", URLDecoder.decode(parts[0], StandardCharsets.UTF_8));
            }
            if (parts.length == 2 && StringUtils.hasText(parts[1])) {
                overrides.put("spring.datasource.password", URLDecoder.decode(parts[1], StandardCharsets.UTF_8));
            }
        }
    }

    private void fallbackIfBlank(
            ConfigurableEnvironment environment,
            Map<String, Object> overrides,
            String envKey,
            String springProp,
            String fallbackValue) {
        String val = environment.getProperty(envKey);
        if (val != null && val.isBlank()) {
            overrides.put(springProp, fallbackValue);
        }
    }
}
