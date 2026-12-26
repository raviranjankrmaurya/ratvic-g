// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.web.dto.AuthDtos.UserProfileResponse;
import in.ratvic.web.exception.ApiException;
import java.io.IOException;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AvatarStorageService {

    public static final long MAX_AVATAR_BYTES = 2L * 1024 * 1024;
    private static final String AVATAR_API_PREFIX = "/api/v1/auth/avatar/";
    private static final Pattern AVATAR_URL_PATTERN = Pattern.compile(
            "^/api/v1/auth/avatar/([0-9a-fA-F-]{36})/([0-9a-fA-F-]+\\.(png|jpg|webp))$");
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "image/png", "image/jpeg", "image/jpg", "image/webp");
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("png", "jpg", "jpeg", "webp");

    private final UserRepository userRepository;
    private final NeonObjectStorageService storageService;
    private final AuthService authService;
    private final AuditService auditService;

    public AvatarStorageService(
            UserRepository userRepository,
            NeonObjectStorageService storageService,
            AuthService authService,
            AuditService auditService) {
        this.userRepository = userRepository;
        this.storageService = storageService;
        this.authService = authService;
        this.auditService = auditService;
    }

    public record AvatarPayload(byte[] bytes, MediaType mediaType, String fileName) {}

    private record ValidatedImage(String extension, String contentType, byte[] bytes) {}

    @Transactional
    public UserProfileResponse uploadAvatar(UUID userId, MultipartFile file, String ipAddress) {
        if (!storageService.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AVATAR_STORAGE_NOT_CONFIGURED",
                    "Object storage is not configured for avatar uploads.");
        }
        ValidatedImage validated = validateImageFile(file);

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        Optional<String> previousManagedKey = extractManagedObjectKey(user.getAvatarUrl());
        String fileName = UUID.randomUUID() + "." + validated.extension();
        String objectKey = "users/" + userId + "/avatars/" + fileName;

        storageService.putAvatar(objectKey, validated.bytes(), validated.contentType());

        String publicPath = AVATAR_API_PREFIX + userId + "/" + fileName;
        user.setAvatarUrl(publicPath);
        userRepository.save(user);

        previousManagedKey.ifPresent(oldKey -> {
            if (!oldKey.equals(objectKey)) {
                try {
                    storageService.deleteAvatar(oldKey);
                } catch (ApiException ignored) {
                    // Best-effort cleanup of replaced object; profile already points to new avatar.
                }
            }
        });

        auditService.record(userId, "USER_AVATAR_UPDATED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of(
                        "contentType", validated.contentType(),
                        "bytes", validated.bytes().length));

        return authService.getProfile(userId);
    }

    @Transactional(readOnly = true)
    public AvatarPayload getAvatar(UUID requesterId, String requesterRole, UUID targetUserId, String fileName) {
        if (!requesterId.equals(targetUserId) && !"ADMIN".equalsIgnoreCase(requesterRole)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "You do not have permission to view this avatar.");
        }
        if (fileName == null || !fileName.matches("^[0-9a-fA-F-]+\\.(png|jpg|webp)$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR_KEY",
                    "Avatar identifier is invalid.");
        }
        if (!storageService.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AVATAR_STORAGE_NOT_CONFIGURED",
                    "Object storage is not configured for avatar retrieval.");
        }

        UserEntity user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AVATAR_NOT_FOUND", "Avatar not found."));
        String expectedPath = AVATAR_API_PREFIX + targetUserId + "/" + fileName;
        if (!expectedPath.equals(user.getAvatarUrl())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "AVATAR_NOT_FOUND", "Avatar not found.");
        }

        String objectKey = "users/" + targetUserId + "/avatars/" + fileName;
        byte[] bytes = storageService.getAvatar(objectKey);
        return new AvatarPayload(bytes, mediaTypeForFileName(fileName), fileName);
    }

    @Transactional
    public UserProfileResponse deleteAvatar(UUID userId, String ipAddress) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        Optional<String> previousManagedKey = extractManagedObjectKey(user.getAvatarUrl());
        user.setAvatarUrl(null);
        userRepository.save(user);

        if (previousManagedKey.isPresent() && storageService.isEnabled()) {
            try {
                storageService.deleteAvatar(previousManagedKey.get());
            } catch (ApiException ignored) {
                // Profile reference is already cleared; storage cleanup can be retried out-of-band.
            }
        }

        auditService.record(userId, "USER_AVATAR_REMOVED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("removed", previousManagedKey.isPresent()));
        return authService.getProfile(userId);
    }

    public static boolean isSelfManagedAvatarUrl(UUID userId, String avatarUrl) {
        if (avatarUrl == null || userId == null) {
            return false;
        }
        Matcher m = AVATAR_URL_PATTERN.matcher(avatarUrl);
        return m.matches() && userId.toString().equalsIgnoreCase(m.group(1));
    }

    static Optional<String> extractManagedObjectKey(String avatarUrl) {
        if (avatarUrl == null) {
            return Optional.empty();
        }
        Matcher m = AVATAR_URL_PATTERN.matcher(avatarUrl.trim());
        if (!m.matches()) {
            return Optional.empty();
        }
        return Optional.of("users/" + m.group(1) + "/avatars/" + m.group(2));
    }

    private ValidatedImage validateImageFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_FILE_REQUIRED",
                    "Select a PNG, JPEG, or WEBP image up to 2 MB.");
        }
        if (file.getSize() > MAX_AVATAR_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_FILE_TOO_LARGE",
                    "Profile image exceeds the 2 MB size limit.");
        }

        String declaredMime = Optional.ofNullable(file.getContentType())
                .map(m -> m.toLowerCase(Locale.ROOT).split(";")[0].trim())
                .orElse("");
        if (!ALLOWED_MIME_TYPES.contains(declaredMime)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AVATAR_TYPE",
                    "Only PNG, JPEG, and WEBP profile images are supported.");
        }

        String originalName = Optional.ofNullable(file.getOriginalFilename()).orElse("");
        int dotIdx = originalName.lastIndexOf('.');
        if (dotIdx >= 0) {
            String ext = originalName.substring(dotIdx + 1).toLowerCase(Locale.ROOT).trim();
            if (!ext.isEmpty() && !ALLOWED_EXTENSIONS.contains(ext)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AVATAR_EXTENSION",
                        "File extension must be .png, .jpg, .jpeg, or .webp.");
            }
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_READ_ERROR",
                    "Unable to read uploaded image bytes.");
        }
        if (bytes.length == 0 || bytes.length > MAX_AVATAR_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_FILE_TOO_LARGE",
                    "Profile image must be non-empty and at most 2 MB.");
        }

        if (isPng(bytes)) {
            if (!"image/png".equals(declaredMime)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_MIME_MISMATCH",
                        "Image file content (PNG) does not match declared MIME type.");
            }
            return new ValidatedImage("png", "image/png", bytes);
        }
        if (isJpeg(bytes)) {
            if (!"image/jpeg".equals(declaredMime) && !"image/jpg".equals(declaredMime)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_MIME_MISMATCH",
                        "Image file content (JPEG) does not match declared MIME type.");
            }
            return new ValidatedImage("jpg", "image/jpeg", bytes);
        }
        if (isWebp(bytes)) {
            if (!"image/webp".equals(declaredMime)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_MIME_MISMATCH",
                        "Image file content (WEBP) does not match declared MIME type.");
            }
            return new ValidatedImage("webp", "image/webp", bytes);
        }

        throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_IMAGE_MAGIC_BYTES",
                "Uploaded file failed PNG/JPEG/WEBP signature verification.");
    }

    private static boolean isPng(byte[] bytes) {
        // 8-byte PNG signature followed by IHDR chunk type at bytes 12..15 (minimum 16 bytes)
        return bytes.length >= 16
                && (bytes[0] & 0xFF) == 0x89
                && bytes[1] == 0x50
                && bytes[2] == 0x4E
                && bytes[3] == 0x47
                && bytes[4] == 0x0D
                && bytes[5] == 0x0A
                && bytes[6] == 0x1A
                && bytes[7] == 0x0A
                && bytes[12] == 'I'
                && bytes[13] == 'H'
                && bytes[14] == 'D'
                && bytes[15] == 'R';
    }

    private static boolean isJpeg(byte[] bytes) {
        // JPEG SOI (FF D8) + next segment marker FF (E0..FE / DB / C0..C4)
        return bytes.length >= 4
                && (bytes[0] & 0xFF) == 0xFF
                && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF
                && (bytes[3] & 0xFF) >= 0xC0;
    }

    private static boolean isWebp(byte[] bytes) {
        return bytes.length >= 12
                && bytes[0] == 'R'
                && bytes[1] == 'I'
                && bytes[2] == 'F'
                && bytes[3] == 'F'
                && bytes[8] == 'W'
                && bytes[9] == 'E'
                && bytes[10] == 'B'
                && bytes[11] == 'P';
    }

    private static MediaType mediaTypeForFileName(String fileName) {
        if (fileName.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (fileName.endsWith(".webp")) {
            return MediaType.parseMediaType("image/webp");
        }
        return MediaType.IMAGE_JPEG;
    }
}
