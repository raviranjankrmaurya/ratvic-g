// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "ratvic")
public class RatvicProperties {

    private String frontendUrl = "http://localhost:5173";
    private String dashboardUrl = "https://app.ratvic.in";
    private String publicApiUrl = "https://ratvic-g.onrender.com";
    private Cors cors = new Cors();
    private Cookies cookies = new Cookies();
    private Jwt jwt = new Jwt();
    private Resend resend = new Resend();
    private RustEngine rustEngine = new RustEngine();
    private Auth auth = new Auth();
    private Turnstile turnstile = new Turnstile();
    private Docling docling = new Docling();
    private LiteLlm liteLlm = new LiteLlm();
    private AgentOrchestrator agentOrchestrator = new AgentOrchestrator();
    private Langfuse langfuse = new Langfuse();

    public String getFrontendUrl() {
        return frontendUrl;
    }

    public void setFrontendUrl(String frontendUrl) {
        this.frontendUrl = frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173";
    }

    public String getDashboardUrl() {
        return dashboardUrl;
    }

    public void setDashboardUrl(String dashboardUrl) {
        this.dashboardUrl = dashboardUrl != null ? dashboardUrl.replaceAll("/+$", "") : "https://app.ratvic.in";
    }

    public String getPublicApiUrl() {
        return publicApiUrl;
    }

    public void setPublicApiUrl(String publicApiUrl) {
        this.publicApiUrl = publicApiUrl;
    }

    public Cors getCors() {
        return cors;
    }

    public void setCors(Cors cors) {
        this.cors = cors;
    }

    public Cookies getCookies() {
        return cookies;
    }

    public void setCookies(Cookies cookies) {
        this.cookies = cookies;
    }

    public Jwt getJwt() {
        return jwt;
    }

    public void setJwt(Jwt jwt) {
        this.jwt = jwt;
    }

    public Resend getResend() {
        return resend;
    }

    public void setResend(Resend resend) {
        this.resend = resend;
    }

    public RustEngine getRustEngine() {
        return rustEngine;
    }

    public void setRustEngine(RustEngine rustEngine) {
        this.rustEngine = rustEngine;
    }

    public Auth getAuth() {
        return auth;
    }

    public void setAuth(Auth auth) {
        this.auth = auth;
    }

    public static class Cors {
        private List<String> allowedOrigins = List.of("https://ratvic.in", "https://www.ratvic.in");

        public List<String> getAllowedOrigins() {
            return allowedOrigins;
        }

        public void setAllowedOrigins(List<String> allowedOrigins) {
            this.allowedOrigins = allowedOrigins;
        }
    }

    public static class Cookies {
        private boolean secure = false;
        private String sameSite = "Lax";
        private String domain = "";

        public boolean isSecure() {
            return secure;
        }

        public void setSecure(boolean secure) {
            this.secure = secure;
        }

        public String getSameSite() {
            return sameSite;
        }

        public void setSameSite(String sameSite) {
            this.sameSite = sameSite;
        }

        public String getDomain() {
            return domain;
        }

        public void setDomain(String domain) {
            this.domain = domain;
        }
    }

    public static class Jwt {
        private String secret;
        private String issuer = "https://api.ratvic.in";
        private long accessTtlSeconds = 900;
        private long refreshTtlSeconds = 1209600;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }

        public String getIssuer() {
            return issuer;
        }

        public void setIssuer(String issuer) {
            this.issuer = issuer;
        }

        public long getAccessTtlSeconds() {
            return accessTtlSeconds;
        }

        public void setAccessTtlSeconds(long accessTtlSeconds) {
            this.accessTtlSeconds = accessTtlSeconds;
        }

        public long getRefreshTtlSeconds() {
            return refreshTtlSeconds;
        }

