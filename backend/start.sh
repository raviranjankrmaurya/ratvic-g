#!/bin/sh
set -eu

if [ "${EMBEDDED_RUST_ENGINE:-true}" != "false" ] && [ -x /app/ratvic-rust-engine ]; then
  echo "Starting loopback RATVIC Rust deterministic engine on 127.0.0.1:8081..."
  su-exec ratvic env RUST_BIND_HOST=127.0.0.1 RUST_WORKER_THREADS=2 PORT=8081 /app/ratvic-rust-engine &
fi

echo "Starting RATVIC Spring Boot backend..."
exec su-exec ratvic java -XX:MaxRAMPercentage=55.0 -jar /app/app.jar
