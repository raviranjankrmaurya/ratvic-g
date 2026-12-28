// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** Shared validation, sanitization, CSV, and webhook signature utilities for RATVIC CRM. */
public final class CrmSupport {

    private static final Pattern SCRIPT_TAG = Pattern.compile("(?is)<script[^>]*>.*?</script>");
    private static final Pattern DANGEROUS_TAG = Pattern.compile("(?is)<(iframe|object|embed|form|base)[^>]*>.*?</\\1>|<(iframe|object|embed|form|base)[^>]*/?>");
    private static final Pattern EVENT_HANDLER = Pattern.compile("(?i)\\son[a-z]+\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)");
    private static final Pattern JS_PROTO = Pattern.compile("(?i)(href|src)\\s*=\\s*([\"'])\\s*(javascript:|data:text/html)[^\"']*\\2");

    private CrmSupport() {}

    public static String str(Object value) {
        if (value == null) return "";
        String s = String.valueOf(value).trim();
        return "null".equalsIgnoreCase(s) ? "" : s;
    }

    public static String nullableStr(Object value) {
        String s = str(value);
        return s.isEmpty() ? null : s;
    }

    public static BigDecimal decimal(Object value, BigDecimal fallback) {
        String s = str(value);
        if (s.isEmpty()) return fallback;
        try {
            return new BigDecimal(s.replace(",", ""));
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    public static Integer integer(Object value, Integer fallback) {
        String s = str(value);
        if (s.isEmpty()) return fallback;
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    public static Instant instant(Object value) {
        String s = str(value);
        if (s.isEmpty()) return null;
        try {
            return Instant.parse(s);
        } catch (Exception ex) {
            try {
                return LocalDate.parse(s).atStartOfDay().toInstant(java.time.ZoneOffset.UTC);
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    public static LocalDate localDate(Object value) {
        String s = str(value);
        if (s.isEmpty()) return null;
        try {
            return LocalDate.parse(s.length() > 10 ? s.substring(0, 10) : s);
        } catch (Exception ex) {
            return null;
        }
    }

    public static UUID uuid(Object value) {
        String s = str(value);
        if (s.isEmpty()) return null;
        try {
            return UUID.fromString(s);
        } catch (Exception ex) {
            return null;
        }
    }

    public static String sanitizeEmailHtml(String rawHtml) {
        if (rawHtml == null) return "";
        String cleaned = SCRIPT_TAG.matcher(rawHtml).replaceAll("");
        cleaned = DANGEROUS_TAG.matcher(cleaned).replaceAll("");
        cleaned = EVENT_HANDLER.matcher(cleaned).replaceAll("");
        cleaned = JS_PROTO.matcher(cleaned).replaceAll("$1=$2#$2");
        return cleaned;
    }

    public static String csvCell(Object val) {
        String s = val == null ? "" : String.valueOf(val);
        String trimmed = s.trim();
        // Mitigate CSV/spreadsheet formula injection including leading tab, CR, or whitespace bypasses
        if (!s.isEmpty() && (s.startsWith("\t") || s.startsWith("\r")
                || s.startsWith("=") || s.startsWith("+") || s.startsWith("-") || s.startsWith("@")
                || trimmed.startsWith("=") || trimmed.startsWith("+") || trimmed.startsWith("-") || trimmed.startsWith("@"))) {
            s = "'" + s;
        }
        if (s.contains(",") || s.contains("\"") || s.contains("\n") || s.contains("\r")) {
            return "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }

    public static List<String[]> parseCsvRows(String csv) {
        List<String[]> rows = new ArrayList<>();
        if (csv == null || csv.isBlank()) return rows;
        String[] lines = csv.replace("\r\n", "\n").replace('\r', '\n').split("\n");
        for (String line : lines) {
            if (line.trim().isEmpty()) continue;
            List<String> cols = new ArrayList<>();
            StringBuilder cur = new StringBuilder();
            boolean inQuotes = false;
            for (int i = 0; i < line.length(); i++) {
                char ch = line.charAt(i);
                if (ch == '"') {
                    if (inQuotes && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                        cur.append('"');
                        i++;
                    } else {
                        inQuotes = !inQuotes;
                    }
                } else if (ch == ',' && !inQuotes) {
                    cols.add(cur.toString().trim());
                    cur.setLength(0);
                } else {
                    cur.append(ch);
                }
            }
            cols.add(cur.toString().trim());
            rows.add(cols.toArray(String[]::new));
        }
        return rows;
    }

    /** Verifies Resend / Svix HMAC-SHA256 webhook signatures strictly fail-closed. */
    public static boolean verifySvixSignature(
            String secret,
            String svixId,
            String svixTimestamp,
            String svixSignatureHeader,
            String rawPayload) {
        if (secret == null || secret.isBlank()) {
            return false;
        }
        if (svixId == null || svixId.isBlank()
                || svixTimestamp == null || svixTimestamp.isBlank()
                || svixSignatureHeader == null || svixSignatureHeader.isBlank()
                || rawPayload == null) {
            return false;
        }
        try {
            long ts = Long.parseLong(svixTimestamp.trim());
            long now = Instant.now().getEpochSecond();
            if (Math.abs(now - ts) > 300) {
                return false;
            }
            String cleanSecret = secret.startsWith("whsec_") ? secret.substring(6) : secret;
            byte[] keyBytes = Base64.getDecoder().decode(cleanSecret);
            String signedContent = svixId + "." + svixTimestamp + "." + rawPayload;
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(keyBytes, "HmacSHA256"));
            String expected = Base64.getEncoder().encodeToString(mac.doFinal(signedContent.getBytes(StandardCharsets.UTF_8)));

            for (String token : svixSignatureHeader.split(" ")) {
                String[] parts = token.split(",", 2);
                if (parts.length == 2 && "v1".equals(parts[0])) {
                    if (MessageDigest.isEqual(
                            expected.getBytes(StandardCharsets.UTF_8),
                            parts[1].trim().getBytes(StandardCharsets.UTF_8))) {
                        return true;
                    }
                }
            }
            return false;
        } catch (Exception ex) {
            return false;
        }
    }
}
