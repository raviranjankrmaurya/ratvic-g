#!/bin/sh
set -eu

ENGINE_URL="${RUST_ENGINE_URL:-http://localhost:8081}"
case "$ENGINE_URL" in
  ""|"http://localhost:8081"|"http://127.0.0.1:8081"|"localhost:8081"|"127.0.0.1:8081")
    echo "Starting embedded RATVIC Rust deterministic engine on 127.0.0.1:8081..."
    PORT=8081 /app/ratvic-rust-engine &
    ;;
  *)
    echo "Using external RATVIC Rust engine at ${ENGINE_URL}"
    ;;
esac

exec java -XX:MaxRAMPercentage=75.0 -jar /app/app.jar
