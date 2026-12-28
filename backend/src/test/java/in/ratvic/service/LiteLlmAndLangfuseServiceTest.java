// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import static org.assertj.core.api.Assertions.assertThat;

import in.ratvic.config.RatvicProperties;
import java.util.Map;
import org.junit.jupiter.api.Test;

class LiteLlmAndLangfuseServiceTest {

    @Test
    void prefixesProviderModelsForLiteLlmWithoutDoublePrefixing() {
        assertThat(LiteLlmGatewayClient.toLiteLlmModel("OPENAI", "gpt-4o-mini")).isEqualTo("openai/gpt-4o-mini");
        assertThat(LiteLlmGatewayClient.toLiteLlmModel("GEMINI", "gemini-2.0-flash")).isEqualTo("gemini/gemini-2.0-flash");
        assertThat(LiteLlmGatewayClient.toLiteLlmModel("ANTHROPIC", "claude-3-5-sonnet-latest"))
                .isEqualTo("anthropic/claude-3-5-sonnet-latest");
        assertThat(LiteLlmGatewayClient.toLiteLlmModel("OPENAI", "openai/gpt-4o")).isEqualTo("openai/gpt-4o");
    }

    @Test
    void langfuseSanitizerStripsSecretsEmailsAndSensitiveKeys() {
        RatvicProperties props = new RatvicProperties();
        props.getLangfuse().setRedactPrompts(true);
        LangfuseTelemetryService service = new LangfuseTelemetryService(props);

        Map<String, Object> cleaned = service.sanitizeMetadata(Map.of(
                "apiKey", "sk-proj-verysecretvalue12345",
                "authorization", "Bearer jwt-token-here",
                "contact", "Reach finance@acme-corp.in with token sk-abc123456789"
        ));

        assertThat(cleaned.get("apiKey")).isEqualTo("[REDACTED]");
        assertThat(cleaned.get("authorization")).isEqualTo("[REDACTED]");
        assertThat(String.valueOf(cleaned.get("contact")))
                .doesNotContain("finance@acme-corp.in")
                .doesNotContain("sk-abc123456789")
                .contains("[REDACTED_EMAIL]")
                .contains("[REDACTED_SECRET]");

        // Per-org redactPii=true overrides global redactPrompts=false
        props.getLangfuse().setRedactPrompts(false);
        Map<String, Object> perOrgMasked = service.sanitizeMetadata(
                Map.of("note", "Contact cfo@acme.in"), true);
        assertThat(String.valueOf(perOrgMasked.get("note")))
                .doesNotContain("cfo@acme.in")
                .contains("[REDACTED_EMAIL]");
    }
}
