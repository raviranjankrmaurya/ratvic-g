// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.web.exception.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Dedicated AES-256-GCM cryptography service for RFC 6238 TOTP secrets.
 * Requires RATVIC_TOTP_ENCRYPTION_KEY (Base64-encoded 32 bytes / 256 bits) and never falls back to AI BYOK keys.
 * Envelopes use v2.<keyId>.<nonceB64>.<ctB64> with AAD binding (userId + purpose), while supporting
 * explicit previous keys and legacy v1.<nonceB64>.<ctB64> decryption for zero-downtime key rotation.
 */
@Service
public class TotpCryptoService {

    private static final String V2_PREFIX = "v2";
    private static final String V1_PREFIX = "v1";
    private static final int NONCE_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final String activeKeyId;
    private final String activeKeyRaw;
    private final Map<String, byte[]> previousKeyedSecrets;
    private final List<byte[]> legacyUnkeyedSecrets;
    private final SecureRandom random = new SecureRandom();

    @Autowired
    public TotpCryptoService(RatvicProperties properties) {
        this(
                properties != null && properties.getAuth() != null
                        ? properties.getAuth().getTotpEncryptionKey()
                        : "",
                properties != null && properties.getAuth() != null
                        ? properties.getAuth().getTotpEncryptionKeyId()
                        : "k1",
                properties != null && properties.getAuth() != null
                        ? properties.getAuth().getTotpPreviousEncryptionKeys()
                        : "");
    }

    public TotpCryptoService(String activeKeySpec, String defaultKeyId, String previousKeySpecs) {
        String sanitizedDefaultId = sanitizeKeyId(defaultKeyId, "k1");
        ParsedKeySpec parsedActive = parseActiveSpec(activeKeySpec, sanitizedDefaultId);
        this.activeKeyId = parsedActive.keyId();
        this.activeKeyRaw = parsedActive.base64Key();

        Map<String, byte[]> keyed = new LinkedHashMap<>();
        List<byte[]> unkeyed = new ArrayList<>();
        if (StringUtils.hasText(previousKeySpecs)) {
            for (String token : previousKeySpecs.split(",")) {
                String trimmed = token.trim();
                if (!StringUtils.hasText(trimmed)) {
                    continue;
                }
                int colon = trimmed.indexOf(':');
                if (colon > 0 && colon < trimmed.length() - 1) {
                    String prevId = sanitizeKeyId(trimmed.substring(0, colon), null);
                    String prevB64 = trimmed.substring(colon + 1).trim();
                    byte[] prevBytes = decodeExact32Bytes(prevB64, "RATVIC_TOTP_PREVIOUS_ENCRYPTION_KEYS");
                    keyed.put(prevId, prevBytes);
                    unkeyed.add(prevBytes);
                } else {
                    unkeyed.add(decodeExact32Bytes(trimmed, "RATVIC_TOTP_PREVIOUS_ENCRYPTION_KEYS"));
                }
            }
        }
        this.previousKeyedSecrets = Map.copyOf(keyed);
        this.legacyUnkeyedSecrets = List.copyOf(unkeyed);
    }

    public String getActiveKeyId() {
        return activeKeyId;
    }

