// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.OrganizationEntity;
import in.ratvic.domain.OrganizationMemberEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.OrganizationMemberRepository;
import in.ratvic.repository.OrganizationRepository;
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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AvatarStorageService {

    public static final long MAX_AVATAR_BYTES = 2L * 1024 * 1024;
    private static final String AVATAR_API_PREFIX = "/api/v1/auth/avatar/";
    private static final String ORG_LOGO_API_PREFIX = "/api/v1/app/organization/";
    private static final Pattern AVATAR_URL_PATTERN = Pattern.compile(
            "^/api/v1/auth/avatar/([0-9a-fA-F-]{36})/([0-9a-fA-F-]+\\.(png|jpg|webp))$");
    private static final Pattern ORG_LOGO_URL_PATTERN = Pattern.compile(
            "^/api/v1/app/organization/([0-9a-fA-F-]{36})/logo/([0-9a-fA-F-]+\\.(png|jpg|webp))$");
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "image/png", "image/jpeg", "image/jpg", "image/webp");
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("png", "jpg", "jpeg", "webp");

    public static final Set<String> ALLOWED_PRESET_AVATARS = Set.of(
            "preset:pro-male-1",
            "preset:pro-male-2",
            "preset:pro-male-3",
            "preset:pro-male-4",
            "preset:pro-female-1",
            "preset:pro-female-2",
            "preset:pro-female-3",
            "preset:pro-female-4",
            "preset:neutral-1",
            "preset:neutral-2",
            "preset:neutral-3",
            "preset:geo-1",
            "preset:geo-2",
            "preset:geo-3",
            "preset:geo-4",
            "preset:initials-teal",
            "preset:initials-emerald",
            "preset:initials-slate");

    public static final Set<String> ALLOWED_ORG_ICONS = Set.of(
            "building", "factory", "shield", "cpu", "globe", "layers", "briefcase", "workflow");

    private final UserRepository userRepository;
    private final NeonObjectStorageService storageService;
    private final AuthService authService;
    private final AuditService auditService;
    private final long maxUploadBytes;
    private OrganizationRepository organizationRepository;
    private OrganizationMemberRepository organizationMemberRepository;
    private TenantContextService tenantContextService;

    public AvatarStorageService(
            UserRepository userRepository,
            NeonObjectStorageService storageService,
            AuthService authService,
            AuditService auditService) {
        this(userRepository, storageService, authService, auditService, MAX_AVATAR_BYTES);
    }

    @Autowired
    public AvatarStorageService(
            UserRepository userRepository,
            NeonObjectStorageService storageService,
            AuthService authService,
            AuditService auditService,
            @Value("${ratvic.storage.max-avatar-bytes:2097152}") long maxUploadBytes) {
        this.userRepository = userRepository;
        this.storageService = storageService;
        this.authService = authService;
        this.auditService = auditService;
        this.maxUploadBytes = maxUploadBytes > 0 ? maxUploadBytes : MAX_AVATAR_BYTES;
    }

    @Autowired(required = false)
    public void setOrganizationDependencies(
            OrganizationRepository organizationRepository,
            OrganizationMemberRepository organizationMemberRepository,
            TenantContextService tenantContextService) {
        this.organizationRepository = organizationRepository;
        this.organizationMemberRepository = organizationMemberRepository;
        this.tenantContextService = tenantContextService;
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
                    // Best-effort cleanup of replaced object.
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
                // Best-effort purge after DB reference cleared.
            }
        }

        auditService.record(userId, "USER_AVATAR_REMOVED", "USER", userId.toString(),
                "SUCCESS", ipAddress, Map.of("removed", previousManagedKey.isPresent()));
        return authService.getProfile(userId);
    }

    @Transactional
    public Map<String, Object> uploadOrganizationLogo(UUID userId, MultipartFile file, String ipAddress) {
        if (organizationRepository == null || organizationMemberRepository == null || tenantContextService == null) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "ORG_LOGO_SERVICE_UNAVAILABLE",
                    "Organization branding service is unavailable.");
        }
        if (!storageService.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "ORG_LOGO_STORAGE_NOT_CONFIGURED",
                    "Object storage is not configured for organization logo uploads.");
        }
        UUID orgId = tenantContextService.resolveAndBindOrganization(userId);
        tenantContextService.requireOrgAdminOrOwner(orgId, userId);

        ValidatedImage validated = validateImageFile(file);
        OrganizationEntity org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));

        Optional<String> previousLogoKey = extractManagedOrgLogoKey(org.getLogoUrl());
        String fileName = UUID.randomUUID() + "." + validated.extension();
        String objectKey = "org/" + orgId + "/branding/" + fileName;

        storageService.putOrgLogo(objectKey, validated.bytes(), validated.contentType());

        String publicPath = ORG_LOGO_API_PREFIX + orgId + "/logo/" + fileName;
        org.setLogoUrl(publicPath);
        org.setLogoIcon(null);
        organizationRepository.save(org);

        previousLogoKey.ifPresent(oldKey -> {
            if (!oldKey.equals(objectKey)) {
                try {
                    storageService.deleteOrgLogo(oldKey);
                } catch (ApiException ignored) {
                }
            }
        });

        auditService.record(orgId, userId, "ORGANIZATION_LOGO_UPDATED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ipAddress, Map.of("contentType", validated.contentType(), "bytes", validated.bytes().length));
        String role = organizationMemberRepository.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("OWNER");
        return tenantContextService.toOrgMap(org, role);
    }

    @Transactional(readOnly = true)
    public AvatarPayload getOrganizationLogo(UUID requesterId, String requesterRole, UUID orgId, String fileName) {
        if (organizationRepository == null || organizationMemberRepository == null) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "ORG_LOGO_SERVICE_UNAVAILABLE",
                    "Organization branding service is unavailable.");
        }
        boolean isMember = organizationMemberRepository.findByOrganizationIdAndUserId(orgId, requesterId)
                .map(m -> !"DEACTIVATED".equalsIgnoreCase(m.getMemberStatus()))
                .orElse(false);
        if (!isMember && !"ADMIN".equalsIgnoreCase(requesterRole)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "You do not have permission to view this organization logo.");
        }
        if (fileName == null || !fileName.matches("^[0-9a-fA-F-]+\\.(png|jpg|webp)$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORG_LOGO_KEY", "Logo identifier is invalid.");
        }
        if (!storageService.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "ORG_LOGO_STORAGE_NOT_CONFIGURED",
                    "Object storage is not configured for logo retrieval.");
        }
        OrganizationEntity org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORG_LOGO_NOT_FOUND", "Organization logo not found."));
        String expectedPath = ORG_LOGO_API_PREFIX + orgId + "/logo/" + fileName;
        if (!expectedPath.equals(org.getLogoUrl())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "ORG_LOGO_NOT_FOUND", "Organization logo not found.");
        }
        String objectKey = "org/" + orgId + "/branding/" + fileName;
        byte[] bytes = storageService.getOrgLogo(objectKey);
        return new AvatarPayload(bytes, mediaTypeForFileName(fileName), fileName);
    }

    @Transactional
    public Map<String, Object> deleteOrganizationLogo(UUID userId, String ipAddress) {
        if (organizationRepository == null || organizationMemberRepository == null || tenantContextService == null) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "ORG_LOGO_SERVICE_UNAVAILABLE",
                    "Organization branding service is unavailable.");
        }
        UUID orgId = tenantContextService.resolveAndBindOrganization(userId);
        tenantContextService.requireOrgAdminOrOwner(orgId, userId);

        OrganizationEntity org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        Optional<String> previousLogoKey = extractManagedOrgLogoKey(org.getLogoUrl());
        org.setLogoUrl(null);
        organizationRepository.save(org);

        if (previousLogoKey.isPresent() && storageService.isEnabled()) {
            try {
                storageService.deleteOrgLogo(previousLogoKey.get());
            } catch (ApiException ignored) {
            }
        }
        auditService.record(orgId, userId, "ORGANIZATION_LOGO_REMOVED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ipAddress, Map.of("removed", previousLogoKey.isPresent()));
        String role = organizationMemberRepository.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("OWNER");
        return tenantContextService.toOrgMap(org, role);
    }

    public static boolean isSelfManagedAvatarUrl(UUID userId, String avatarUrl) {
        if (avatarUrl == null || userId == null) {
            return false;
        }
        Matcher m = AVATAR_URL_PATTERN.matcher(avatarUrl);
        return m.matches() && userId.toString().equalsIgnoreCase(m.group(1));
    }

    public static boolean isAllowedPresetAvatarUrl(String avatarUrl) {
        return avatarUrl != null && ALLOWED_PRESET_AVATARS.contains(avatarUrl.trim());
    }

    public static boolean isSelfManagedOrgLogoUrl(UUID orgId, String logoUrl) {
        if (logoUrl == null || orgId == null) {
            return false;
        }
        Matcher m = ORG_LOGO_URL_PATTERN.matcher(logoUrl);
        return m.matches() && orgId.toString().equalsIgnoreCase(m.group(1));
    }

    public static Optional<String> extractManagedObjectKey(String avatarUrl) {
        if (avatarUrl == null) {
            return Optional.empty();
        }
        Matcher m = AVATAR_URL_PATTERN.matcher(avatarUrl.trim());
        if (!m.matches()) {
            return Optional.empty();
        }
        return Optional.of("users/" + m.group(1) + "/avatars/" + m.group(2));
    }

    public static Optional<String> extractManagedOrgLogoKey(String logoUrl) {
        if (logoUrl == null) {
            return Optional.empty();
        }
        Matcher m = ORG_LOGO_URL_PATTERN.matcher(logoUrl.trim());
        if (!m.matches()) {
            return Optional.empty();
        }
        return Optional.of("org/" + m.group(1) + "/branding/" + m.group(2));
    }

    private ValidatedImage validateImageFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_FILE_REQUIRED",
                    "Select a PNG, JPEG, or WEBP image up to 2 MB.");
        }
        if (file.getSize() > maxUploadBytes) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_FILE_TOO_LARGE",
                    "Image file exceeds the configured upload size limit.");
        }

        String declaredMime = Optional.ofNullable(file.getContentType())
                .map(m -> m.toLowerCase(Locale.ROOT).split(";")[0].trim())
                .orElse("");
        if (!ALLOWED_MIME_TYPES.contains(declaredMime)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AVATAR_TYPE",
                    "Only PNG, JPEG, and WEBP images are supported.");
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
        if (bytes.length == 0 || bytes.length > maxUploadBytes) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "AVATAR_FILE_TOO_LARGE",
                    "Image must be non-empty and within the size limit.");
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
