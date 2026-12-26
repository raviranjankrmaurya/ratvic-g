// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.service.AvatarStorageService;
import in.ratvic.service.NeonObjectStorageService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class AvatarUploadIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private NeonObjectStorageService storageService;

    private final Map<String, byte[]> fakeObjectBucket = new ConcurrentHashMap<>();

    @BeforeEach
    void setUpStorageStub() {
        fakeObjectBucket.clear();
        when(storageService.isEnabled()).thenReturn(true);
        org.mockito.Mockito.doAnswer(inv -> {
            String key = inv.getArgument(0);
            byte[] bytes = inv.getArgument(1);
            fakeObjectBucket.put(key, bytes);
            return null;
        }).when(storageService).putAvatar(anyString(), any(byte[].class), anyString());

        when(storageService.getAvatar(anyString())).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            byte[] found = fakeObjectBucket.get(key);
            if (found == null) {
                throw new IllegalStateException("Missing key: " + key);
            }
            return found;
        });

        org.mockito.Mockito.doAnswer(inv -> {
            String key = inv.getArgument(0);
            fakeObjectBucket.remove(key);
            return null;
        }).when(storageService).deleteAvatar(anyString());
    }

    @Test
    void validatesUploadsStoresSafelyAndEnforcesAccessControlAndCleanup() throws Exception {
        UserEntity owner = ensureVerifiedUser("avatar-owner@ratvic-test.in", "Avatar Owner", "MEMBER");
        UserEntity other = ensureVerifiedUser("avatar-other@ratvic-test.in", "Other Member", "MEMBER");

        Cookie ownerCookie = loginAndGetAccessCookie("avatar-owner@ratvic-test.in");
        Cookie otherCookie = loginAndGetAccessCookie("avatar-other@ratvic-test.in");

        byte[] validPng = validPngBytes();
        byte[] validJpeg = new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10, 'J', 'F', 'I', 'F'};
        byte[] validWebp = new byte[] {'R', 'I', 'F', 'F', 0x24, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '};

        // 1. Unauthenticated upload/read denied
        mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "photo.png", "image/png", validPng)))
                .andExpect(status().isUnauthorized());

        // 2. Fails closed (503) when object storage is disabled — never writes binary to PostgreSQL
        when(storageService.isEnabled()).thenReturn(false);
        mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "photo.png", "image/png", validPng))
                        .cookie(ownerCookie))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("AVATAR_STORAGE_NOT_CONFIGURED"));
        when(storageService.isEnabled()).thenReturn(true);

        // 3. Rejects invalid payloads (HTML disguised as PNG, MIME mismatch, oversized, SVG)
        mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "evil.png", "image/png",
                                "<svg onload=alert(1)>".getBytes(StandardCharsets.UTF_8)))
                        .cookie(ownerCookie))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_IMAGE_MAGIC_BYTES"));

        mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "wrong-mime.png", "image/png", validJpeg))
                        .cookie(ownerCookie))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("AVATAR_MIME_MISMATCH"));

        mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "vector.svg", "image/svg+xml", "<svg/>".getBytes(StandardCharsets.UTF_8)))
                        .cookie(ownerCookie))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSUPPORTED_AVATAR_TYPE"));

        byte[] oversized = new byte[(int) AvatarStorageService.MAX_AVATAR_BYTES + 1];
        System.arraycopy(validPng, 0, oversized, 0, validPng.length);
        mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "huge.png", "image/png", oversized))
                        .cookie(ownerCookie))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("AVATAR_FILE_TOO_LARGE"));

        verify(storageService, never()).putAvatar(anyString(), any(), anyString());

        // 4. Valid PNG upload succeeds and delivers securely with nosniff
        MvcResult pngRes = mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "portrait.png", "image/png", validPng))
                        .cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(owner.getId().toString()))
                .andReturn();
        JsonNode profileAfterPng = objectMapper.readTree(pngRes.getResponse().getContentAsString());
        String firstAvatarUrl = profileAfterPng.get("avatarUrl").asText();
        assertThat(firstAvatarUrl).startsWith("/api/v1/auth/avatar/" + owner.getId() + "/").endsWith(".png");

        mockMvc.perform(get(firstAvatarUrl).cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(content().bytes(validPng));

        // 5. Cross-user access is denied (403)
        mockMvc.perform(get(firstAvatarUrl).cookie(otherCookie))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/auth/me")
                        .cookie(otherCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Other Member",
                                "jobTitle", "Ops",
                                "avatarUrl", firstAvatarUrl
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_AVATAR_URL"));

        // 6. Replacement via WEBP deletes prior PNG object cleanly and accepts PATCH /me preservation
        clearInvocations(storageService);
        MvcResult webpRes = mockMvc.perform(multipart("/api/v1/auth/me/avatar")
                        .file(new MockMultipartFile("file", "portrait.webp", "image/webp", validWebp))
                        .cookie(ownerCookie))
                .andExpect(status().isOk())
                .andReturn();
        String secondAvatarUrl = objectMapper.readTree(webpRes.getResponse().getContentAsString())
                .get("avatarUrl").asText();
        assertThat(secondAvatarUrl).startsWith("/api/v1/auth/avatar/" + owner.getId() + "/").endsWith(".webp");
        String firstKey = "users/" + owner.getId() + "/avatars/" + firstAvatarUrl.substring(firstAvatarUrl.lastIndexOf('/') + 1);
        verify(storageService).deleteAvatar(eq(firstKey));

        // Old URL is no longer served even if requested directly
        mockMvc.perform(get(firstAvatarUrl).cookie(ownerCookie))
                .andExpect(status().isNotFound());

        // PATCH /me preserves owner's managed avatarUrl alongside profile edits
        mockMvc.perform(patch("/api/v1/auth/me")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Avatar Owner Updated",
                                "jobTitle", "Head of AP",
                                "avatarUrl", secondAvatarUrl
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").value(secondAvatarUrl))
                .andExpect(jsonPath("$.fullName").value("Avatar Owner Updated"));

        // 7. Deletion removes object and clears avatarUrl
        String secondKey = "users/" + owner.getId() + "/avatars/" + secondAvatarUrl.substring(secondAvatarUrl.lastIndexOf('/') + 1);
        mockMvc.perform(delete("/api/v1/auth/me/avatar").cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").isEmpty());
        verify(storageService).deleteAvatar(eq(secondKey));
        mockMvc.perform(get(secondAvatarUrl).cookie(ownerCookie))
                .andExpect(status().isNotFound());
    }

    private UserEntity ensureVerifiedUser(String email, String fullName, String role) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail(email);
            u.setFullName(fullName);
            u.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
            u.setRole(role);
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            return userRepository.save(u);
        });
    }

    private Cookie loginAndGetAccessCookie(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "StrongPass#2026"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        Cookie cookie = result.getResponse().getCookie("ratvic_access");
        assertThat(cookie).isNotNull();
        return cookie;
    }

    private static byte[] validPngBytes() {
        return new byte[] {
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D, 'I', 'H', 'D', 'R',
                0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
                0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, (byte) 0xC4, (byte) 0x89
        };
    }
}
