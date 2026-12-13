package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import in.ratvic.web.exception.ApiException;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.IDN;
import java.nio.charset.StandardCharsets;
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
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Validates and normalizes email domains on account registration to block disposable,
 * temporary, and non-routable email addresses while honoring admin allowlist overrides.
 */
@Service
public class EmailDomainSecurityService {

    private static final Logger log = LoggerFactory.getLogger(EmailDomainSecurityService.class);

    public static final String ALLOWLIST_CONFIG_KEY = "disposable_email_domain_allowlist";

    private static final Pattern STRICT_EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9.-]+\\.[A-Za-z]{2,63}$");

    private static final Pattern DOMAIN_PATTERN =
            Pattern.compile("^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}$");

    public interface MxLookupStrategy {
        MxStatus checkDomain(String asciiDomain);
    }

    public enum MxStatus {
        VALID,
        INVALID_NO_MAILBOX,
        INDETERMINATE
    }

    private final Set<String> disposableDomains;
    private final RatvicProperties properties;
    private final AdminSystemHealthService systemConfigService;
    private final AuditService auditService;
    private final MxLookupStrategy mxLookupStrategy;

    @Autowired
    public EmailDomainSecurityService(
            RatvicProperties properties,
            AdminSystemHealthService systemConfigService,
            AuditService auditService) {
        this(properties, systemConfigService, auditService, EmailDomainSecurityService::jndiMxCheck);
    }

    public EmailDomainSecurityService(
            RatvicProperties properties,
            AdminSystemHealthService systemConfigService,
            AuditService auditService,
            MxLookupStrategy mxLookupStrategy) {
        this.properties = properties;
        this.systemConfigService = systemConfigService;
        this.auditService = auditService;
        this.mxLookupStrategy = mxLookupStrategy;
        this.disposableDomains = loadDisposableDomains();
    }

    public String normalizeAndValidateForSignup(String rawEmail, String ipAddress) {
        if (!StringUtils.hasText(rawEmail)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "A valid email address is required.");
        }

        String trimmed = rawEmail.trim();
        int atIndex = trimmed.lastIndexOf('@');
        if (atIndex <= 0 || atIndex == trimmed.length() - 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "A valid email address is required.");
        }

        String localPart = trimmed.substring(0, atIndex).trim().toLowerCase(Locale.ROOT);
        String rawDomain = trimmed.substring(atIndex + 1).trim();
        String normalizedDomain = normalizeDomain(rawDomain);
        if (normalizedDomain == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL_DOMAIN", "Enter a valid email domain.");
        }

        String canonicalEmail = localPart + "@" + normalizedDomain;
        if (!STRICT_EMAIL_PATTERN.matcher(canonicalEmail).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "A valid email address is required.");
        }

        Set<String> allowlist = readAdminAllowlist();
        if (!isAllowlisted(normalizedDomain, allowlist) && isDisposableOrSubdomain(normalizedDomain)) {
            auditService.record(
                    null,
                    "SIGNUP_DISPOSABLE_EMAIL_BLOCKED",
                    "auth_signup",
                    normalizedDomain,
                    "DENIED",
                    ipAddress,
                    Map.of("domain", normalizedDomain, "reason", "DISPOSABLE_DOMAIN"));
            log.warn("Blocked signup attempt using disposable domain={}", normalizedDomain);
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "DISPOSABLE_EMAIL_NOT_ALLOWED",
                    "Disposable or temporary email addresses are not allowed. Use a permanent work or personal email address.");
        }

        if (properties.getAuth().isVerifyEmailMx()) {
            MxStatus mxStatus = mxLookupStrategy.checkDomain(normalizedDomain);
            if (mxStatus == MxStatus.INVALID_NO_MAILBOX) {
                auditService.record(
                        null,
                        "SIGNUP_INVALID_MX_BLOCKED",
                        "auth_signup",
                        normalizedDomain,
                        "DENIED",
                        ipAddress,
                        Map.of("domain", normalizedDomain, "reason", "NO_MAIL_EXCHANGE"));
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_EMAIL_DOMAIN",
                        "This email domain does not appear to accept email. Check the address and try again.");
            }
        }

        return canonicalEmail;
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
        String candidate = normalizedDomain;
        while (StringUtils.hasText(candidate)) {
            if (disposableDomains.contains(candidate)) {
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

    public int loadedDomainCount() {
        return disposableDomains.size();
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

    private static boolean isAllowlisted(String domain, Set<String> allowlist) {
        if (allowlist.isEmpty()) {
            return false;
        }
        String candidate = domain;
        while (StringUtils.hasText(candidate)) {
            if (allowlist.contains(candidate)) {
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

    private static Set<String> loadDisposableDomains() {
        Set<String> loaded = new HashSet<>();
        ClassPathResource resource = new ClassPathResource("security/disposable-email-domains.txt");
        if (!resource.exists()) {
            log.error("Disposable email domain list missing from classpath: security/disposable-email-domains.txt");
            return Set.of();
        }
        try (BufferedReader reader =
                new BufferedReader(new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String trimmed = line.trim().toLowerCase(Locale.ROOT);
                if (!trimmed.isEmpty() && !trimmed.startsWith("#")) {
                    loaded.add(trimmed);
                }
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to load disposable email domain list", ex);
        }
        return Collections.unmodifiableSet(loaded);
    }

    static MxStatus jndiMxCheck(String asciiDomain) {
        Hashtable<String, String> env = new Hashtable<>();
        env.put("java.naming.factory.initial", "com.sun.jndi.dns.DnsContextFactory");
        env.put("com.sun.jndi.dns.timeout.initial", "1200");
        env.put("com.sun.jndi.dns.timeout.retries", "1");
        DirContext ctx = null;
        try {
            ctx = new InitialDirContext(env);
            Attributes attrs = ctx.getAttributes(asciiDomain, new String[] {"MX", "A", "AAAA"});
            Attribute mxAttr = attrs.get("MX");
            if (mxAttr != null && mxAttr.size() > 0) {
                NamingEnumeration<?> records = mxAttr.getAll();
                boolean hasRoutableMx = false;
                while (records.hasMore()) {
                    String val = String.valueOf(records.next()).trim();
                    // RFC 7505 Null MX record "0 ." explicitly rejects mail
                    if (!val.equals("0 .") && !val.endsWith(" .")) {
                        hasRoutableMx = true;
                        break;
                    }
                }
                return hasRoutableMx ? MxStatus.VALID : MxStatus.INVALID_NO_MAILBOX;
            }
            if (attrs.get("A") != null || attrs.get("AAAA") != null) {
                return MxStatus.VALID;
            }
            return MxStatus.INVALID_NO_MAILBOX;
        } catch (NameNotFoundException ex) {
            return MxStatus.INVALID_NO_MAILBOX;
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
}
