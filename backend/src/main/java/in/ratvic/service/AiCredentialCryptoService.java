// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.web.exception.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class AiCredentialCryptoService {
    private static final String PREFIX = "v1";
    private static final int NONCE_BYTES = 12;
    private static final int TAG_BITS = 128;
    private final String encodedMasterKey;
    private final SecureRandom random = new SecureRandom();

    public AiCredentialCryptoService(@Value("${ratvic.ai.credential-encryption-key:}") String encodedMasterKey) {
        this.encodedMasterKey = encodedMasterKey == null ? "" : encodedMasterKey.trim();
    }

    public String encrypt(String plaintext) {
        byte[] key = masterKey();
        byte[] nonce = new byte[NONCE_BYTES];
        random.nextBytes(nonce);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG_BITS, nonce));
            byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            return PREFIX + "." + Base64.getEncoder().encodeToString(nonce) + "."
                    + Base64.getEncoder().encodeToString(ciphertext);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "CREDENTIAL_ENCRYPTION_FAILED",
                    "Unable to securely store the provider credential.");
        } finally {
            Arrays.fill(key, (byte) 0);
        }
    }

    public String decrypt(String envelope) {
        byte[] key = masterKey();
        try {
            String[] parts = envelope.split("\\.", 3);
            if (parts.length != 3 || !PREFIX.equals(parts[0])) throw new IllegalArgumentException("Unsupported envelope");
            byte[] nonce = Base64.getDecoder().decode(parts[1]);
            byte[] ciphertext = Base64.getDecoder().decode(parts[2]);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG_BITS, nonce));
            return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "CREDENTIAL_DECRYPTION_FAILED",
                    "Stored provider credential cannot be decrypted. Check encryption-key configuration.");
        } finally {
            Arrays.fill(key, (byte) 0);
        }
    }

    public String fingerprint(String secret) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest).substring(0, 12);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    private byte[] masterKey() {
        try {
            byte[] key = Base64.getDecoder().decode(encodedMasterKey);
            if (key.length != 32) throw new IllegalArgumentException("Expected 32 bytes");
            return key;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "CREDENTIAL_ENCRYPTION_NOT_CONFIGURED",
                    "BYOK credential storage is disabled until RATVIC_CREDENTIAL_ENCRYPTION_KEY is configured.");
        }
    }
}
