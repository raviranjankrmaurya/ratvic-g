// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.service.RustEngineClient;
import java.time.Instant;
import java.util.LinkedHashMap;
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
        RustEngineClient.RustProbeResult rustProbe = rustEngineClient.probeHealth();
        boolean rustUp = rustProbe.healthy();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", rustUp ? "UP" : "DEGRADED");
        body.put("service", "ratvic-backend");
        body.put("rustEngineUp", rustUp);
        body.put("rustEngineStatus", rustUp ? "HEALTHY" : "UNREACHABLE");
        body.put("rustEngineLatencyMs", rustProbe.latencyMs());
        if (!rustUp) {
            body.put("degradedReason", "Deterministic Rust verification engine is unreachable.");
        }
        body.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(body);
    }

    /**
     * Lightweight unauthenticated liveness endpoint for external uptime monitors (e.g. UptimeRobot).
     * Intentionally performs zero database, Redis, or downstream HTTP calls.
     */
    @GetMapping("/ping")
    public ResponseEntity<Map<String, String>> ping() {
        Map<String, String> body = new LinkedHashMap<>();
        body.put("status", "UP");
        body.put("service", "ratvic-backend");
        body.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(body);
    }
}
