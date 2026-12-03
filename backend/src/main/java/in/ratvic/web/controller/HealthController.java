package in.ratvic.web.controller;

import in.ratvic.service.RustEngineClient;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/health")
public class HealthController {

    private final RustEngineClient rustEngineClient;

    public HealthController(RustEngineClient rustEngineClient) {
        this.rustEngineClient = rustEngineClient;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "ratvic-backend",
                "rustEngineUp", rustEngineClient.isHealthy(),
                "timestamp", Instant.now().toString()));
    }
}
