#!/bin/sh
set -eu

echo "Updating ClamAV signatures in the dedicated scanner service..."
freshclam --config-file=/etc/clamav/freshclam.conf --stdout --verbose

if ! find /var/lib/clamav -maxdepth 1 -type f \( -name '*.cvd' -o -name '*.cld' \) -size +0c | grep -q .; then
  echo "ClamAV signature database is missing; refusing to start scanner."
  exit 1
fi

echo "Starting ClamAV daemon on private interface port 3310..."
clamd --config-file=/etc/clamav/clamd.conf --foreground &
CLAMD_PID=$!
i=0
until printf 'zPING\0' | nc -w 2 127.0.0.1 3310 2>/dev/null | grep -a -q 'PONG'; do
  if ! kill -0 "$CLAMD_PID" 2>/dev/null; then
    echo "ClamAV daemon exited before becoming ready."
    wait "$CLAMD_PID" || true
    exit 1
  fi
  i=$((i + 1))
  if [ "$i" -ge 120 ]; then
    echo "Timed out waiting for ClamAV signature loading and daemon readiness."
    exit 1
  fi
  sleep 1
done

echo "ClamAV scanner is ready."
# Keep signatures fresh without competing with the initial database load.
freshclam --config-file=/etc/clamav/freshclam.conf --daemon --checks=12 --foreground &
FRESHCLAM_PID=$!

# Keep the container alive with clamd as the primary process.
wait "$CLAMD_PID"
