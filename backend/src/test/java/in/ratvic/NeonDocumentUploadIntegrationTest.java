package in.ratvic;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Opt-in end-to-end upload/download test against a real private Neon bucket.
 * It is skipped unless all Neon credentials are provided to the test process.
 */
class NeonDocumentUploadIntegrationTest extends AbstractPostgresIntegrationTest {

    @DynamicPropertySource
    static void objectStorageProperties(DynamicPropertyRegistry registry) {
        registry.add("NEON_OBJECT_STORAGE_ENDPOINT", () -> env("NEON_OBJECT_STORAGE_ENDPOINT"));
        registry.add("NEON_OBJECT_STORAGE_REGION", () -> env("NEON_OBJECT_STORAGE_REGION"));
        registry.add("NEON_OBJECT_STORAGE_BUCKET", () -> env("NEON_OBJECT_STORAGE_BUCKET"));
        registry.add("NEON_OBJECT_STORAGE_ACCESS_KEY", () -> env("NEON_OBJECT_STORAGE_ACCESS_KEY"));
        registry.add("NEON_OBJECT_STORAGE_SECRET_KEY", () -> env("NEON_OBJECT_STORAGE_SECRET_KEY"));
        registry.add("RATVIC_MALWARE_SCAN_REQUIRED", () -> "false");
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    @Test
    void authenticatedDocumentUploadAndDownloadRoundTripUsesPrivateObjectStorage() throws Exception {
        Assumptions.assumeTrue(hasNeonCredentials(),
                "Live Neon credentials are not configured; document object-storage integration skipped.");

        UserEntity user = userRepository.findByEmailIgnoreCase("neon-object-test@ratvic.example").orElseGet(() -> {
            UserEntity created = new UserEntity();
            created.setEmail("neon-object-test@ratvic.example");
            created.setFullName("Neon Object Storage Test");
            created.setPasswordHash(passwordEncoder.encode("NeonObject#2026"));
            created.setRole("MEMBER");
            created.setAccountStatus("ACTIVE");
            created.setEmailVerified(true);
            created.setEmailVerifiedAt(Instant.now());
            return userRepository.save(created);
        });
        Cookie cookie = new Cookie("ratvic_access", jwtService.generateAccessToken(user));
        byte[] original = "%PDF-1.4\\nRATVIC Neon object storage round-trip".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile(
                "file", "neon-roundtrip.pdf", MediaType.APPLICATION_PDF_VALUE, original);

        var uploaded = mockMvc.perform(multipart("/api/v1/app/documents/upload")
                        .file(file).param("documentType", "VENDOR_INVOICE")
                        .param("documentNumber", "NEON-ROUNDTRIP-" + java.util.UUID.randomUUID())
                        .cookie(cookie))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.storageProvider").value("NEON_OBJECT_STORAGE"))
                .andExpect(jsonPath("$.hasFile").value(true))
                .andReturn();

        String id = objectMapper.readTree(uploaded.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(get("/api/v1/app/documents/" + id + "/file").cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(content().bytes(original));
    }

    private static boolean hasNeonCredentials() {
        return !env("NEON_OBJECT_STORAGE_ENDPOINT").isBlank()
                && !env("NEON_OBJECT_STORAGE_REGION").isBlank()
                && !env("NEON_OBJECT_STORAGE_BUCKET").isBlank()
                && !env("NEON_OBJECT_STORAGE_ACCESS_KEY").isBlank()
                && !env("NEON_OBJECT_STORAGE_SECRET_KEY").isBlank();
    }

    private static String env(String key) {
        return java.util.Optional.ofNullable(System.getenv(key)).orElse("");
    }
}
