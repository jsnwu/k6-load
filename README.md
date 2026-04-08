# k6 TypeScript load test stack (InfluxDB + Grafana)

TypeScript k6 tests (bundled with esbuild), **per-target scripts** (`slicedice`, `starwars`), **xk6-output-influxdb** for InfluxDB 2, and Docker Compose for **InfluxDB + Grafana**.

- Load generation runs in **ephemeral** containers (k6).
- Observability (InfluxDB + Grafana) runs as a **long-lived** stack.

## Screenshots

![Grafana k6 overview dashboard](docs/grafana-dashboard.png)

![Docker Desktop stack overview](docs/k6-docker-cluster.png)

## Layout

- `src/targets/slicedice/` — API client + Bearer login via `SlicediceApi.loginWithCredentials()` and a YAML user pool (`USERS_FILE`; generic [`UserPool` / `UserSchemaSpec`](src/lib/users.ts)).
- `src/targets/slicedice/browser/` — k6 **browser** scenarios (`dist/slicedice-browser*.js`) and page objects under `pages/`.
- `src/targets/slicedice/api/` — k6 HTTP bundle entry [`index.ts`](src/targets/slicedice/api/index.ts), [`client/`](src/targets/slicedice/api/client/) (`SlicediceApi`, `paths`, register body), `scenarios/reads.ts`.
- `src/targets/starwars/` — public HTTP example (SWAPI).
- `src/lib/session.ts` — `Session` + `SimpleSession` for request headers/cookies.
- `dist/*.js` — esbuild output consumed by `k6 run`.
- `grafana/provisioning/` — InfluxDB datasource + dashboard provider.
- `grafana/dashboards/k6-overview.json` — starter dashboard (bucket/client/scenario/page group/test_type variables + browser panels).

## Naming

- Folders and bundles: **`slicedice`**, **`starwars`**.
- **slicedice** runtime env: **`BASE_URL`**, **`USERS_FILE`** (path to YAML user list; see `src/targets/slicedice/data/users.yaml`). Docker helper scripts mount `src/targets/slicedice/data` at `/data/slicedice-users` and set `USERS_FILE=/data/slicedice-users/users.yaml`.
- **starwars** env prefix: **`STARWARS_*`** (e.g. optional `STARWARS_BASE_URL`).
- **Per load project bucket** on each Influx that ingests metrics: e.g. `k6_slicedice`, `k6_starwars`.
- **`LOAD_TEST_TYPE`** sets k6 `options.tags.test_type` (`simulate_traffic`, `database_optimization`, `real_world_traffic`, …).

## Prerequisites

- Docker / Docker Compose
- Optional: local `k6` with xk6 Influx output (Docker image already includes it)

## Quick start (Docker)

1. Copy env and start observability (creates Influx org **`k6-org`**, buckets **`k6_slicedice`** + **`k6_starwars`**):

   ```bash
   cp .env.example .env
   docker compose -f docker-compose.observability.yml up -d
   ```

2. Open Grafana: http://localhost:3001 (see `.env` / compose defaults for admin user/password).

3. Run a load test (after observability is healthy):

   ```bash
   docker compose -f docker-compose.k6.yml build
   docker compose -f docker-compose.k6.yml --env-file .env --env-file .env.example.starwars run --rm k6-starwars
   ```

   Slicedice API: copy the template, then run:

   ```bash
   cp .env.example.slicedice.api .env.slicedice.api
   npm run build
   docker compose -f docker-compose.k6.yml --env-file .env --env-file .env.slicedice.api run --rm \
     -v "$PWD/dist/slicedice.js:/scripts/slicedice.js:ro" \
     -v "$PWD/src/targets/slicedice/data:/data/slicedice-users:ro" \
     k6-slicedice
   ```

   Slicedice browser: copy the template, then run:

   ```bash
   cp .env.example.slicedice.browser .env.slicedice.browser
   ./scripts/slicedice/run-browser-smoke.sh
   # or: ./scripts/slicedice/run-browser-small-load.sh
   ```

   **Slicedice `BASE_URL` in Docker:** `http://localhost:…` points at the k6 container, not your laptop. Use **`http://host.docker.internal:<port>`** to hit an API running on the host, or **`http://<compose_service_name>:<port>`** if the API is another service on `k6load-net`. `docker-compose.k6.yml` maps `host.docker.internal` via `extra_hosts` for Linux; Docker Desktop already provides it.

   **k6 → Influx `unauthorized`:** InfluxDB 2 expects the **API token** (`INFLUX_ADMIN_TOKEN`), not the UI password. The token is fixed when the Influx **volume is first created**; changing `.env` later does not update an existing DB. Align **`INFLUX_ADMIN_TOKEN`**, **`INFLUX_ORG`**, and bucket with observability, or run `docker compose -f docker-compose.observability.yml down -v` and `up -d` again (drops Influx/Grafana data). Passing **`--env-file .env`** to `docker-compose.k6.yml` keeps k6’s `K6_INFLUXDB_*` in sync with the same `.env` used for observability.

   **k6 → Influx `connection refused` to `localhost:8086`:** Inside the runner container, **`localhost` is not InfluxDB**. `docker-compose.k6.yml` sets **`K6_INFLUXDB_ADDR=http://influxdb:8086`** (the service on `k6load-net`). The **`K6_INFLUXDB_ADDR` in `.env` is only for local `k6 run` on your host**, not substituted into Docker k6.

