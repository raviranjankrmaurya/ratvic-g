// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.config.RatvicProperties;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final RatvicProperties properties;
    private final RestClient restClient;

    public EmailService(RatvicProperties properties, RestClient.Builder builder) {
        this.properties = properties;
        this.restClient = builder.baseUrl(properties.getResend().getBaseUrl()).build();
    }

    public void sendVerificationOtpAndLink(String toEmail, String fullName, String otpCode, String rawToken) {
        String verifyUrl = properties.getFrontendUrl() + "/verify-email?token=" + rawToken;
        String subject = "Verify your RATVIC workspace email";
        String html = """
                <div style="font-family:"Open Sans","Segoe UI",system-ui,sans-serif;background:#0B0F14;color:#E8EDF2;padding:32px;border:1px solid #26313B;">
                  <p style="font-size:12px;letter-spacing:0.12em;color:#3DDC97;margin:0 0 12px;">RATVIC SECURITY VERIFICATION</p>
                  <h2 style="margin:0 0 16px;font-weight:600;">Confirm your email address</h2>
                  <p style="color:#94A3B8;line-height:1.6;">Hello %s, enter this 6-digit verification code on the verification screen (expires in 15 minutes):</p>
                  <div style="font-family:monospace;font-size:28px;letter-spacing:0.25em;background:#141A20;border:1px solid #26313B;padding:16px 24px;display:inline-block;margin:16px 0;color:#E8EDF2;">%s</div>
                  <p style="color:#94A3B8;line-height:1.6;">Or verify directly using this link: <a href="%s" style="color:#3DDC97;">Verify Email</a></p>
                </div>
                """.formatted(escapeHtml(fullName), otpCode, verifyUrl);

        dispatch(toEmail, subject, html, "OTP_DISPATCH");
    }

    public void sendEmailChangeOtpAndLink(String toEmail, String fullName, String otpCode, String rawToken) {
        String confirmUrl = properties.getFrontendUrl() + "/verify-email?mode=email-change&token=" + rawToken;
        String subject = "Confirm your new RATVIC account email";
        String html = """
                <div style="font-family:"Open Sans","Segoe UI",system-ui,sans-serif;background:#0B0F14;color:#E8EDF2;padding:32px;border:1px solid #26313B;">
                  <p style="font-size:12px;letter-spacing:0.12em;color:#3DDC97;margin:0 0 12px;">RATVIC EMAIL UPDATE VERIFICATION</p>
                  <h2 style="margin:0 0 16px;font-weight:600;">Confirm your permanent email address</h2>
                  <p style="color:#94A3B8;line-height:1.6;">Hello %s, enter this 6-digit verification code to bind your new email address to your RATVIC account (expires in 15 minutes):</p>
                  <div style="font-family:monospace;font-size:28px;letter-spacing:0.25em;background:#141A20;border:1px solid #26313B;padding:16px 24px;display:inline-block;margin:16px 0;color:#E8EDF2;">%s</div>
                  <p style="color:#94A3B8;line-height:1.6;">Or confirm directly via: <a href="%s" style="color:#3DDC97;">Confirm Email Update</a></p>
                </div>
                """.formatted(escapeHtml(fullName), otpCode, confirmUrl);

        dispatch(toEmail, subject, html, "EMAIL_CHANGE_OTP_DISPATCH");
    }

    public void sendPasswordResetOtpAndLink(String toEmail, String fullName, String otpCode, String rawToken) {
        String resetUrl = properties.getFrontendUrl() + "/reset-password?token=" + rawToken;
        String subject = "Reset your RATVIC password";
        String html = """
                <div style="font-family:"Open Sans","Segoe UI",system-ui,sans-serif;background:#0B0F14;color:#E8EDF2;padding:32px;border:1px solid #26313B;">
                  <p style="font-size:12px;letter-spacing:0.12em;color:#3DDC97;margin:0 0 12px;">RATVIC ACCOUNT RECOVERY</p>
                  <h2 style="margin:0 0 16px;font-weight:600;">Reset your password</h2>
                  <p style="color:#94A3B8;line-height:1.6;">Hello %s, enter this 6-digit password recovery code on the Forgot Password screen (expires in 30 minutes):</p>
                  <div style="font-family:monospace;font-size:28px;letter-spacing:0.25em;background:#141A20;border:1px solid #26313B;padding:16px 24px;display:inline-block;margin:16px 0;color:#E8EDF2;">%s</div>
                  <p style="color:#94A3B8;line-height:1.6;">Or open the password reset link directly within 30 minutes:</p>
                  <p style="margin:16px 0;"><a href="%s" style="background:#007A74;color:#E8EDF2;padding:12px 20px;text-decoration:none;font-weight:600;display:inline-block;">Reset Password</a></p>
                  <p style="color:#94A3B8;font-size:12px;word-break:break-all;">Direct link: <a href="%s" style="color:#3DDC97;">%s</a></p>
                </div>
                """.formatted(escapeHtml(fullName), otpCode, resetUrl, resetUrl, resetUrl);

        dispatch(toEmail, subject, html, "PASSWORD_RESET_DISPATCH");
    }

    public void sendPasswordResetEmail(String toEmail, String fullName, String rawToken) {
        String resetUrl = properties.getFrontendUrl() + "/reset-password?token=" + rawToken;
        String subject = "Reset your RATVIC password";
        String html = """
                <div style="font-family:"Open Sans","Segoe UI",system-ui,sans-serif;background:#0B0F14;color:#E8EDF2;padding:32px;border:1px solid #26313B;">
                  <p style="font-size:12px;letter-spacing:0.12em;color:#3DDC97;margin:0 0 12px;">RATVIC ACCOUNT RECOVERY</p>
                  <h2 style="margin:0 0 16px;font-weight:600;">Password reset requested</h2>
                  <p style="color:#94A3B8;line-height:1.6;">Hello %s, use the link below within 30 minutes to set a new password:</p>
                  <p style="margin:20px 0;"><a href="%s" style="background:#007A74;color:#E8EDF2;padding:12px 20px;text-decoration:none;font-weight:600;display:inline-block;">Reset Password</a></p>
                  <p style="color:#94A3B8;font-size:12px;word-break:break-all;">Direct link: <a href="%s" style="color:#3DDC97;">%s</a></p>
                </div>
                """.formatted(escapeHtml(fullName), resetUrl, resetUrl, resetUrl);

        dispatch(toEmail, subject, html, "PASSWORD_RESET_DISPATCH");
    }

    public void sendLeadNotification(String subject, String summaryBody) {
        String notifyTo = properties.getResend().getNotifyEmail();
        String html = """
                <div style="font-family:"Open Sans","Segoe UI",system-ui,sans-serif;background:#0B0F14;color:#E8EDF2;padding:24px;border:1px solid #26313B;">
                  <p style="font-size:12px;letter-spacing:0.12em;color:#3DDC97;margin:0 0 10px;">RATVIC INBOUND LEAD</p>
                  <pre style="font-family:monospace;color:#E8EDF2;white-space:pre-wrap;line-height:1.5;">%s</pre>
                </div>
                """.formatted(escapeHtml(summaryBody));
        dispatch(notifyTo, subject, html, "LEAD_NOTIFICATION");
    }

    public record SendEmailResult(boolean accepted, String providerMessageId, String errorDetail) {}

    public String sendMarketingEmail(String toEmail, String subject, String htmlBody) {
        return sendMarketingEmail(toEmail, subject, htmlBody, null, null, null, null);
    }

    public String sendMarketingEmail(
            String toEmail,
            String subject,
            String htmlBody,
            String plainTextBody,
            String replyTo,
            String fromName,
            String unsubscribeUrl) {
        SendEmailResult result = sendMarketingEmailDetailed(
                toEmail, subject, htmlBody, plainTextBody, replyTo, fromName, unsubscribeUrl);
        return result.accepted() ? result.providerMessageId() : null;
    }

    public SendEmailResult sendMarketingEmailDetailed(
            String toEmail,
            String subject,
            String htmlBody,
            String plainTextBody,
            String replyTo,
            String fromName,
            String unsubscribeUrl) {
        String apiKey = properties.getResend().getApiKey();
        if (!StringUtils.hasText(apiKey) || apiKey.startsWith("re_test_placeholder")) {
            log.info("[CAMPAIGN_EMAIL] Local/test mode simulated delivery to={} subject='{}'", toEmail, subject);
            return new SendEmailResult(true, "local-" + java.util.UUID.randomUUID(), null);
        }
        try {
            String fromAddress = properties.getResend().getFromEmail();
            if (StringUtils.hasText(fromName) && fromAddress.contains("<") && fromAddress.contains(">")) {
                String addr = fromAddress.substring(fromAddress.indexOf('<'));
                fromAddress = fromName.replace("<", "").replace(">", "").trim() + " " + addr;
            }
            String effectiveReplyTo = StringUtils.hasText(replyTo)
                    ? replyTo.trim()
                    : properties.getResend().getNotifyEmail();
            java.util.LinkedHashMap<String, Object> payload = new java.util.LinkedHashMap<>();
            payload.put("from", fromAddress);
            payload.put("to", List.of(toEmail));
            payload.put("subject", subject);
            payload.put("html", htmlBody);
            if (StringUtils.hasText(plainTextBody)) {
                payload.put("text", plainTextBody);
            }
            if (StringUtils.hasText(effectiveReplyTo)) {
                payload.put("reply_to", effectiveReplyTo);
            }
            if (StringUtils.hasText(unsubscribeUrl)) {
                payload.put("headers", Map.of(
                        "List-Unsubscribe", "<" + unsubscribeUrl + ">",
                        "List-Unsubscribe-Post", "List-Unsubscribe=One-Click"
                ));
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> res = restClient.post()
                    .uri("/emails")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);
            String msgId = res != null && res.get("id") != null ? String.valueOf(res.get("id")) : null;
            if (!StringUtils.hasText(msgId)) {
                return new SendEmailResult(false, null, "Resend returned response without provider message id");
            }
            return new SendEmailResult(true, msgId, null);
        } catch (Exception ex) {
            String safeErr = ex.getClass().getSimpleName() + ": " + (ex.getMessage() == null ? "Resend request failed" : ex.getMessage());
            if (safeErr.length() > 300) {
                safeErr = safeErr.substring(0, 300);
            }
            log.warn("[CAMPAIGN_EMAIL] Failed to submit campaign email: {}", safeErr);
            return new SendEmailResult(false, null, safeErr);
        }
    }

    private void dispatch(String to, String subject, String html, String tag) {
        String apiKey = properties.getResend().getApiKey();
        if (!StringUtils.hasText(apiKey) || apiKey.startsWith("re_test_placeholder")) {
            log.info("[{}] Resend API key not configured; email to={} subject='{}' suppressed in local/test mode", tag, to, subject);
            return;
        }
        try {
            java.util.LinkedHashMap<String, Object> body = new java.util.LinkedHashMap<>();
            body.put("from", properties.getResend().getFromEmail());
            body.put("to", List.of(to));
            body.put("subject", subject);
            body.put("html", html);
            if (StringUtils.hasText(properties.getResend().getNotifyEmail())) {
                body.put("reply_to", properties.getResend().getNotifyEmail());
            }
            restClient.post()
                    .uri("/emails")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("[{}] Failed to deliver email via Resend to {}: {}", tag, to, ex.getMessage());
        }
    }

    private String escapeHtml(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
