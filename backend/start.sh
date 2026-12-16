#!/bin/sh
set -eu

# The customer-managed ClamAV daemon is reached over Cloudflare Access TCP.
# No public ClamAV port is opened and service-token credentials stay in Render secrets.
if [ -n "${RATVIC_CLAMAV_TUNNEL_HOSTNAME:-}" ]; then
  if [ -z "${RATVIC_CLAMAV_ACCESS_CLIENT_ID:-}" ] || [ -z "${RATVIC_CLAMAV_ACCESS_CLIENT_SECRET:-}" ]; then
    echo "Cloudflare Access scanner hostname is set but service-token credentials are missing."
    echo "Document uploads will remain blocked by RATVIC_MALWARE_SCAN_REQUIRED."
  else
    echo "Starting authenticated Cloudflare Access TCP client for ClamAV..."
    /usr/local/bin/cloudflared access tcp \
      --hostname "$RATVIC_CLAMAV_TUNNEL_HOSTNAME" \
      --url 127.0.0.1:3310 \
      --service-token-id "$RATVIC_CLAMAV_ACCESS_CLIENT_ID" \
      --service-token-secret "$RATVIC_CLAMAV_ACCESS_CLIENT_SECRET" &
    CLOUDFLARED_PID=$!
    sleep 2
    if kill -0 "$CLOUDFLARED_PID" 2>/dev/null; then
      echo "Cloudflare Access TCP client started (local listener 127.0.0.1:3310)."
    else
      echo "Cloudflare Access TCP client exited during startup; uploads will fail closed."
    fi
  fi
else
  echo "RATVIC_CLAMAV_TUNNEL_HOSTNAME is not configured; using direct RATVIC_CLAMAV_HOST."
fi

if [ "${EMBEDDED_RUST_ENGINE:-true}" != "false" ] && [ -x /app/ratvic-rust-engine ]; then
  echo "Starting loopback RATVIC Rust deterministic engine on 127.0.0.1:8081..."
  su-exec ratvic env RUST_BIND_HOST=127.0.0.1 RUST_WORKER_THREADS=2 PORT=8081 /app/ratvic-rust-engine &
fi

echo "Starting RATVIC Spring Boot backend..."
exec su-exec ratvic java -XX:MaxRAMPercentage=55.0 -jar /app/app.jar