        public void setRefreshTtlSeconds(long refreshTtlSeconds) {
            this.refreshTtlSeconds = refreshTtlSeconds;
        }
    }

    public static class Resend {
        private String apiKey = "";
        private String fromEmail = "RATVIC Security <noreply@ratvic.in>";
        private String notifyEmail = "operations@ratvic.in";
        private String baseUrl = "https://api.resend.com";
        private String webhookSecret = "";

        public String getApiKey() {
            return apiKey;
        }

        public void setApiKey(String apiKey) {
            this.apiKey = apiKey;
        }

        public String getFromEmail() {
            return fromEmail;
        }

        public void setFromEmail(String fromEmail) {
            this.fromEmail = fromEmail;
        }

        public String getNotifyEmail() {
            return notifyEmail;
        }

        public void setNotifyEmail(String notifyEmail) {
            this.notifyEmail = notifyEmail;
        }

        public String getBaseUrl() {
            return baseUrl;
        }

        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl;
        }

        public String getWebhookSecret() {
            return webhookSecret;
        }

        public void setWebhookSecret(String webhookSecret) {
            this.webhookSecret = webhookSecret;
        }
    }

    public static class RustEngine {
        private String baseUrl = "http://localhost:8081";
        private int timeoutMs = 4000;
        private boolean localFallbackEnabled = true;

        public String getBaseUrl() {
            return baseUrl;
        }

        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl;
        }

        public int getTimeoutMs() {
            return timeoutMs;
        }

        public void setTimeoutMs(int timeoutMs) {
            this.timeoutMs = timeoutMs;
        }

        public boolean isLocalFallbackEnabled() {
            return localFallbackEnabled;
        }

        public void setLocalFallbackEnabled(boolean localFallbackEnabled) {
            this.localFallbackEnabled = localFallbackEnabled;
        }
    }

    public static class Auth {
        private boolean verifyEmailMx = false;
        private boolean blocklistUpdateEnabled = true;
        private String blocklistUpdateUrl =
                "https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf";
        private String blocklistUpdateCron = "0 0 3 * * *";
        private int blocklistTimeoutMs = 4000;
        private boolean reputationApiEnabled = false;
        private String reputationApiUrl = "";
        private String reputationApiKey = "";
        private int reputationApiTimeoutMs = 1500;
        private String totpEncryptionKey = "";
        private String totpEncryptionKeyId = "k1";
        private String totpPreviousEncryptionKeys = "";
        private String totpRecoveryPepper = "";
        private int totpRecoveryPepperVersion = 1;
        private String totpPreviousRecoveryPeppers = "";

        public String getTotpEncryptionKey() {
            return totpEncryptionKey;
        }

        public void setTotpEncryptionKey(String totpEncryptionKey) {
            this.totpEncryptionKey = totpEncryptionKey;
        }

        public String getTotpEncryptionKeyId() {
            return totpEncryptionKeyId;
        }

        public void setTotpEncryptionKeyId(String totpEncryptionKeyId) {
            this.totpEncryptionKeyId = totpEncryptionKeyId;
        }

        public String getTotpPreviousEncryptionKeys() {
            return totpPreviousEncryptionKeys;
        }

        public void setTotpPreviousEncryptionKeys(String totpPreviousEncryptionKeys) {
            this.totpPreviousEncryptionKeys = totpPreviousEncryptionKeys;
        }

        public String getTotpRecoveryPepper() {
            return totpRecoveryPepper;
        }

        public void setTotpRecoveryPepper(String totpRecoveryPepper) {
            this.totpRecoveryPepper = totpRecoveryPepper;
        }

        public int getTotpRecoveryPepperVersion() {
            return totpRecoveryPepperVersion;
        }

        public void setTotpRecoveryPepperVersion(int totpRecoveryPepperVersion) {
            this.totpRecoveryPepperVersion = totpRecoveryPepperVersion;
        }

        public String getTotpPreviousRecoveryPeppers() {
            return totpPreviousRecoveryPeppers;
        }

        public void setTotpPreviousRecoveryPeppers(String totpPreviousRecoveryPeppers) {
            this.totpPreviousRecoveryPeppers = totpPreviousRecoveryPeppers;
        }

        public boolean isVerifyEmailMx() {
            return verifyEmailMx;
        }

        public void setVerifyEmailMx(boolean verifyEmailMx) {
            this.verifyEmailMx = verifyEmailMx;
        }

        public boolean isBlocklistUpdateEnabled() {
            return blocklistUpdateEnabled;
        }

        public void setBlocklistUpdateEnabled(boolean blocklistUpdateEnabled) {
            this.blocklistUpdateEnabled = blocklistUpdateEnabled;
        }

        public String getBlocklistUpdateUrl() {
            return blocklistUpdateUrl;
        }

        public void setBlocklistUpdateUrl(String blocklistUpdateUrl) {
            this.blocklistUpdateUrl = blocklistUpdateUrl;
        }

        public String getBlocklistUpdateCron() {
            return blocklistUpdateCron;
        }

        public void setBlocklistUpdateCron(String blocklistUpdateCron) {
            this.blocklistUpdateCron = blocklistUpdateCron;
        }

        public int getBlocklistTimeoutMs() {
            return blocklistTimeoutMs;
        }

        public void setBlocklistTimeoutMs(int blocklistTimeoutMs) {
            this.blocklistTimeoutMs = blocklistTimeoutMs;
        }

        public boolean isReputationApiEnabled() {
            return reputationApiEnabled;
        }

        public void setReputationApiEnabled(boolean reputationApiEnabled) {
            this.reputationApiEnabled = reputationApiEnabled;
        }

        public String getReputationApiUrl() {
            return reputationApiUrl;
        }

        public void setReputationApiUrl(String reputationApiUrl) {
            this.reputationApiUrl = reputationApiUrl;
        }

        public String getReputationApiKey() {
            return reputationApiKey;
        }

        public void setReputationApiKey(String reputationApiKey) {
            this.reputationApiKey = reputationApiKey;
        }

        public int getReputationApiTimeoutMs() {
            return reputationApiTimeoutMs;
        }

        public void setReputationApiTimeoutMs(int reputationApiTimeoutMs) {
            this.reputationApiTimeoutMs = reputationApiTimeoutMs;
        }
    }

    public Turnstile getTurnstile() {
        return turnstile;
    }

    public void setTurnstile(Turnstile turnstile) {
        this.turnstile = turnstile;
    }

    public static class Turnstile {
        private boolean enabled = false;
        private String secretKey = "";
        private String verifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
        private int timeoutMs = 4000;

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getSecretKey() {
            return secretKey;
        }

        public void setSecretKey(String secretKey) {
            this.secretKey = secretKey;
        }

        public String getVerifyUrl() {
            return verifyUrl;
        }

        public void setVerifyUrl(String verifyUrl) {
            this.verifyUrl = verifyUrl;
        }

        public int getTimeoutMs() {
            return timeoutMs;
        }

        public void setTimeoutMs(int timeoutMs) {
            this.timeoutMs = timeoutMs;
        }
    }

    public Docling getDocling() {
        return docling;
    }

    public void setDocling(Docling docling) {
        this.docling = docling;
    }

    public LiteLlm getLiteLlm() {
        return liteLlm;
    }

    public void setLiteLlm(LiteLlm liteLlm) {
        this.liteLlm = liteLlm;
    }

    public AgentOrchestrator getAgentOrchestrator() {
        return agentOrchestrator;
    }

    public void setAgentOrchestrator(AgentOrchestrator agentOrchestrator) {
        this.agentOrchestrator = agentOrchestrator;
    }

    public Langfuse getLangfuse() {
        return langfuse;
    }

    public void setLangfuse(Langfuse langfuse) {
        this.langfuse = langfuse;
    }

    public static class Docling {
        private boolean enabled = false;
        private String baseUrl = "http://localhost:8091";
        private String internalSecret = "";
        private int timeoutMs = 20000;
        private int maxRetries = 2;
        private int maxFileBytes = 12 * 1024 * 1024;
        private int maxPages = 40;

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl == null ? "" : baseUrl.replaceAll("/+$", "");
        }
        public String getInternalSecret() { return internalSecret; }
        public void setInternalSecret(String internalSecret) { this.internalSecret = internalSecret; }
        public int getTimeoutMs() { return timeoutMs; }
        public void setTimeoutMs(int timeoutMs) { this.timeoutMs = timeoutMs; }
        public int getMaxRetries() { return maxRetries; }
        public void setMaxRetries(int maxRetries) { this.maxRetries = maxRetries; }
        public int getMaxFileBytes() { return maxFileBytes; }
        public void setMaxFileBytes(int maxFileBytes) { this.maxFileBytes = maxFileBytes; }
        public int getMaxPages() { return maxPages; }
        public void setMaxPages(int maxPages) { this.maxPages = maxPages; }
    }

    public static class LiteLlm {
        private boolean enabled = false;
        private String baseUrl = "http://localhost:4000";
        private String masterKey = "";
        private int timeoutMs = 30000;
        private int maxRetries = 2;
        private String defaultFallbackModel = "";

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl == null ? "" : baseUrl.replaceAll("/+$", "");
        }
        public String getMasterKey() { return masterKey; }
        public void setMasterKey(String masterKey) { this.masterKey = masterKey; }
        public int getTimeoutMs() { return timeoutMs; }
        public void setTimeoutMs(int timeoutMs) { this.timeoutMs = timeoutMs; }
        public int getMaxRetries() { return maxRetries; }
        public void setMaxRetries(int maxRetries) { this.maxRetries = maxRetries; }
        public String getDefaultFallbackModel() { return defaultFallbackModel; }
        public void setDefaultFallbackModel(String defaultFallbackModel) {
            this.defaultFallbackModel = defaultFallbackModel;
        }
    }

    public static class AgentOrchestrator {
        private boolean enabled = false;
        private String baseUrl = "http://localhost:8092";
        private String internalSecret = "";
        private int timeoutMs = 30000;
        private int maxRetries = 2;

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl == null ? "" : baseUrl.replaceAll("/+$", "");
        }
        public String getInternalSecret() { return internalSecret; }
        public void setInternalSecret(String internalSecret) { this.internalSecret = internalSecret; }
        public int getTimeoutMs() { return timeoutMs; }
        public void setTimeoutMs(int timeoutMs) { this.timeoutMs = timeoutMs; }
        public int getMaxRetries() { return maxRetries; }
        public void setMaxRetries(int maxRetries) { this.maxRetries = maxRetries; }
    }

    public static class Langfuse {
        private boolean enabled = false;
        private String baseUrl = "http://localhost:3000";
        private String publicKey = "";
        private String secretKey = "";
        private boolean redactPrompts = true;
        private int timeoutMs = 3000;

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) {
            this.baseUrl = baseUrl == null ? "" : baseUrl.replaceAll("/+$", "");
        }
        public String getPublicKey() { return publicKey; }
        public void setPublicKey(String publicKey) { this.publicKey = publicKey; }
        public String getSecretKey() { return secretKey; }
        public void setSecretKey(String secretKey) { this.secretKey = secretKey; }
        public boolean isRedactPrompts() { return redactPrompts; }
        public void setRedactPrompts(boolean redactPrompts) { this.redactPrompts = redactPrompts; }
        public int getTimeoutMs() { return timeoutMs; }
        public void setTimeoutMs(int timeoutMs) { this.timeoutMs = timeoutMs; }
    }
}
