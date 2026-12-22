// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import in.ratvic.config.RatvicProperties;
import in.ratvic.web.exception.ApiException;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.StringReader;
import java.net.IDN;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;
import javax.naming.CommunicationException;
import javax.naming.NameNotFoundException;
import javax.naming.NamingEnumeration;
import javax.naming.NamingException;
import javax.naming.ServiceUnavailableException;
import javax.naming.directory.Attribute;
import javax.naming.directory.Attributes;
import javax.naming.directory.DirContext;
import javax.naming.directory.InitialDirContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

/**
 * Centralized email syntax, domain normalization, disposable-provider blocklist,
 * scheduled dataset updater, optional reputation API, and MX validation service.
 */
@Service
public class EmailDomainSecurityService {

    private static final Logger log = LoggerFactory.getLogger(EmailDomainSecurityService.class);

    public static final String ALLOWLIST_CONFIG_KEY = "disposable_email_domain_allowlist";
    public static final String LAST_REFRESHED_AT_CONFIG_KEY = "disposable_blocklist_last_refreshed_at";
    public static final String LAST_REFRESH_STATUS_CONFIG_KEY = "disposable_blocklist_last_refresh_status";
    public static final String DISPOSABLE_EMAIL_MESSAGE =
            "We don't accept temporary or disposable email addresses. Please use a permanent email address to create your RATVIC account.";

    private static final int MIN_REFRESH_DOMAINS = 100;
    private static final int MAX_BLOCKLIST_LINES = 250_000;
    private static final int MAX_BLOCKLIST_BYTES = 2 * 1024 * 1024;

