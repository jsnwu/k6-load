#!/bin/bash

set -e

# Single env file for prod (BASE_URL, K6_*, INFLUX_* — see .env.slicedice.prod)
npm run build
docker compose -f docker-compose.k6.yml \
  --env-file .env.slicedice.api \
  run --rm \
  -v "$PWD/dist/slicedice.js:/scripts/slicedice.js:ro" \
  -v "$PWD/src/targets/slicedice/data:/data/slicedice-users:ro" \
  k6-slicedice
