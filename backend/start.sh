#!/bin/sh
set -eu

echo "Starting RATVIC Rust deterministic engine on 127.0.0.1:8081..."
PORT=8081 /app/ratvic-rust-engine &

exec java -XX:MaxRAMPercentage=75.0 -jar /app/app.jar
