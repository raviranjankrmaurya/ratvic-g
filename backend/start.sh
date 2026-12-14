#!/bin/sh
set -eu

echo "Updating ClamAV signatures..."
freshclam --config-file=/etc/clamav/freshclam.conf --stdout --verbose

if ! find /var/lib/clamav -maxdepth 1 -type f \\( -name '*.cvd' -o -name '*.cld' \\) -size +0c | grep -q .; then
  echo "ClamAV signature database is missing after freshclam; refusing to start."
  exit 1
fi

echo "Starting local ClamAV daemon on 127.0.0.1:3310..."
clamd --config-file=/etc/clamav/clamd.conf --foreground &
CLAMD_PID=$!
i=0
until printf 'zPING\\0' | nc -w 2 127.0.0.1 3310 2>/dev/null | grep -a -q 'PONG'; do
  if ! kill -0 "$CLAMD_PID" 2>/dev/null; then
    echo "ClamAV daemon exited before becoming ready."
    wait "$CLAMD_PID" || true
    exit 1
  fi
  i=$((i + 1))
  if [ "$i" -ge 60 ]; then
    echo "Timed out waiting for ClamAV PING/PONG readiness on 127.0.0.1:3310."
    exit 1
  fi
  sleep 1
done
echo "ClamAV daemon is ready and signature database is present."

freshclam --config-file=/etc/clamav/freshclam.conf --daemon &

if [ "${EMBEDDED_RUST_ENGINE:-true}" != "false" ] && [ -x /app/ratvic-rust-engine ]; then
  echo "Starting loopback RATVIC Rust deterministic engine on 127.0.0.1:8081..."
  su-exec ratvic env RUST_BIND_HOST=127.0.0.1 RUST_WORKER_THREADS=2 PORT=8081 /app/ratvic-rust-engine &
fi

echo "Starting RATVIC Spring Boot backend..."
exec su-exec ratvic java -XX:MaxRAMPercentage=55.0 -jar /app/app.jar
