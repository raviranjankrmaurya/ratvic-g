package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import in.ratvic.service.NeonObjectStorageService;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

class NeonObjectStorageServiceTest {

    private static final String VALID_KEY =
            "org/11111111-1111-1111-1111-111111111111/files/test.pdf";

    @Test
    void privateObjectPutGetAndDeleteUseConfiguredBucketAndExactKeyWithoutClosingInjectedClient() {
        S3Client client = mock(S3Client.class);
        byte[] payload = "%PDF-1.4 RATVIC".getBytes(StandardCharsets.UTF_8);
        when(client.getObjectAsBytes(any(GetObjectRequest.class)))
                .thenReturn(ResponseBytes.fromByteArray(GetObjectResponse.builder().build(), payload));
        NeonObjectStorageService storage = new NeonObjectStorageService(
                "https://storage.example.test", "us-east-1", "private-ratvic-documents",
                "access-key", "secret-key", client);

        storage.put(VALID_KEY, payload, "application/pdf");
        assertThat(storage.get(VALID_KEY)).containsExactly(payload);
        storage.delete(VALID_KEY);

        verify(client).putObject(any(PutObjectRequest.class), any(software.amazon.awssdk.core.sync.RequestBody.class));
        verify(client).getObjectAsBytes(any(GetObjectRequest.class));
        verify(client).deleteObject(any(DeleteObjectRequest.class));
        verify(client, never()).close();
    }

    @Test
    void rejectsKeysOutsideGeneratedTenantDocumentPrefixBeforeAnyRequest() {
        S3Client client = mock(S3Client.class);
        NeonObjectStorageService storage = new NeonObjectStorageService(
                "https://storage.example.test", "us-east-1", "private-ratvic-documents",
                "access-key", "secret-key", client);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> storage.get("../other-tenant/secret.pdf"))
                .isInstanceOf(in.ratvic.web.exception.ApiException.class);
        verifyNoInteractions(client);
    }

    @Test
    void storageCredentialsAreRequiredBeforeAnyRequest() {
        S3Client client = mock(S3Client.class);
        NeonObjectStorageService storage = new NeonObjectStorageService(
                "https://storage.example.test", "us-east-1", "private-ratvic-documents",
                "", "", client);

        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> storage.put(VALID_KEY, new byte[] {1}, "application/pdf"))
                .isInstanceOf(in.ratvic.web.exception.ApiException.class);
        verifyNoInteractions(client);
    }

    @Test
    void avatarPutGetDeleteValidatePrefixAndRejectTraversal() {
        S3Client client = mock(S3Client.class);
        String avatarKey = "users/11111111-1111-1111-1111-111111111111/avatars/22222222-2222-2222-2222-222222222222.png";
        byte[] png = new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
        when(client.getObjectAsBytes(any(GetObjectRequest.class)))
                .thenReturn(ResponseBytes.fromByteArray(GetObjectResponse.builder().build(), png));
        NeonObjectStorageService storage = new NeonObjectStorageService(
                "https://storage.example.test", "us-east-1", "private-ratvic-documents",
                "access-key", "secret-key", client);

        storage.putAvatar(avatarKey, png, "image/png");
        assertThat(storage.getAvatar(avatarKey)).containsExactly(png);
        storage.deleteAvatar(avatarKey);

        verify(client).putObject(any(PutObjectRequest.class), any(software.amazon.awssdk.core.sync.RequestBody.class));
        verify(client).getObjectAsBytes(any(GetObjectRequest.class));
        verify(client).deleteObject(any(DeleteObjectRequest.class));

        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> storage.putAvatar("users/11111111-1111-1111-1111-111111111111/avatars/../evil.svg", png, "image/svg+xml"))
                .isInstanceOf(in.ratvic.web.exception.ApiException.class);
        verifyNoMoreInteractions(client);
    }
}
