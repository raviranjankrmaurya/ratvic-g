# syntax=docker/dockerfile:1
FROM rust:1-alpine AS rust_builder
RUN apk add --no-cache musl-dev
WORKDIR /rust-build
COPY rust-engine/Cargo.toml ./
RUN mkdir src && echo "fn main() {}" > src/main.rs && CARGO_BUILD_JOBS=2 cargo build --release && rm -rf src
COPY rust-engine/src ./src
RUN touch src/main.rs && CARGO_BUILD_JOBS=2 cargo build --release

FROM maven:3.9.9-eclipse-temurin-21 AS builder
WORKDIR /build
COPY pom.xml .
# Maven Central can temporarily rate-limit parallel CI/Docker builds (HTTP 429).
# Retry dependency resolution and packaging with bounded exponential backoff.
RUN set -eu; \
    attempt=1; \
    until mvn -B -ntp dependency:resolve -DincludeScope=runtime; do \
      if [ "$attempt" -ge 6 ]; then echo "Maven dependency resolution failed after $attempt attempts" >&2; exit 1; fi; \
      delay=$((attempt * attempt * 5)); \
      echo "Maven dependency resolution attempt $attempt failed; retrying in ${delay}s..." >&2; \
      sleep "$delay"; \
      attempt=$((attempt + 1)); \
    done
COPY src ./src
RUN set -eu; \
    attempt=1; \
    until mvn -B -ntp clean package -Dmaven.test.skip=true; do \
      if [ "$attempt" -ge 6 ]; then echo "Maven package failed after $attempt attempts" >&2; exit 1; fi; \
      delay=$((attempt * attempt * 5)); \
      echo "Maven package attempt $attempt failed; retrying in ${delay}s..." >&2; \
      sleep "$delay"; \
      attempt=$((attempt + 1)); \
    done

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
# ClamAV runs locally in this same container; no separately billed Render service.
RUN apk add --no-cache clamav-daemon freshclam su-exec netcat-openbsd \
    && mkdir -p /run/clamav /var/lib/clamav /var/log/clamav \
    && chown -R clamav:clamav /run/clamav /var/lib/clamav /var/log/clamav \
    && addgroup -S ratvic && adduser -S ratvic -G ratvic
COPY clamav/clamd.conf /etc/clamav/clamd.conf
COPY clamav/freshclam.conf /etc/clamav/freshclam.conf
COPY --from=rust_builder /rust-build/target/release/ratvic-rust-engine /app/ratvic-rust-engine
COPY --from=builder /build/target/*.jar /app/app.jar
COPY start.sh /app/start.sh
RUN chmod +x /app/ratvic-rust-engine /app/start.sh \
    && chown -R ratvic:ratvic /app
EXPOSE 8080
ENTRYPOINT ["/app/start.sh"]