    private static final Pattern STRICT_EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9.-]+\\.[A-Za-z]{2,63}$");

    private static final Pattern DOMAIN_PATTERN =
            Pattern.compile("^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}$");

    /**
     * Legitimate personal/enterprise providers and established privacy-forwarding relays
     * that must never be falsely classified as disposable even if upstream lists drift.
     */
    private static final Set<String> PROTECTED_DOMAINS = Set.of(
            "gmail.com", "googlemail.com",
            "outlook.com", "hotmail.com", "live.com", "msn.com", "office365.com",
            "yahoo.com", "ymail.com", "rocketmail.com",
            "icloud.com", "me.com", "mac.com",
            "proton.me", "protonmail.com", "protonmail.ch", "pm.me",
            "zoho.com", "zohomail.com", "zohomail.in",
            "fastmail.com", "fastmail.fm",
            "tutanota.com", "tuta.com",
            "gmx.com", "gmx.net", "aol.com",
            "privaterelay.appleid.com",
            "mozmail.com", "relay.firefox.com",
            "duck.com",
            "simplelogin.com", "simplelogin.co", "slmail.me",
            "anonaddy.com", "anonaddy.me", "addy.io"
    );

    public interface MxLookupStrategy {
        MxStatus checkDomain(String asciiDomain);
    }

    public interface EmailReputationStrategy {
        ReputationVerdict evaluate(String canonicalEmail, String asciiDomain);
    }

    public interface BlocklistFetcher {
        String fetch(String url) throws IOException;
    }

    public enum MxStatus {
        VALID,
        INVALID_NO_MAILBOX,
        INDETERMINATE
    }

    public enum ReputationVerdict {
        ALLOW,
        DISPOSABLE,
        INDETERMINATE
    }

    public record RefreshOutcome(boolean updated, int loadedDomains, String status, Instant refreshedAt) {}

    private final Set<String> bundledDisposableDomains;
    private volatile Set<String> dynamicDisposableDomains = Set.of();
    private volatile Instant lastRefreshedAt;
    private volatile String lastRefreshStatus = "BUNDLED_READY";

    private final RatvicProperties properties;
    private final AdminSystemHealthService systemConfigService;
    private final AuditService auditService;
    private final MxLookupStrategy mxLookupStrategy;
    private final EmailReputationStrategy reputationStrategy;
    private final BlocklistFetcher blocklistFetcher;

    @Autowired
    public EmailDomainSecurityService(
            RatvicProperties properties,
            AdminSystemHealthService systemConfigService,
            AuditService auditService) {
        this(
                properties,
                systemConfigService,
                auditService,
                EmailDomainSecurityService::jndiMxCheck,
                defaultReputationStrategy(properties),
                defaultBlocklistFetcher(properties));
    }

    public EmailDomainSecurityService(
            RatvicProperties properties,
            AdminSystemHealthService systemConfigService,
            AuditService auditService,
            MxLookupStrategy mxLookupStrategy) {
        this(
                properties,
                systemConfigService,
                auditService,
                mxLookupStrategy,
                (email, domain) -> ReputationVerdict.INDETERMINATE,
                defaultBlocklistFetcher(properties));
    }

    public EmailDomainSecurityService(
            RatvicProperties properties,
            AdminSystemHealthService systemConfigService,
            AuditService auditService,
            MxLookupStrategy mxLookupStrategy,
            EmailReputationStrategy reputationStrategy,
            BlocklistFetcher blocklistFetcher) {
        this.properties = properties;
        this.systemConfigService = systemConfigService;
        this.auditService = auditService;
        this.mxLookupStrategy = mxLookupStrategy;
        this.reputationStrategy = reputationStrategy;
        this.blocklistFetcher = blocklistFetcher;
        this.bundledDisposableDomains = loadBundledDisposableDomains();
    }

    public String normalizeAndValidateForSignup(String rawEmail, String ipAddress) {
        return normalizeAndValidateEmail(rawEmail, "auth_signup", null, ipAddress);
    }

    public String normalizeAndValidateEmail(
            String rawEmail,
            String context,
            UUID actorUserId,
            String ipAddress) {
        String canonicalEmail = normalizeSyntaxOnly(rawEmail);
        String normalizedDomain = extractDomain(canonicalEmail);
        String safeContext = StringUtils.hasText(context) ? context.trim() : "auth_signup";

        Set<String> allowlist = readAdminAllowlist();
        boolean isExplicitlyExempt = isDomainInSetOrParent(normalizedDomain, PROTECTED_DOMAINS)
                || isDomainInSetOrParent(normalizedDomain, allowlist);

        if (!isExplicitlyExempt && isDisposableOrSubdomain(normalizedDomain)) {
            recordDisposableBlock(actorUserId, safeContext, normalizedDomain, "DISPOSABLE_DOMAIN", ipAddress);
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "DISPOSABLE_EMAIL_NOT_ALLOWED",
                    DISPOSABLE_EMAIL_MESSAGE);
        }

        if (!isExplicitlyExempt && properties.getAuth().isReputationApiEnabled()) {
            ReputationVerdict verdict = evaluateReputationSafely(canonicalEmail, normalizedDomain);
            if (verdict == ReputationVerdict.DISPOSABLE) {
                recordDisposableBlock(actorUserId, safeContext, normalizedDomain, "REPUTATION_API_DISPOSABLE", ipAddress);
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "DISPOSABLE_EMAIL_NOT_ALLOWED",
                        DISPOSABLE_EMAIL_MESSAGE);
            }
        }

        if (properties.getAuth().isVerifyEmailMx()) {
            MxStatus mxStatus = mxLookupStrategy.checkDomain(normalizedDomain);
            if (mxStatus == MxStatus.INVALID_NO_MAILBOX) {
                auditService.record(
                        actorUserId,
                        "SIGNUP_INVALID_MX_BLOCKED",
                        safeContext,
                        normalizedDomain,
                        "DENIED",
                        ipAddress,
                        Map.of("domain", normalizedDomain, "context", safeContext, "reason", "NO_MAIL_EXCHANGE"));
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_EMAIL_DOMAIN",
                        "This email domain does not appear to accept email. Check the address and try again.");
            }
        }

        return canonicalEmail;
    }

    /**
     * Normalizes an email address for authentication and account lookup without consulting
     * disposable-domain blocklists or live DNS/MX checks so existing corporate, personal,
     * and internationalized accounts can always authenticate reliably.
     */
    public String normalizeForLookup(String rawEmail) {
        return normalizeSyntaxOnly(rawEmail);
    }

    /**
     * Parses, normalizes (case-folding + IDN Punycode ASCII), and validates email syntax
     * without consulting disposable blocklists.
     */
    public String normalizeSyntaxOnly(String rawEmail) {
        if (!StringUtils.hasText(rawEmail)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "A valid email address is required.");
        }

        String trimmed = rawEmail.trim();
        int atIndex = trimmed.lastIndexOf('@');
        if (atIndex <= 0 || atIndex == trimmed.length() - 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "A valid email address is required.");
        }

        String localPart = trimmed.substring(0, atIndex).trim().toLowerCase(Locale.ROOT);
        if (localPart.startsWith(".") || localPart.endsWith(".") || localPart.contains("..")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "A valid email address is required.");
        }
        String rawDomain = trimmed.substring(atIndex + 1).trim();
        String normalizedDomain = normalizeDomain(rawDomain);
        if (normalizedDomain == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL_DOMAIN", "Enter a valid email domain.");
        }

        String canonicalEmail = localPart + "@" + normalizedDomain;
        if (!STRICT_EMAIL_PATTERN.matcher(canonicalEmail).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "A valid email address is required.");
        }
        return canonicalEmail;
    }

    /**
     * Read-only inspection helper for existing-account checks on login and admin security audits.
     */
    public boolean isAccountEmailDisposable(String rawEmail) {
        if (!StringUtils.hasText(rawEmail)) {
            return false;
        }
        try {
            String canonical = normalizeSyntaxOnly(rawEmail);
            String domain = extractDomain(canonical);
            Set<String> allowlist = readAdminAllowlist();
            if (isDomainInSetOrParent(domain, PROTECTED_DOMAINS) || isDomainInSetOrParent(domain, allowlist)) {
                return false;
            }
            return isDisposableOrSubdomain(domain);
        } catch (ApiException ex) {
            return false;
        }
    }

    public String extractDomainSafe(String rawEmail) {
        if (!StringUtils.hasText(rawEmail)) {
            return null;
        }
        try {
            return extractDomain(normalizeSyntaxOnly(rawEmail));
        } catch (ApiException ex) {
            return null;
        }
    }

    public String normalizeDomain(String rawDomain) {
        if (!StringUtils.hasText(rawDomain)) {
            return null;
        }
        String cleaned = rawDomain.trim().toLowerCase(Locale.ROOT);
        while (cleaned.endsWith(".")) {
            cleaned = cleaned.substring(0, cleaned.length() - 1);
        }
        if (cleaned.isEmpty()) {
            return null;
        }
        String ascii;
        try {
            ascii = IDN.toASCII(cleaned, IDN.ALLOW_UNASSIGNED).toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException ex) {
            return null;
        }
        if (!DOMAIN_PATTERN.matcher(ascii).matches()) {
            return null;
        }
        return ascii;
    }

    public boolean isDisposableOrSubdomain(String normalizedDomain) {
        if (!StringUtils.hasText(normalizedDomain) || isDomainInSetOrParent(normalizedDomain, PROTECTED_DOMAINS)) {
            return false;
        }
        Set<String> dynamicSnapshot = this.dynamicDisposableDomains;
        return isDomainInSetOrParent(normalizedDomain, bundledDisposableDomains)
                || isDomainInSetOrParent(normalizedDomain, dynamicSnapshot);
    }

    @Scheduled(cron = "${ratvic.auth.blocklist-update-cron:0 0 3 * * *}")
    public void scheduledBlocklistRefresh() {
        if (!properties.getAuth().isBlocklistUpdateEnabled()) {
            return;
        }
        RefreshOutcome outcome = refreshBlocklistNow();
        if (!outcome.updated()) {
            log.warn("Scheduled disposable email blocklist refresh retained bundled dataset (status={})", outcome.status());
        }
    }

    public RefreshOutcome refreshBlocklistNow() {
        String targetUrl = properties.getAuth().getBlocklistUpdateUrl();
        if (!StringUtils.hasText(targetUrl)) {
            this.lastRefreshStatus = "SKIPPED_NO_URL";
            return new RefreshOutcome(false, loadedDomainCount(), this.lastRefreshStatus, Instant.now());
        }
        URI uri;
        try {
            uri = URI.create(targetUrl.trim());
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            if (!"https".equals(scheme) && !isLocalLoopbackHttp(uri)) {
                return finishRefresh(false, "REJECTED_INSECURE_URL", null);
            }
        } catch (IllegalArgumentException ex) {
            return finishRefresh(false, "INVALID_URL", null);
        }

        try {
            String rawContent = blocklistFetcher.fetch(uri.toString());
            if (!StringUtils.hasText(rawContent)) {
                return finishRefresh(false, "EMPTY_RESPONSE_FALLBACK", null);
            }
            if (rawContent.getBytes(StandardCharsets.UTF_8).length > MAX_BLOCKLIST_BYTES) {
                log.warn("Rejected disposable blocklist refresh exceeding {} bytes", MAX_BLOCKLIST_BYTES);
                return finishRefresh(false, "OVERSIZED_RESPONSE_FALLBACK", null);
            }
            Set<String> parsed = parseDomainStream(new BufferedReader(new StringReader(rawContent)), MAX_BLOCKLIST_LINES);
            if (parsed.size() < MIN_REFRESH_DOMAINS) {
                log.warn("Ignored disposable blocklist refresh with only {} valid domains", parsed.size());
                return finishRefresh(false, "INSUFFICIENT_DOMAINS_FALLBACK", null);
            }
            this.dynamicDisposableDomains = Collections.unmodifiableSet(parsed);
            Instant now = Instant.now();
            log.info("Refreshed dynamic disposable domain blocklist count={}", parsed.size());
            return finishRefresh(true, "UPDATED", now);
        } catch (Exception ex) {
            log.warn("Disposable email blocklist refresh failed; retaining bundled list ({})", ex.getMessage());
            return finishRefresh(false, "FETCH_ERROR_FALLBACK", null);
        }
    }

    private RefreshOutcome finishRefresh(boolean updated, String status, Instant refreshedAt) {
        this.lastRefreshStatus = status;
        if (refreshedAt != null) {
            this.lastRefreshedAt = refreshedAt;
            persistRefreshMetadata(LAST_REFRESHED_AT_CONFIG_KEY, refreshedAt.toString(),
                    "ISO-8601 timestamp of the latest successful disposable-domain blocklist refresh.");
        }
        persistRefreshMetadata(LAST_REFRESH_STATUS_CONFIG_KEY, status,
                "Latest disposable-domain blocklist refresh outcome status.");
        return new RefreshOutcome(updated, loadedDomainCount(), status, refreshedAt != null ? refreshedAt : Instant.now());
    }

    private void persistRefreshMetadata(String key, String value, String description) {
        try {
            systemConfigService.upsertSystemConfigValue(key, value, "SECURITY", description);
        } catch (Exception ex) {
            log.debug("Could not persist blocklist metadata key={}: {}", key, ex.getMessage());
        }
    }

    public int loadedDomainCount() {
        Set<String> union = new HashSet<>(bundledDisposableDomains);
        union.addAll(dynamicDisposableDomains);
        return union.size();
    }

    public Map<String, Object> getDiagnosticsSummary() {
        Instant effectiveRefreshedAt = this.lastRefreshedAt;
        if (effectiveRefreshedAt == null) {
            String persistedTs = safeReadConfig(LAST_REFRESHED_AT_CONFIG_KEY, "");
            if (StringUtils.hasText(persistedTs)) {
                try {
                    effectiveRefreshedAt = Instant.parse(persistedTs);
                } catch (Exception ignored) {
                }
            }
        }
        String effectiveStatus = this.lastRefreshedAt != null
                ? this.lastRefreshStatus
                : safeReadConfig(LAST_REFRESH_STATUS_CONFIG_KEY, this.lastRefreshStatus);

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("loadedDomainCount", loadedDomainCount());
        summary.put("bundledDomainCount", bundledDisposableDomains.size());
        summary.put("dynamicDomainCount", dynamicDisposableDomains.size());
        summary.put("lastRefreshedAt", effectiveRefreshedAt);
        summary.put("lastRefreshStatus", effectiveStatus);
        summary.put("scheduledUpdateEnabled", properties.getAuth().isBlocklistUpdateEnabled());
        summary.put("reputationApiEnabled", properties.getAuth().isReputationApiEnabled());
        summary.put("mxVerificationEnabled", properties.getAuth().isVerifyEmailMx());
        return summary;
    }

    private String safeReadConfig(String key, String fallback) {
        try {
            return systemConfigService.getStringConfig(key, fallback);
        } catch (Exception ex) {
            return fallback;
        }
    }

    private ReputationVerdict evaluateReputationSafely(String canonicalEmail, String normalizedDomain) {
        try {
            ReputationVerdict verdict = reputationStrategy.evaluate(canonicalEmail, normalizedDomain);
            return verdict != null ? verdict : ReputationVerdict.INDETERMINATE;
        } catch (Exception ex) {
            log.warn("External email reputation lookup timed out or failed for domain={}; applying fallback policy", normalizedDomain);
            return ReputationVerdict.INDETERMINATE;
        }
    }

    private void recordDisposableBlock(
            UUID actorUserId,
            String context,
            String normalizedDomain,
            String reason,
            String ipAddress) {
        auditService.record(
                actorUserId,
                "SIGNUP_DISPOSABLE_EMAIL_BLOCKED",
                context,
                normalizedDomain,
                "DENIED",
                ipAddress,
                Map.of("domain", normalizedDomain, "context", context, "reason", reason));
        log.warn("Blocked disposable email domain={} context={}", normalizedDomain, context);
    }

    private Set<String> readAdminAllowlist() {
        String raw = systemConfigService.getStringConfig(ALLOWLIST_CONFIG_KEY, "");
        if (!StringUtils.hasText(raw)) {
            return Set.of();
        }
        Set<String> allowed = new HashSet<>();
        for (String token : raw.split("[,;\\s]+")) {
            String normalized = normalizeDomain(token);
            if (normalized != null) {
                allowed.add(normalized);
            }
        }
        return allowed;
    }

    private static boolean isDomainInSetOrParent(String domain, Set<String> set) {
        if (set == null || set.isEmpty() || !StringUtils.hasText(domain)) {
            return false;
        }
        String candidate = domain;
        while (StringUtils.hasText(candidate)) {
            if (set.contains(candidate)) {
                return true;
            }
            int dot = candidate.indexOf('.');
            if (dot < 0 || dot == candidate.length() - 1) {
                break;
            }
            candidate = candidate.substring(dot + 1);
        }
        return false;
    }

    private static String extractDomain(String canonicalEmail) {
        int at = canonicalEmail.lastIndexOf('@');
        return canonicalEmail.substring(at + 1);
    }

    private static Set<String> loadBundledDisposableDomains() {
        ClassPathResource resource = new ClassPathResource("security/disposable-email-domains.txt");
        if (!resource.exists()) {
            log.error("Disposable email domain list missing from classpath: security/disposable-email-domains.txt");
            return Set.of();
        }
        try (BufferedReader reader =
                new BufferedReader(new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            return Collections.unmodifiableSet(parseDomainStream(reader, MAX_BLOCKLIST_LINES));
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to load disposable email domain list", ex);
        }
    }

    private static Set<String> parseDomainStream(BufferedReader reader, int maxLines) throws IOException {
        Set<String> loaded = new HashSet<>();
        String line;
        int count = 0;
        while ((line = reader.readLine()) != null && count < maxLines) {
            count++;
            String trimmed = line.trim().toLowerCase(Locale.ROOT);
            if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                continue;
            }
            while (trimmed.endsWith(".")) {
                trimmed = trimmed.substring(0, trimmed.length() - 1);
            }
            if (DOMAIN_PATTERN.matcher(trimmed).matches() && !isDomainInSetOrParent(trimmed, PROTECTED_DOMAINS)) {
                loaded.add(trimmed);
            }
        }
        return loaded;
    }

    private static boolean isLocalLoopbackHttp(URI uri) {
        if (!"http".equalsIgnoreCase(uri.getScheme())) {
            return false;
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        return "localhost".equals(host) || "127.0.0.1".equals(host);
    }

    private static RestClient buildBoundedClient(int timeoutMs) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int bounded = Math.max(250, Math.min(timeoutMs, 10_000));
        factory.setConnectTimeout(Duration.ofMillis(bounded));
        factory.setReadTimeout(Duration.ofMillis(bounded));
        return RestClient.builder().requestFactory(factory).build();
    }

    private static BlocklistFetcher defaultBlocklistFetcher(RatvicProperties properties) {
        return url -> buildBoundedClient(properties.getAuth().getBlocklistTimeoutMs())
                .get()
                .uri(url)
                .exchange((req, res) -> {
                    if (res.getStatusCode().isError()) {
                        throw new IOException("HTTP " + res.getStatusCode().value());
                    }
                    try (var in = res.getBody()) {
                        byte[] bytes = in.readNBytes(MAX_BLOCKLIST_BYTES + 1);
                        if (bytes.length > MAX_BLOCKLIST_BYTES) {
                            throw new IOException("Blocklist response exceeds " + MAX_BLOCKLIST_BYTES + " byte limit");
                        }
                        return new String(bytes, StandardCharsets.UTF_8);
                    }
                });
    }

    private static EmailReputationStrategy defaultReputationStrategy(RatvicProperties properties) {
        return (canonicalEmail, asciiDomain) -> {
            String baseUrl = properties.getAuth().getReputationApiUrl();
            if (!StringUtils.hasText(baseUrl)) {
                return ReputationVerdict.INDETERMINATE;
            }
            String trimmedUrl = baseUrl.trim();
            String encodedDomain = URLEncoder.encode(asciiDomain, StandardCharsets.UTF_8);
            String resolvedUrl = trimmedUrl.contains("{domain}")
                    ? trimmedUrl.replace("{domain}", encodedDomain)
                    : (trimmedUrl.contains("?") ? trimmedUrl + "&domain=" + encodedDomain : trimmedUrl + "?domain=" + encodedDomain);
            RestClient.RequestHeadersSpec<?> req = buildBoundedClient(properties.getAuth().getReputationApiTimeoutMs())
                    .get()
                    .uri(resolvedUrl);
            if (StringUtils.hasText(properties.getAuth().getReputationApiKey())) {
                req = req.header("Authorization", "Bearer " + properties.getAuth().getReputationApiKey().trim());
            }
            JsonNode res = req.retrieve().body(JsonNode.class);
            if (res == null) {
                return ReputationVerdict.INDETERMINATE;
            }
            if (res.has("disposable") && res.get("disposable").isBoolean()) {
                return res.get("disposable").asBoolean() ? ReputationVerdict.DISPOSABLE : ReputationVerdict.ALLOW;
            }
            if (res.has("verdict")) {
                String v = res.get("verdict").asText("").trim().toUpperCase(Locale.ROOT);
                if ("DISPOSABLE".equals(v) || "BLOCK".equals(v)) {
                    return ReputationVerdict.DISPOSABLE;
                }
                if ("ALLOW".equals(v) || "SAFE".equals(v)) {
                    return ReputationVerdict.ALLOW;
                }
            }
            return ReputationVerdict.INDETERMINATE;
        };
    }

    static MxStatus jndiMxCheck(String asciiDomain) {
        Hashtable<String, String> env = new Hashtable<>();
        env.put("java.naming.factory.initial", "com.sun.jndi.dns.DnsContextFactory");
        env.put("java.naming.provider.url", "dns:");
        env.put("com.sun.jndi.dns.timeout.initial", "1200");
        env.put("com.sun.jndi.dns.timeout.retries", "1");
        DirContext ctx = null;
        try {
            ctx = new InitialDirContext(env);
            MxStatus mxOnly = lookupMxRecords(ctx, asciiDomain);
            if (mxOnly == MxStatus.VALID) {
                return MxStatus.VALID;
            }
            if (mxOnly == MxStatus.INVALID_NO_MAILBOX && hasAddressRecord(ctx, asciiDomain)) {
                return MxStatus.VALID;
            }
            // Explicit RFC 7505 Null MX with no A/AAAA fallback, or zero MX + zero A/AAAA records
            return hasAddressRecord(ctx, asciiDomain) ? MxStatus.VALID : MxStatus.INVALID_NO_MAILBOX;
        } catch (CommunicationException | ServiceUnavailableException ex) {
            return MxStatus.INDETERMINATE;
        } catch (NamingException ex) {
            return MxStatus.INDETERMINATE;
        } finally {
            if (ctx != null) {
                try {
                    ctx.close();
                } catch (NamingException ignored) {
                }
            }
        }
    }

    private static MxStatus lookupMxRecords(DirContext ctx, String asciiDomain) throws NamingException {
        try {
            Attributes attrs = ctx.getAttributes(asciiDomain, new String[] {"MX"});
            Attribute mxAttr = attrs.get("MX");
            if (mxAttr != null && mxAttr.size() > 0) {
                NamingEnumeration<?> records = mxAttr.getAll();
                while (records.hasMore()) {
                    String val = String.valueOf(records.next()).trim();
                    // RFC 7505 Null MX record "0 ." explicitly rejects mail
                    if (!val.equals("0 .") && !val.endsWith(" .")) {
                        return MxStatus.VALID;
                    }
                }
                return MxStatus.INVALID_NO_MAILBOX;
            }
            return MxStatus.INDETERMINATE;
        } catch (NameNotFoundException ex) {
            return MxStatus.INVALID_NO_MAILBOX;
        }
    }

    private static boolean hasAddressRecord(DirContext ctx, String asciiDomain) throws NamingException {
        for (String rrType : new String[] {"A", "AAAA"}) {
            try {
                Attributes attrs = ctx.getAttributes(asciiDomain, new String[] {rrType});
                if (attrs.get(rrType) != null && attrs.get(rrType).size() > 0) {
                    return true;
                }
            } catch (NameNotFoundException ignored) {
                // Continue checking remaining address record types
            }
        }
        return false;
    }
}
