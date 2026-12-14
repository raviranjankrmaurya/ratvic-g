package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.ratvic.service.AiCredentialCryptoService;
import in.ratvic.web.exception.ApiException;
import java.util.Base64;
import org.junit.jupiter.api.Test;

class AiCredentialCryptoServiceTest {

    private final String masterKey = Base64.getEncoder().encodeToString(new byte[32]);

    @Test
    void encryptsAndDecryptsCredentialWithoutStoringPlaintext() {
        AiCredentialCryptoService crypto = new AiCredentialCryptoService(masterKey);
        String secret = "provider-secret-value-123";
        String envelope = crypto.encrypt(secret);

        assertThat(envelope).startsWith("v1.");
        assertThat(envelope).doesNotContain(secret);
        assertThat(crypto.decrypt(envelope)).isEqualTo(secret);
    }

    @Test
    void usesDifferentNonceForEachEncryption() {
        AiCredentialCryptoService crypto = new AiCredentialCryptoService(masterKey);
        String first = crypto.encrypt("same-provider-secret");
        String second = crypto.encrypt("same-provider-secret");

        assertThat(first).isNotEqualTo(second);
    }

    @Test
    void refusesToEncryptWhenMasterKeyIsMissing() {
        AiCredentialCryptoService crypto = new AiCredentialCryptoService("");
        assertThatThrownBy(() -> crypto.encrypt("provider-secret-value"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("RATVIC_CREDENTIAL_ENCRYPTION_KEY");
    }

    @Test
    void rejectsTamperedCiphertext() {
        AiCredentialCryptoService crypto = new AiCredentialCryptoService(masterKey);
        String envelope = crypto.encrypt("provider-secret-value");
        String tampered = envelope.substring(0, envelope.length() - 2) + "AA";

        assertThatThrownBy(() -> crypto.decrypt(tampered))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("cannot be decrypted");
    }
}
