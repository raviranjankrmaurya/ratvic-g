package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.service.AiProviderGatewayService;
import org.junit.jupiter.api.Test;

class AiProviderGatewayServiceTest {
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void extractsOpenAiChatCompletionText() throws Exception {
        var json = mapper.readTree("""
                {"choices":[{"message":{"content":"hello from openai"}}]}
                """);
        assertThat(AiProviderGatewayService.extractText("OPENAI", json)).isEqualTo("hello from openai");
    }

    @Test
    void extractsGeminiCandidateText() throws Exception {
        var json = mapper.readTree("""
                {"candidates":[{"content":{"parts":[{"text":"hello from gemini"}]}}]}
                """);
        assertThat(AiProviderGatewayService.extractText("GEMINI", json)).isEqualTo("hello from gemini");
    }

    @Test
    void extractsAnthropicMessageText() throws Exception {
        var json = mapper.readTree("""
                {"content":[{"type":"text","text":"hello from anthropic"}]}
                """);
        assertThat(AiProviderGatewayService.extractText("ANTHROPIC", json)).isEqualTo("hello from anthropic");
    }

    @Test
    void unknownProviderDoesNotReturnArbitraryResponseFields() throws Exception {
        var json = mapper.readTree("""
                {"text":"should not be surfaced"}
                """);
        assertThat(AiProviderGatewayService.extractText("UNKNOWN", json)).isEmpty();
    }
}