4. In Grafana → **k6** folder → **k6 overview**: choose **bucket** (`k6_slicedice` / `k6_starwars`), time range, and filters.

   If you edit `grafana/dashboards/*.json`, reload provisioning (no restart needed):

   ```bash
   ./scripts/reload-grafana-dashboards.sh
   ```

## Local build (without Docker image)

```bash
npm install
npm run build
```

Run with a k6 binary that includes **xk6-influxdb** (see [Grafana k6 Influx docs](https://grafana.com/docs/k6/latest/results-output/real-time/influxdb/)):

```bash
export K6_INFLUXDB_ORGANIZATION=k6-org
export K6_INFLUXDB_BUCKET=k6_starwars
export K6_INFLUXDB_TOKEN=<token>
export K6_INFLUXDB_ADDR=http://localhost:8086
export LOAD_TEST_TYPE=simulate_traffic
k6 run -o xk6-influxdb dist/starwars.js
```

## Influx / Grafana details

- **Single Grafana**, **single InfluxDB datasource** (`influx-k6-primary`) by default.
- Datasource `organization` in YAML is fixed to **`k6-org`** to match compose defaults; if you change `INFLUX_ORG`, update the YAML files accordingly.
- Grafana reads **`INFLUX_ADMIN_TOKEN`** from the container environment for the Influx token (`secureJsonData`).

## Browser grouping and “page group”

k6 `group()` is **not reliable with async browser actions** (see k6 docs for `group()` limitations). This repo uses two mechanisms:

- **Async-safe flows**: `browser_flow_duration` (`Trend`) is recorded with tag **`flow`** for page-object actions (LoginPage/MenuPage/CartPage/…).
- **Request/WebVital page group**: the Grafana dashboard derives `page_group` from the stored tags (preferring k6’s `group` tag when present, otherwise mapping from the request URL).

For Web Vitals like LCP, you’ll typically only see values for **full document loads** (e.g. `/` and `/account`)—client-side SPA route changes often don’t emit a new LCP sample per route.

## Auth (slicedice)

Credentials come from a **YAML array** (see [`src/targets/slicedice/data/users.yaml`](src/targets/slicedice/data/users.yaml)). Set **`USERS_FILE`** to its path; each VU gets a user via [`UserPool.forVu(__VU)`](src/lib/users.ts). [`SlicediceApi.loginWithCredentials`](src/targets/slicedice/api/client/api-client.ts) POSTs to `paths.login` (default keys `phone_number` / `password`). Define another target by adding a schema + `UserSchemaSpec` next to [`src/targets/slicedice/users/schema.ts`](src/targets/slicedice/users/schema.ts). Use **`anonymousSession()`** only if you need unauthenticated calls without logging in.

## ECS / CDK (outline)

- **ECR**: push the image built from `Dockerfile` (contains custom `k6` + `dist/slicedice.js` + `dist/starwars.js`).
- **Fargate task (k6)**: override **command** to `run`, `-o`, `xk6-influxdb`, `/scripts/slicedice.js` or `/scripts/starwars.js`; set **`K6_INFLUXDB_*`**, **slicedice** (**`BASE_URL`**, **`USERS_FILE`** path to mounted YAML users), **`STARWARS_*`** for starwars, **`LOAD_TEST_TYPE`**, **`TEST_RUN_ID`** from task definition or secrets (**SSM** / **Secrets Manager**).
- **Observability**: long-running InfluxDB + Grafana; register **each** Influx endpoint as a Grafana **datasource**; align **buckets** per load project on each Influx instance.

## Docker image notes

The `Dockerfile` sets **`GOTOOLCHAIN=auto`** so `xk6` can pull the Go version it requires when building the custom k6 binary.

## Scripts

| Command        | Description        |
|----------------|--------------------|
| `npm run build` | esbuild → `dist/` |
| `./scripts/rebuild-k6-image.sh` | **`docker compose … down`** for `docker-compose.k6.yml`, then **`build`** — refreshes **k6-slicedice** / **k6-starwars** images so embedded `dist/*.js` match `src/`. Args go to `build` (e.g. `--no-cache`, `k6-slicedice`). Does not stop observability compose. |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run slicedice:api:debug:login` | Node `node:test` — slicedice API login (requires `tsx`) |
| `./scripts/slicedice/run-browser-smoke.sh` | Browser smoke via **`grafana/k6:latest-with-browser`** (Compose). |
| `./scripts/slicedice/run-browser-small-load.sh` | Ramping VUs browser scenario (Compose). |
| `npm run slicedice:browser:debug` | Local Playwright mirror (see `src/targets/slicedice/browser/debug/`). |
| `npm run slicedice:seed:users` / `./scripts/slicedice/seed-users.sh` | Seed users into slicedice (Node + helpers). |
| `./scripts/reload-grafana-dashboards.sh` | Reload Grafana file-provisioned dashboards (or `--restart`). |

## License

Private / use as needed for your org.
