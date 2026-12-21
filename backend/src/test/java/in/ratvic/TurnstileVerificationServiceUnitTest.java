package in.ratvic;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.TurnstileVerificationService;
import in.ratvic.web.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class TurnstileVerificationServiceUnitTest {

    @Test
    void bypassesVerificationWhenTurnstileDisabledAndSecretBlank() {
        RatvicProperties props = new RatvicProperties();
        TurnstileVerificationService service =
                new TurnstileVerificationService(props, RestClient.builder());

        assertFalse(service.isEnforced());
        assertDoesNotThrow(() -> service.verifyOrThrow(null, "203.0.113.10"));
    }

    @Test
    void rejectsMissingTokenWhenSecretIsConfigured() {
        RatvicProperties props = new RatvicProperties();
        props.getTurnstile().setEnabled(true);
        props.getTurnstile().setSecretKey("1x0000000000000000000000000000000AA");

        TurnstileVerificationService service =
                new TurnstileVerificationService(props, RestClient.builder());

        assertTrue(service.isEnforced());
        ApiException ex = assertThrows(ApiException.class, () -> service.verifyOrThrow(" ", "203.0.113.10"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertEquals("CAPTCHA_VERIFICATION_FAILED", ex.getCode());
    }

    @Test
    void acceptsValidSiteverifyResponseAndRejectsFailedVerification() {
        RatvicProperties props = new RatvicProperties();
        props.getTurnstile().setEnabled(true);
        props.getTurnstile().setSecretKey("test-secret-key");
        props.getTurnstile().setVerifyUrl("https://challenges.cloudflare.com/turnstile/v0/siteverify");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        TurnstileVerificationService service = new TurnstileVerificationService(props, builder.build());

        server.expect(requestTo("https://challenges.cloudflare.com/turnstile/v0/siteverify"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_FORM_URLENCODED))
                .andRespond(withSuccess("{\"success\":true}", MediaType.APPLICATION_JSON));

        assertDoesNotThrow(() -> service.verifyOrThrow("valid-turnstile-token", "203.0.113.10"));
        server.verify();

        server.reset();
        server.expect(requestTo("https://challenges.cloudflare.com/turnstile/v0/siteverify"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"success\":false,\"error-codes\":[\"invalid-input-response\"]}",
                        MediaType.APPLICATION_JSON));

        ApiException ex = assertThrows(
                ApiException.class, () -> service.verifyOrThrow("bad-token", "203.0.113.10"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertEquals("CAPTCHA_VERIFICATION_FAILED", ex.getCode());
        server.verify();
    }
}
