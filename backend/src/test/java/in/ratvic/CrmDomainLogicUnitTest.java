// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.CrmSupport;
import in.ratvic.service.EmailService;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class CrmDomainLogicUnitTest {

    @Test
    void emailServiceDefaultsReplyToOperationsAndReturnsMessageIdOnSuccess() {
        RatvicProperties props = new RatvicProperties();
        props.getResend().setApiKey("re_live_mocked_unit_key");
        props.getResend().setFromEmail("RATVIC <noreply@ratvic.in>");
        props.getResend().setNotifyEmail("operations@ratvic.in");
        props.getResend().setBaseUrl("https://api.resend.example");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo("https://api.resend.example/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer re_live_mocked_unit_key"))
                .andExpect(jsonPath("$.reply_to").value("operations@ratvic.in"))
                .andExpect(jsonPath("$.headers['List-Unsubscribe']").value("<https://ratvic-g.onrender.com/api/v1/public/unsubscribe?email=buyer@acme.example>"))
                .andRespond(withSuccess("{\"id\":\"re_msg_9911\"}", MediaType.APPLICATION_JSON));

        EmailService service = new EmailService(props, builder);
        EmailService.SendEmailResult res = service.sendMarketingEmailDetailed(
                "buyer@acme.example",
                "Q4 Automation Brief",
                "<p>Hello</p>",
                "Hello",
                null,
                "RATVIC Operations",
                "https://ratvic-g.onrender.com/api/v1/public/unsubscribe?email=buyer@acme.example");

        server.verify();
        assertThat(res.accepted()).isTrue();
        assertThat(res.providerMessageId()).isEqualTo("re_msg_9911");
        assertThat(res.errorDetail()).isNull();
    }

    @Test
    void emailServiceCapturesResendErrorDiagnosticWhenProviderRejectsRequest() {
        RatvicProperties props = new RatvicProperties();
        props.getResend().setApiKey("re_live_mocked_unit_key");
        props.getResend().setFromEmail("RATVIC <noreply@ratvic.in>");
        props.getResend().setNotifyEmail("operations@ratvic.in");
        props.getResend().setBaseUrl("https://api.resend.example");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo("https://api.resend.example/emails"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.UNPROCESSABLE_ENTITY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"message\":\"Domain unverified in Resend\"}"));

        EmailService service = new EmailService(props, builder);
        EmailService.SendEmailResult res = service.sendMarketingEmailDetailed(
                "buyer@acme.example",
                "Q4 Automation Brief",
                "<p>Hello</p>",
                "Hello",
                "",
                null,
                null);

        server.verify();
        assertThat(res.accepted()).isFalse();
        assertThat(res.providerMessageId()).isNull();
        assertThat(res.errorDetail()).contains("422");
    }

    @Test
    void svixSignatureVerificationAcceptsValidAndRejectsTamperedOrStalePayloads() throws Exception {
        byte[] rawSecret = "unit-test-svix-secret-32-bytes!!".getBytes(StandardCharsets.UTF_8);
        String whsec = "whsec_" + Base64.getEncoder().encodeToString(rawSecret);
        String svixId = "msg_svix_101";
        String svixTs = String.valueOf(Instant.now().getEpochSecond());
        String body = "{\"type\":\"email.delivered\",\"data\":{\"email_id\":\"re_123\"}}";

        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(rawSecret, "HmacSHA256"));
        String sig = "v1," + Base64.getEncoder().encodeToString(
                mac.doFinal((svixId + "." + svixTs + "." + body).getBytes(StandardCharsets.UTF_8)));

        assertThat(CrmSupport.verifySvixSignature(whsec, svixId, svixTs, sig, body)).isTrue();
        assertThat(CrmSupport.verifySvixSignature("", svixId, svixTs, sig, body)).isFalse();
        assertThat(CrmSupport.verifySvixSignature(null, svixId, svixTs, sig, body)).isFalse();
        assertThat(CrmSupport.verifySvixSignature(whsec, svixId, svixTs, sig, body + " ")).isFalse();
        assertThat(CrmSupport.verifySvixSignature(whsec, svixId, "100000", sig, body)).isFalse();
    }

    @Test
    void sanitizationAndCsvFormulaEscapingNeutralizeDangerousPayloads() {
        String dirty = "<p onclick=\"alert(1)\">Hi</p><script>steal()</script><a href=\"javascript:evil()\">x</a>";
        String clean = CrmSupport.sanitizeEmailHtml(dirty);
        assertThat(clean).doesNotContain("<script>").doesNotContain("onclick").doesNotContain("javascript:");

        assertThat(CrmSupport.csvCell("=SUM(A1:A2)")).isEqualTo("'=SUM(A1:A2)");
        assertThat(CrmSupport.csvCell("+cmd|'/C calc'!A0")).isEqualTo("'+cmd|'/C calc'!A0");
        assertThat(CrmSupport.csvCell("\t=CMD()")).isEqualTo("'\t=CMD()");
        assertThat(CrmSupport.csvCell("\r+1")).isEqualTo("\"'\r+1\"");
        assertThat(CrmSupport.csvCell("  @SUM(1,1)")).isEqualTo("\"'  @SUM(1,1)\"");
        assertThat(CrmSupport.csvCell("Acme, \"Global\" Co")).isEqualTo("\"Acme, \"\"Global\"\" Co\"");
    }
}
