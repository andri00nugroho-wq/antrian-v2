FROM rust:1-slim AS builder

WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
COPY migrations ./migrations
RUN cargo build --locked --release

FROM debian:stable-slim
WORKDIR /app
COPY --from=builder /app/target/release/antrian-rust-pilot /usr/local/bin/antrian-rust-pilot
USER 10001:10001
EXPOSE 8000
CMD ["antrian-rust-pilot"]
