package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import in.ratvic.service.RustEngineClient;
import in.ratvic.web.controller.HealthController;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

class HealthControllerUnitTest {

    @Test
    void pingReturnsLightweightUpJsonWithoutTouchingDownstreamDependencies() {
        RustEngineClient rustEngineClient = mock(RustEngineClient.class);
        HealthController controller = new HealthController(rustEngineClient);

        ResponseEntity<Map<String, String>> response = controller.ping();

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<String, String> body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body).containsExactlyEntriesOf(Map.of(
                "status", "UP",
                "service", "ratvic-backend",
                "timestamp", body.get("timestamp")
        ));
        assertThat(body).hasSize(3);
        assertThat(Instant.parse(body.get("timestamp"))).isNotNull();
        verifyNoInteractions(rustEngineClient);
    }
}
