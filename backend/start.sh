#!/bin/sh
set -eu

echo "Updating ClamAV signatures..."
freshclam --config-file=/etc/clamav/freshclam.conf --stdout --verbose

echo "Starting local ClamAV daemon on 127.0.0.1:3310..."
clamd --config-file=/etc/clamav/clamd.conf --foreground &
CLAMD_PID=$!
i=0
until nc -z 127.0.0.1 3310; do
  if ! kill -0 "$CLAMD_PID" 2>/dev/null; then
    echo "ClamAV daemon exited before becoming ready."
    exit 1
  fi
  i=$((i + 1))
  if [ "$i" -ge 60 ]; then
    echo "Timed out waiting for ClamAV on 127.0.0.1:3310."
    exit 1
  fi
  sleep 1
done

freshclam --config-file=/etc/clamav/freshclam.conf --daemon &

if [ "${EMBEDDED_RUST_ENGINE:-true}" != "false" ] && [ -x /app/ratvic-rust-engine ]; then
  echo "Starting loopback RATVIC Rust deterministic engine on 127.0.0.1:8081..."
  su-exec ratvic env RUST_BIND_HOST=127.0.0.1 RUST_WORKER_THREADS=2 PORT=8081 /app/ratvic-rust-engine &
fi

echo "Starting RATVIC Spring Boot backend..."
exec su-exec ratvic java -XX:MaxRAMPercentage=55.0 -jar /app/app.jar
