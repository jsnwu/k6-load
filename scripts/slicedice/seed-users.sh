#!/bin/bash
# Default (container): profile env only (.env.slicedice.api / .env.slicedice.prod); BASE_URL unchanged.
# Host: pass --fromLocal (or SEED_LOCAL=1) to merge .env then profile and rewrite host.docker.internal→127.0.0.1.
# Default .env.slicedice.api + data/users.yaml; override pool: --usersFile path (or SEED_USERS_FILE). Prod env: --env-file .env.slicedice.prod
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
npm run slicedice:seed:users -- "$@"
