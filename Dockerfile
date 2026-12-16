FROM node:22.21.1-bookworm-slim AS frontend
WORKDIR /build
COPY package*.json ./
RUN npm ci --ignore-scripts --no-fund --no-audit
COPY web ./web
COPY vite.config.ts tsconfig.json ./
RUN npx tsc --noEmit && npx vite build

FROM rust:1.100.0-bookworm AS backend
RUN apt-get update && apt-get install -y --no-install-recommends cmake perl && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --locked

FROM debian:bookworm-20261123-slim
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates tzdata && rm -rf /var/lib/apt/lists/* && mkdir -p /data && chown 10001:10001 /data
WORKDIR /tempo
COPY --from=frontend /build/web/dist ./web/dist
COPY --from=backend /build/target/release/tempo /usr/local/bin/tempo
ENV TEMPO_BIND=0.0.0.0:3000 TEMPO_DB=/data/tempo.sqlite3
USER 10001:10001
EXPOSE 3000
ENTRYPOINT ["tempo"]
CMD ["serve"]
