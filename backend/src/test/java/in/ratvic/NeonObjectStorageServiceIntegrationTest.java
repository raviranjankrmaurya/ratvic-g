package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;

import in.ratvic.service.NeonObjectStorageService;
import java.util.UUID;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;

/**
 * Opt-in private-bucket smoke test. It runs only when real Neon Object Storage
 * credentials are supplied to the test process; CI without credentials reports
 * this integration as skipped rather than claiming a live verification.
 */
class NeonObjectStorageServiceIntegrationTest {

    @Test
    void privateBucketSupportsPutGetAndDeleteWhenCredentialsAreConfigured() {
        String endpoint = System.getenv("NEON_OBJECT_STORAGE_ENDPOINT");
        String region = System.getenv("NEON_OBJECT_STORAGE_REGION");
        String bucket = System.getenv("NEON_OBJECT_STORAGE_BUCKET");
        String accessKey = System.getenv("NEON_OBJECT_STORAGE_ACCESS_KEY");
        String secretKey = System.getenv("NEON_OBJECT_STORAGE_SECRET_KEY");

        Assumptions.assumeTrue(endpoint != null && !endpoint.isBlank()
                        && region != null && !region.isBlank()
                        && bucket != null && !bucket.isBlank()
                        && accessKey != null && !accessKey.isBlank()
                        && secretKey != null && !secretKey.isBlank(),
                "Real Neon Object Storage credentials are not configured; live bucket test skipped.");

        NeonObjectStorageService storage = new NeonObjectStorageService(
                endpoint, region, bucket, accessKey, secretKey);
        String key = "org/" + UUID.randomUUID() + "/files/" + UUID.randomUUID() + "-storage-smoke.pdf";
        byte[] payload = "%PDF-1.4\\nRATVIC private bucket integration test".getBytes(java.nio.charset.StandardCharsets.UTF_8);

        try {
            storage.put(key, payload, "application/pdf");
            assertThat(storage.get(key)).containsExactly(payload);
        } finally {
            storage.delete(key);
        }
    }
}
