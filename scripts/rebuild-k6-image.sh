#!/bin/bash
# Stop k6 Compose stack containers, then rebuild custom k6 images (k6-slicedice, k6-starwars).
# The Dockerfile runs `npm run build` in the image so embedded `dist/*.js` match current `src/`.
# Tracked `.env.example*` files are copied into the image as `/scripts/env/*` (templates only).
#
# Usage:
#   ./scripts/rebuild-k6-image.sh
#   ./scripts/rebuild-k6-image.sh --no-cache
#   ./scripts/rebuild-k6-image.sh k6-slicedice
#
# `docker compose down` only affects services in docker-compose.k6.yml (project k6load),
# not the observability stack (docker-compose.observability.yml).
#
# Note: run-load-test scripts may bind-mount host dist/*.js; for those, `npm run build` can
# update behavior without rebuilding the image.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
COMPOSE=(docker compose -f docker-compose.k6.local.yml)

echo "Stopping k6 runner stack (${COMPOSE[*]})…"
"${COMPOSE[@]}" down --remove-orphans

echo "Rebuilding image(s)…"
"${COMPOSE[@]}" build "$@"

echo "Pulling k6-slicedice-browser base image (grafana/k6)…"
"${COMPOSE[@]}" pull k6-slicedice-browser || true
