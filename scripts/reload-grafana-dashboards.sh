#!/bin/bash
# Reload file-provisioned dashboards from grafana/dashboards without restarting Grafana.
# Requires the observability stack (see docker-compose.observability.yml) and admin credentials.
#
# Usage:
#   ./scripts/reload-grafana-dashboards.sh
#   GRAFANA_BASE_URL=http://localhost:3001 ./scripts/reload-grafana-dashboards.sh
#   ./scripts/reload-grafana-dashboards.sh --restart   # full Grafana restart (heavier)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

RESTART=false
for arg in "$@"; do
  case "$arg" in
    --restart) RESTART=true ;;
    -h|--help)
      sed -n '1,20p' "$0"
      exit 0
      ;;
  esac
done

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

OBS_COMPOSE=(docker compose -f docker-compose.observability.yml)
GRAFANA_BASE_URL="${GRAFANA_BASE_URL:-http://127.0.0.1:${GRAFANA_PORT:-3001}}"
GRAFANA_ADMIN_USER="${GRAFANA_ADMIN_USER:-admin}"
GRAFANA_ADMIN_PASSWORD="${GRAFANA_ADMIN_PASSWORD:-admin}"

if [ "$RESTART" = true ]; then
  echo "Restarting Grafana (picks up mounted dashboard JSON + provisioning)..."
  "${OBS_COMPOSE[@]}" restart grafana
  echo "Done."
  exit 0
fi

reload_via_http() {
  curl -fsS -u "${GRAFANA_ADMIN_USER}:${GRAFANA_ADMIN_PASSWORD}" \
    -X POST "${GRAFANA_BASE_URL%/}/api/admin/provisioning/dashboards/reload" \
    || return 1
}

reload_via_docker() {
  local user="$1"
  local pass="$2"
  "${OBS_COMPOSE[@]}" exec -T grafana \
    curl -fsS -u "${user}:${pass}" \
    -X POST "http://127.0.0.1:3000/api/admin/provisioning/dashboards/reload" \
    || return 1
}

if reload_via_http; then
  echo "Grafana: dashboard provisioning reloaded (${GRAFANA_BASE_URL})."
  exit 0
fi

echo "HTTP reload failed (is Grafana up on ${GRAFANA_BASE_URL}?). Trying in-container curl..." >&2
if "${OBS_COMPOSE[@]}" ps --status running --services 2>/dev/null | grep -q '^grafana$'; then
  if reload_via_docker "${GRAFANA_ADMIN_USER}" "${GRAFANA_ADMIN_PASSWORD}"; then
    echo "Grafana: dashboard provisioning reloaded (via docker compose exec grafana)."
    exit 0
  fi
fi

echo "Could not reload dashboards. Start the stack: docker compose -f docker-compose.observability.yml up -d" >&2
echo "Or use: ./scripts/reload-grafana-dashboards.sh --restart" >&2
exit 1
