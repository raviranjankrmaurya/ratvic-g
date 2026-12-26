// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.web.exception.ApiException;
import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Request;
import software.amazon.awssdk.services.s3.model.S3Object;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;

@Service
public class NeonObjectStorageService {
    private final String endpoint, region, bucket, accessKeyId, secretAccessKey;
    private final S3Client suppliedClient;

    @Autowired
    public NeonObjectStorageService(
            @Value("${NEON_OBJECT_STORAGE_ENDPOINT:}") String endpoint,
            @Value("${NEON_OBJECT_STORAGE_REGION:}") String region,
            @Value("${NEON_OBJECT_STORAGE_BUCKET:}") String bucket,
            @Value("${NEON_OBJECT_STORAGE_ACCESS_KEY:}") String accessKeyId,
            @Value("${NEON_OBJECT_STORAGE_SECRET_KEY:}") String secretAccessKey) {
        this(endpoint, region, bucket, accessKeyId, secretAccessKey, null);
    }

    public NeonObjectStorageService(
            String endpoint, String region, String bucket, String accessKeyId, String secretAccessKey,
            S3Client suppliedClient) {
        this.endpoint=clean(endpoint); this.region=clean(region); this.bucket=clean(bucket);
        this.accessKeyId=clean(accessKeyId); this.secretAccessKey=clean(secretAccessKey);
        this.suppliedClient = suppliedClient;
    }

    public boolean isEnabled() {
        return !endpoint.isBlank() && !region.isBlank() && !bucket.isBlank()
                && !accessKeyId.isBlank() && !secretAccessKey.isBlank();
    }

    public void put(String key, byte[] bytes, String contentType) {
        validateDocumentKey(key);
        putObjectInternal(key, bytes, contentType, "DOCUMENT_STORAGE_WRITE_FAILED",
                "Document storage is temporarily unavailable. The upload was not completed.");
    }

    public byte[] get(String key) {
        validateDocumentKey(key);
        return getObjectInternal(key, "DOCUMENT_STORAGE_READ_FAILED",
                "The stored document could not be retrieved. Please retry later.");
    }

    public void putAvatar(String key, byte[] bytes, String contentType) {
        validateAvatarKey(key);
        putObjectInternal(key, bytes, contentType, "AVATAR_STORAGE_WRITE_FAILED",
                "Avatar storage is temporarily unavailable. The upload was not completed.");
    }

    public byte[] getAvatar(String key) {
        validateAvatarKey(key);
        return getObjectInternal(key, "AVATAR_STORAGE_READ_FAILED",
                "The stored avatar could not be retrieved. Please retry later.");
    }

    public void deleteAvatar(String key) {
        validateAvatarKey(key);
        deleteObjectInternal(key, "AVATAR_STORAGE_DELETE_FAILED",
                "The stored avatar could not be permanently removed.");
    }

    public void putOrgLogo(String key, byte[] bytes, String contentType) {
        validateOrgLogoKey(key);
        putObjectInternal(key, bytes, contentType, "ORG_LOGO_STORAGE_WRITE_FAILED",
                "Organization logo storage is temporarily unavailable.");
    }

    public byte[] getOrgLogo(String key) {
        validateOrgLogoKey(key);
        return getObjectInternal(key, "ORG_LOGO_STORAGE_READ_FAILED",
                "The stored organization logo could not be retrieved.");
    }

    public void deleteOrgLogo(String key) {
        validateOrgLogoKey(key);
        deleteObjectInternal(key, "ORG_LOGO_STORAGE_DELETE_FAILED",
                "The stored organization logo could not be permanently removed.");
    }

