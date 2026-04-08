#!/bin/bash
# k6 browser small load (Chromium). Uses compose service k6-slicedice-browser.
#
# Compose `--env-file` is read on the **host** from the **repo root** — this script cds there first.
# Mounts `dist/slicedice-browser.js` via -v; compose also replaces /sys/devices/system/cpu with
# docker/browser-cpu-sysfs (Chromium cpufreq reads + k6 stderr handling — see docker-compose.k6.yml).
# Rebuilt custom k6 images ship env templates under /scripts/env/ (see Dockerfile).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

npm run build

COMPOSE=(docker compose -f docker-compose.k6.yml)
OBS_COMPOSE=(docker compose -f docker-compose.observability.yml)
ENV_FILES=()
[ -f .env.slicedice.browser ] && ENV_FILES+=(--env-file .env.slicedice.browser)

if [ "${#ENV_FILES[@]}" -eq 0 ]; then
  echo "Need .env.example.slicedice.browser (from repo) and/or .env.slicedice.browser (copy the example for local overrides)." >&2
  exit 1
fi

# Ensure InfluxDB is reachable on k6load-net; otherwise the Influx output can't flush points.
# The k6 runner stack only creates an `influxdb_sidecar` for network namespace sharing; the actual
# InfluxDB service lives in `docker-compose.observability.yml`.
if ! "${OBS_COMPOSE[@]}" ps --status running --services 2>/dev/null | grep -q '^influxdb$'; then
  echo "InfluxDB is not running. Starting observability stack (influxdb + init)..." >&2
  "${OBS_COMPOSE[@]}" up -d influxdb influxdb-init >/dev/null
fi

: "${K6_BROWSER_ARGS:=no-sandbox,disable-gpu}"
export K6_BROWSER_ARGS

echo "COMPOSE: ${COMPOSE[@]}"
echo "${ENV_FILES[@]}"

"${COMPOSE[@]}" "${ENV_FILES[@]}" run --rm \
  -v "$ROOT/dist/slicedice-browser-small-load.js:/scripts/slicedice-browser-small-load.js:ro" \
  -v "$ROOT/src/targets/slicedice/data:/data/slicedice-users:ro" \
  k6-slicedice-browser run -o xk6-influxdb /scripts/slicedice-browser-small-load.js
