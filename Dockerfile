# k6 with xk6-output-influxdb + bundled TypeScript targets
FROM golang:1.23-bookworm AS xk6-builder
ENV GOTOOLCHAIN=auto
RUN apt-get update && apt-get install -y --no-install-recommends git \
  && rm -rf /var/lib/apt/lists/*
RUN go install go.k6.io/xk6/cmd/xk6@latest
WORKDIR /xk6
RUN xk6 build --with github.com/grafana/xk6-output-influxdb

FROM node:20-bookworm AS js-builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY tsconfig.json esbuild.config.mjs ./
COPY src ./src
RUN npm run build

FROM debian:bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=xk6-builder /xk6/k6 /usr/local/bin/k6
WORKDIR /scripts
COPY --from=js-builder /app/dist/slicedice.js /app/dist/slicedice-browser.js /app/dist/slicedice-browser-small-load.js /app/dist/starwars.js ./
# Tracked templates only (no secrets). Use for reference or: docker run ... --env-file /scripts/env/.env.example.slicedice.api
COPY .env.example .env.example.slicedice.api .env.example.slicedice.browser .env.example.starwars ./env/
ENTRYPOINT ["/usr/local/bin/k6"]
CMD ["run", "-o", "xk6-influxdb", "/scripts/slicedice.js"]

# Browser-capable runtime (bundled Chromium) + xk6-influxdb output.
# Use this for dockerized k6/browser tests that also need to ship metrics to InfluxDB.
FROM grafana/k6:latest-with-browser AS browser-runtime
COPY --from=xk6-builder /xk6/k6 /usr/local/bin/k6
WORKDIR /scripts
COPY --from=js-builder /app/dist/slicedice.js /app/dist/slicedice-browser.js /app/dist/slicedice-browser-small-load.js /app/dist/starwars.js ./
COPY .env.example .env.example.slicedice.api .env.example.slicedice.browser .env.example.starwars ./env/
ENTRYPOINT ["/usr/local/bin/k6"]
CMD ["run", "-o", "xk6-influxdb", "/scripts/slicedice-browser.js"]
