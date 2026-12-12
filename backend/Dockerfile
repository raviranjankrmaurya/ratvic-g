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
RUN mvn -B dependency:resolve -DincludeScope=runtime
COPY src ./src
RUN mvn -B clean package -Dmaven.test.skip=true

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S ratvic && adduser -S ratvic -G ratvic
COPY --from=rust_builder /rust-build/target/release/ratvic-rust-engine /app/ratvic-rust-engine
COPY --from=builder /build/target/*.jar app.jar
COPY start.sh /app/start.sh
RUN chmod +x /app/ratvic-rust-engine /app/start.sh && chown -R ratvic:ratvic /app
USER ratvic
EXPOSE 8080
ENTRYPOINT ["/app/start.sh"]
