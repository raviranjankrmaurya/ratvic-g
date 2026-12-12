#!/bin/sh
set -eu

if [ "${EMBEDDED_RUST_ENGINE:-true}" != "false" ] && [ -x /app/ratvic-rust-engine ]; then
  echo "Starting loopback RATVIC Rust deterministic engine on 127.0.0.1:8081..."
  RUST_BIND_HOST=127.0.0.1 RUST_WORKER_THREADS=2 PORT=8081 /app/ratvic-rust-engine &

  # Wait briefly (max 2s) for loopback listener readiness without blocking Spring Boot startup
  i=0
  while [ "$i" -lt 20 ]; do
    if wget -qO- http://127.0.0.1:8081/health >/dev/null 2>&1; then
      echo "RATVIC Rust deterministic engine is listening on 127.0.0.1:8081"
      break
    fi
    i=$((i + 1))
    sleep 0.1
  done
fi

exec java -XX:MaxRAMPercentage=65.0 -jar /app/app.jar