    private void putObjectInternal(String key, byte[] bytes, String contentType, String errorCode, String errorMessage) {
        requireConfigured();
        S3Client client = client();
        try {
            client.putObject(PutObjectRequest.builder().bucket(bucket).key(key).contentType(contentType)
                    .contentLength((long) bytes.length).build(), RequestBody.fromBytes(bytes));
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, errorCode, errorMessage);
        } finally {
            closeOwnedClient(client);
        }
    }

    private byte[] getObjectInternal(String key, String errorCode, String errorMessage) {
        requireConfigured();
        S3Client client = client();
        try {
            ResponseBytes<GetObjectResponse> response = client.getObjectAsBytes(
                    GetObjectRequest.builder().bucket(bucket).key(key).build());
            return response.asByteArray();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, errorCode, errorMessage);
        } finally {
            closeOwnedClient(client);
        }
    }

    private void deleteObjectInternal(String key, String errorCode, String errorMessage) {
        requireConfigured();
        S3Client client = client();
        try {
            client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, errorCode, errorMessage);
        } finally {
            closeOwnedClient(client);
        }
    }

    public record StoredObjectCandidate(String key, Instant lastModified) {}

    public List<StoredObjectCandidate> listDocumentObjectsOlderThan(Instant cutoff) {
        requireConfigured();
        List<StoredObjectCandidate> candidates = new ArrayList<>();
        S3Client client = client();
        try {
            for (var page : client.listObjectsV2Paginator(ListObjectsV2Request.builder()
                    .bucket(bucket).prefix("org/").build())) {
                for (S3Object object : page.contents()) {
                    if (object.key() != null && isValidDocumentKey(object.key())
                            && object.lastModified() != null && object.lastModified().isBefore(cutoff)) {
                        candidates.add(new StoredObjectCandidate(object.key(), object.lastModified()));
                    }
                }
            }
            return candidates;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "DOCUMENT_STORAGE_LIST_FAILED",
                    "Document storage reconciliation is temporarily unavailable.");
        } finally {
            closeOwnedClient(client);
        }
    }

    public void delete(String key) {
        requireConfigured();
        validateDocumentKey(key);
        S3Client client = client();
        try {
            client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key).build());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY,"DOCUMENT_STORAGE_DELETE_FAILED",
                    "The stored document could not be permanently purged. Retry later.");
        } finally {
            closeOwnedClient(client);
        }
    }

    private S3Client client() {
        if (suppliedClient != null) return suppliedClient;
        return S3Client.builder().endpointOverride(URI.create(endpoint)).region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKeyId,secretAccessKey)))
                .serviceConfiguration(b -> b.pathStyleAccessEnabled(true))
                .httpClientBuilder(UrlConnectionHttpClient.builder()).build();
    }

    private void closeOwnedClient(S3Client client) {
        if (suppliedClient == null) client.close();
    }

    private void validateDocumentKey(String key) {
        if (!isValidDocumentKey(key)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DOCUMENT_STORAGE_KEY",
                    "The document storage key is invalid.");
        }
    }

    private void validateAvatarKey(String key) {
        if (!isValidAvatarKey(key)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR_STORAGE_KEY",
                    "The avatar storage key is invalid.");
        }
    }

    private void validateOrgLogoKey(String key) {
        if (!isValidOrgLogoKey(key)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORG_LOGO_STORAGE_KEY",
                    "The organization logo storage key is invalid.");
        }
    }

    private boolean isValidDocumentKey(String key) {
        return key != null && key.matches("org/[0-9a-fA-F-]{36}/files/[A-Za-z0-9._-]+")
                && !key.contains("..");
    }

    private boolean isValidAvatarKey(String key) {
        return key != null && key.matches("users/[0-9a-fA-F-]{36}/avatars/[0-9a-fA-F-]+\\.(png|jpg|webp)")
                && !key.contains("..");
    }

    private boolean isValidOrgLogoKey(String key) {
        return key != null && key.matches("org/[0-9a-fA-F-]{36}/branding/[0-9a-fA-F-]+\\.(png|jpg|webp)")
                && !key.contains("..");
    }

    private void requireConfigured() {
        if (!isEnabled()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"DOCUMENT_STORAGE_NOT_CONFIGURED",
                "Neon Object Storage is not configured for this environment.");
    }

    private static String clean(String value) { return Optional.ofNullable(value).orElse("").trim(); }
}
