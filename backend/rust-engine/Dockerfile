# syntax=docker/dockerfile:1
FROM rust:1-alpine AS builder
RUN apk add --no-cache musl-dev
WORKDIR /build
COPY Cargo.toml ./
RUN mkdir src && echo "fn main() {}" > src/main.rs && CARGO_BUILD_JOBS=2 cargo build --release && rm -rf src
COPY src ./src
RUN touch src/main.rs && CARGO_BUILD_JOBS=2 cargo build --release

FROM alpine:3.21
WORKDIR /app
RUN addgroup -S ratvic && adduser -S ratvic -G ratvic
COPY --from=builder /build/target/release/ratvic-rust-engine /app/ratvic-rust-engine
USER ratvic
EXPOSE 8081
ENV PORT=8081
ENV RUST_BIND_HOST=0.0.0.0
CMD ["/app/ratvic-rust-engine"]
