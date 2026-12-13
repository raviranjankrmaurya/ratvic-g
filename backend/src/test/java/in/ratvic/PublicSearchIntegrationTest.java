package in.ratvic;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

class PublicSearchIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void publicSearchReturnsGroundedDocumentationCitations() throws Exception {
        mockMvc.perform(post("/api/v1/public/search")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("query", "invoice reconciliation deterministic matching"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceMode").value("BACKEND_GROUNDED"))
                .andExpect(jsonPath("$.answer").isNotEmpty())
                .andExpect(jsonPath("$.citations", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(get("/api/v1/public/search").param("q", "manufacturing"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceMode").value("BACKEND_GROUNDED"))
                .andExpect(jsonPath("$.citations", hasSize(greaterThanOrEqualTo(1))));

        mockMvc.perform(post("/api/v1/public/search")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("query", "unmatched-synthetic-phrase-xyz-9912"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceMode").value("BACKEND_GROUNDED"))
                .andExpect(jsonPath("$.citations").isArray());
    }
}
