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

    @Test
    void privateObjectPutGetAndDeleteUseConfiguredBucketAndExactKey() {
        S3Client client = mock(S3Client.class);
        byte[] payload = "%PDF-1.4 RATVIC".getBytes(StandardCharsets.UTF_8);
        when(client.getObjectAsBytes(any(GetObjectRequest.class)))
                .thenReturn(ResponseBytes.fromByteArray(GetObjectResponse.builder().build(), payload));
        NeonObjectStorageService storage = new NeonObjectStorageService(
                "https://storage.example.test", "us-east-1", "private-ratvic-documents",
                "access-key", "secret-key", client);

        storage.put("org/11111111-1111-1111-1111-111111111111/files/test.pdf", payload, "application/pdf");
        assertThat(storage.get("org/11111111-1111-1111-1111-111111111111/files/test.pdf"))
                .containsExactly(payload);
        storage.delete("org/11111111-1111-1111-1111-111111111111/files/test.pdf");

        verify(client).putObject(any(PutObjectRequest.class), any(software.amazon.awssdk.core.sync.RequestBody.class));
        verify(client).getObjectAsBytes(any(GetObjectRequest.class));
        verify(client).deleteObject(any(DeleteObjectRequest.class));
    }

    @Test
    void storageCredentialsAreRequiredBeforeAnyRequest() {
        S3Client client = mock(S3Client.class);
        NeonObjectStorageService storage = new NeonObjectStorageService(
                "https://storage.example.test", "us-east-1", "private-ratvic-documents",
                "", "", client);

        org.assertj.core.api.Assertions.assertThatThrownBy(
                () -> storage.put("org/11111111-1111-1111-1111-111111111111/files/test.pdf",
                        new byte[] {1}, "application/pdf"))
                .isInstanceOf(in.ratvic.web.exception.ApiException.class);
        verifyNoInteractions(client);
    }
}