    public String encrypt(UUID userId, String purpose, String plaintextSecret) {
        if (userId == null || !StringUtils.hasText(purpose) || !StringUtils.hasText(plaintextSecret)) {
            throw new IllegalArgumentException("User ID, purpose, and TOTP secret are required for encryption.");
        }
        byte[] key = activeMasterKeyBytes();
        byte[] nonce = new byte[NONCE_BYTES];
        random.nextBytes(nonce);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG_BITS, nonce));
            cipher.updateAAD(aadBytes(userId, purpose));
            byte[] ciphertext = cipher.doFinal(plaintextSecret.getBytes(StandardCharsets.UTF_8));
            return V2_PREFIX + "." + activeKeyId + "."
                    + Base64.getEncoder().encodeToString(nonce) + "."
                    + Base64.getEncoder().encodeToString(ciphertext);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_ENCRYPTION_FAILED",
                    "Unable to encrypt two-factor secret.");
        } finally {
            Arrays.fill(key, (byte) 0);
        }
    }

    public String decrypt(UUID userId, String purpose, String envelope) {
        if (userId == null || !StringUtils.hasText(purpose) || !StringUtils.hasText(envelope)) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                    "Stored two-factor secret is missing or invalid.");
        }
        if (envelope.startsWith(V2_PREFIX + ".")) {
            return decryptV2(userId, purpose, envelope);
        }
        if (envelope.startsWith(V1_PREFIX + ".")) {
            return decryptLegacyV1(envelope);
        }
        throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                "Unsupported two-factor ciphertext envelope.");
    }

    public boolean needsReencryption(String envelope) {
        if (!StringUtils.hasText(envelope)) {
            return false;
        }
        if (envelope.startsWith(V1_PREFIX + ".")) {
            return true;
        }
        if (!envelope.startsWith(V2_PREFIX + ".")) {
            return true;
        }
        String[] parts = envelope.split("\\.", 4);
        return parts.length != 4 || !activeKeyId.equals(parts[1]);
    }

    public String reencryptIfNeeded(UUID userId, String purpose, String envelope) {
        if (!needsReencryption(envelope)) {
            return null;
        }
        String plaintext = decrypt(userId, purpose, envelope);
        return encrypt(userId, purpose, plaintext);
    }

    private String decryptV2(UUID userId, String purpose, String envelope) {
        String[] parts = envelope.split("\\.", 4);
        if (parts.length != 4) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                    "Malformed versioned TOTP secret envelope.");
        }
        String envelopeKeyId = parts[1];
        byte[] nonce;
        byte[] ciphertext;
        try {
            nonce = Base64.getDecoder().decode(parts[2]);
            ciphertext = Base64.getDecoder().decode(parts[3]);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                    "Corrupted Base64 encoding in TOTP secret envelope.");
        }

        byte[] aad = aadBytes(userId, purpose);
        if (activeKeyId.equals(envelopeKeyId)) {
            byte[] key = activeMasterKeyBytes();
            try {
                return decryptGcm(key, nonce, ciphertext, aad);
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                        "Stored two-factor secret cannot be decrypted with the active RATVIC_TOTP_ENCRYPTION_KEY.");
            } finally {
                Arrays.fill(key, (byte) 0);
            }
        }

        byte[] prevKey = previousKeyedSecrets.get(envelopeKeyId);
        if (prevKey != null) {
            byte[] copy = Arrays.copyOf(prevKey, prevKey.length);
            try {
                return decryptGcm(copy, nonce, ciphertext, aad);
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                        "Stored two-factor secret cannot be decrypted with the matching rotation key.");
            } finally {
                Arrays.fill(copy, (byte) 0);
            }
        }

        // Reject missing/unknown key ID explicitly
        activeMasterKeyBytes(); // Ensures NOT_CONFIGURED error is surfaced cleanly if missing
        throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_KEY_MISSING",
                "Required TOTP rotation key ID '" + envelopeKeyId + "' is not configured.");
    }

    private String decryptLegacyV1(String envelope) {
        String[] parts = envelope.split("\\.", 3);
        if (parts.length != 3) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                    "Malformed legacy v1 TOTP secret envelope.");
        }
        byte[] nonce;
        byte[] ciphertext;
        try {
            nonce = Base64.getDecoder().decode(parts[1]);
            ciphertext = Base64.getDecoder().decode(parts[2]);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                    "Corrupted Base64 encoding in legacy TOTP envelope.");
        }

        // Try active key first (for in-place key upgrade v1 -> v2), then configured previous keys
        if (StringUtils.hasText(activeKeyRaw)) {
            byte[] active = activeMasterKeyBytes();
            try {
                return decryptGcm(active, nonce, ciphertext, null);
            } catch (Exception ignored) {
                // Fall through to legacy rotation keys
            } finally {
                Arrays.fill(active, (byte) 0);
            }
        }

        for (byte[] candidate : legacyUnkeyedSecrets) {
            byte[] copy = Arrays.copyOf(candidate, candidate.length);
            try {
                return decryptGcm(copy, nonce, ciphertext, null);
            } catch (Exception ignored) {
                // Try next previous key
            } finally {
                Arrays.fill(copy, (byte) 0);
            }
        }

        if (!StringUtils.hasText(activeKeyRaw) && legacyUnkeyedSecrets.isEmpty()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_ENCRYPTION_NOT_CONFIGURED",
                    "Two-factor encryption is disabled until RATVIC_TOTP_ENCRYPTION_KEY (Base64-encoded 32-byte key) is configured.");
        }

        throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "TOTP_DECRYPTION_FAILED",
                "Legacy v1 two-factor secret cannot be decrypted. Configure the previous key in RATVIC_TOTP_PREVIOUS_ENCRYPTION_KEYS.");
    }

    private static String decryptGcm(byte[] key, byte[] nonce, byte[] ciphertext, byte[] aad) throws Exception {
        if (nonce.length != NONCE_BYTES) {
            throw new IllegalArgumentException("Invalid GCM nonce length");
        }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG_BITS, nonce));
        if (aad != null) {
            cipher.updateAAD(aad);
        }
        return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
    }

    private byte[] activeMasterKeyBytes() {
        if (!StringUtils.hasText(activeKeyRaw)) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_ENCRYPTION_NOT_CONFIGURED",
                    "Two-factor encryption is disabled until RATVIC_TOTP_ENCRYPTION_KEY (Base64-encoded 32-byte key) is configured.");
        }
        return decodeExact32Bytes(activeKeyRaw, "RATVIC_TOTP_ENCRYPTION_KEY");
    }

    private static byte[] aadBytes(UUID userId, String purpose) {
        return ("ratvic-totp:" + userId + ":" + purpose).getBytes(StandardCharsets.UTF_8);
    }

    private static ParsedKeySpec parseActiveSpec(String rawSpec, String defaultId) {
        if (!StringUtils.hasText(rawSpec)) {
            return new ParsedKeySpec(defaultId, "");
        }
        String trimmed = rawSpec.trim();
        int colon = trimmed.indexOf(':');
        if (colon > 0 && colon < trimmed.length() - 1) {
            return new ParsedKeySpec(
                    sanitizeKeyId(trimmed.substring(0, colon), defaultId),
                    trimmed.substring(colon + 1).trim());
        }
        return new ParsedKeySpec(defaultId, trimmed);
    }

    private static String sanitizeKeyId(String rawId, String fallback) {
        if (!StringUtils.hasText(rawId)) {
            if (fallback != null) return fallback;
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_ENCRYPTION_KEY_INVALID",
                    "TOTP encryption key identifier must not be blank.");
        }
        String clean = rawId.trim();
        if (!clean.matches("^[a-zA-Z0-9_-]{1,24}$")) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_ENCRYPTION_KEY_INVALID",
                    "TOTP encryption key identifier must match [a-zA-Z0-9_-]{1,24}.");
        }
        return clean;
    }

    private static byte[] decodeExact32Bytes(String base64, String envVarName) {
        try {
            byte[] decoded = Base64.getDecoder().decode(base64);
            if (decoded.length != 32) {
                Arrays.fill(decoded, (byte) 0);
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_ENCRYPTION_KEY_INVALID",
                        envVarName + " must decode from Base64 to exactly 32 bytes (256 bits).");
            }
            return decoded;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TOTP_ENCRYPTION_KEY_INVALID",
                    envVarName + " is not valid Base64.");
        }
    }

    private record ParsedKeySpec(String keyId, String base64Key) {}
}
