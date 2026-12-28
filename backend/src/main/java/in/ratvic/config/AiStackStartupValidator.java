// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.config;

import in.ratvic.service.AiStackProbeSupport;
import in.ratvic.service.AiStackProbeSupport.ProbeSnapshot;
import java.net.URI;
import java.util.Arrays;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Validates environment-driven external service configuration at startup without ever leaking
 * secrets or mutating/breaking existing production deployments when optional AI flags are disabled.
 */
@Component
public class AiStackStartupValidator implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(AiStackStartupValidator.class);

    private final RatvicProperties properties;
    private final Environment environment;

    public AiStackStartupValidator(RatvicProperties properties, Environment environment) {
        this.properties = properties;
        this.environment = environment;
    }

    @Override
    public void afterSingletonsInstantiated() {
        boolean prodEnv = isProductionEnvironment();
        if (prodEnv) {
            String jwtSecret = properties.getJwt().getSecret();
            if (jwtSecret == null
                    || jwtSecret.isBlank()
                    || jwtSecret.length() < 32
                    || jwtSecret.startsWith("change-me-in-production")) {
                throw new IllegalStateException(
                        "JWT_SECRET must be set to a strong non-default secret (>= 32 chars) in production.");
            }
        }
        List<ProbeSnapshot> checks = List.of(
                AiStackProbeSupport.validateServiceConfiguration(
                        "Docling document worker",
                        properties.getDocling().isEnabled(),
                        properties.getDocling().getBaseUrl(),
                        properties.getDocling().getInternalSecret(),
                        "RATVIC_DOCLING_ENABLED",
                        "RATVIC_DOCLING_URL",
                        "RATVIC_DOCLING_INTERNAL_SECRET",
                        prodEnv).orElseGet(() -> configuredSnapshot("Docling", properties.getDocling().getBaseUrl())),
                AiStackProbeSupport.validateServiceConfiguration(
                        "LangGraph agent orchestrator",
                        properties.getAgentOrchestrator().isEnabled(),
                        properties.getAgentOrchestrator().getBaseUrl(),
                        properties.getAgentOrchestrator().getInternalSecret(),
                        "RATVIC_AGENT_ORCHESTRATOR_ENABLED",
                        "RATVIC_AGENT_ORCHESTRATOR_URL",
                        "RATVIC_AGENT_ORCHESTRATOR_SECRET",
                        prodEnv).orElseGet(() -> configuredSnapshot("LangGraph", properties.getAgentOrchestrator().getBaseUrl())),
                AiStackProbeSupport.validateServiceConfiguration(
                        "LiteLLM AI gateway",
                        properties.getLiteLlm().isEnabled(),
                        properties.getLiteLlm().getBaseUrl(),
                        properties.getLiteLlm().getMasterKey(),
                        "RATVIC_LITELLM_ENABLED",
                        "RATVIC_LITELLM_URL",
                        "RATVIC_LITELLM_MASTER_KEY / LITELLM_MASTER_KEY",
                        prodEnv).orElseGet(() -> configuredSnapshot("LiteLLM", properties.getLiteLlm().getBaseUrl())),
                AiStackProbeSupport.validateServiceConfiguration(
                        "Langfuse telemetry",
                        properties.getLangfuse().isEnabled(),
                        properties.getLangfuse().getBaseUrl(),
                        properties.getLangfuse().getSecretKey(),
                        "RATVIC_LANGFUSE_ENABLED",
                        "LANGFUSE_HOST",
                        "LANGFUSE_SECRET_KEY",
                        prodEnv).orElseGet(() -> configuredSnapshot("Langfuse", properties.getLangfuse().getBaseUrl())),
                AiStackProbeSupport.validateServiceConfiguration(
                        "Langfuse public key",
                        properties.getLangfuse().isEnabled(),
                        properties.getLangfuse().getBaseUrl(),
                        properties.getLangfuse().getPublicKey(),
                        "RATVIC_LANGFUSE_ENABLED",
                        "LANGFUSE_HOST",
                        "LANGFUSE_PUBLIC_KEY",
                        prodEnv).orElseGet(() -> configuredSnapshot("Langfuse public key", properties.getLangfuse().getBaseUrl()))
        );

        for (ProbeSnapshot check : checks) {
            if (AiStackProbeSupport.STATUS_MISCONFIGURED.equals(check.status())) {
                log.error("Startup AI service configuration invalid: target={}, configStatus={}, reason={}",
                        safeHost(check.endpoint()), check.configurationStatus(), check.reason());
                throw new IllegalStateException(
                        "Misconfigured enabled AI service [" + check.configurationStatus() + "]: " + check.reason());
            }
            log.info("Startup AI service config verified: status={}, mode={}, targetHost={}",
                    check.status(), check.deploymentMode(), safeHost(check.endpoint()));
        }
    }

    private boolean isProductionEnvironment() {
        if (properties.getCookies().isSecure()) {
            return true;
        }
        return environment != null && Arrays.stream(environment.getActiveProfiles())
                .anyMatch(p -> "prod".equalsIgnoreCase(p) || "production".equalsIgnoreCase(p));
    }

    private static ProbeSnapshot configuredSnapshot(String label, String url) {
        return new ProbeSnapshot(
                "CONFIGURED",
                true,
                true,
                url,
                0L,
                "CONFIGURED",
                AiStackProbeSupport.classifyDeploymentMode(true, url),
                label + " configuration validated at startup.",
                java.util.Map.of());
    }

    private static String safeHost(String rawUrl) {
        try {
            URI uri = URI.create(rawUrl);
            return uri.getHost() != null ? uri.getScheme() + "://" + uri.getHost() : "unconfigured";
        } catch (Exception ex) {
            return "invalid-url";
        }
    }
}
