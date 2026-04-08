# k6 TypeScript load test stack (InfluxDB + Grafana)

TypeScript k6 tests (bundled with esbuild), **per-target scripts** (`slicedice`, `starwars`), **xk6-output-influxdb** for InfluxDB 2, and Docker Compose for **InfluxDB + Grafana**. Load generation runs in **ephemeral** containers; observability is a **long-lived** stack.

## Layout

- `src/targets/slicedice/` — API client + Bearer login via `SlicediceApi.loginWithCredentials()` and a YAML user pool (`USERS_FILE`; generic [`UserPool` / `UserSchemaSpec`](src/lib/users.ts)).
- `src/targets/slicedice/browser/` — k6 **browser** smoke (`dist/slicedice-browser.js`): [`pages/*.locators.ts`](src/targets/slicedice/browser/pages/login.locators.ts) for selectors, [`pages/*.page.ts`](src/targets/slicedice/browser/pages/login.page.ts) for actions per screen.
- `src/targets/slicedice/api/` — k6 HTTP bundle entry [`index.ts`](src/targets/slicedice/api/index.ts), [`client/`](src/targets/slicedice/api/client/) (`SlicediceApi`, `paths`, register body), `scenarios/reads.ts`.
- `src/targets/starwars/` — public HTTP example (SWAPI).
- `src/lib/session.ts` — `Session` + `SimpleSession` for request headers/cookies.
- `dist/*.js` — esbuild output consumed by `k6 run`.
- `grafana/provisioning/` — datasources (two Influx entries for multi-datasource dashboards locally) + dashboard provider.
- `grafana/dashboards/k6-overview.json` — starter dashboard (datasource + **bucket** + `test_type` variables; extend Flux to filter on `test_type` once you confirm tag names in Influx).

## Naming

- Folders and bundles: **`slicedice`**, **`starwars`**.
- **slicedice** runtime env: **`BASE_URL`**, **`USERS_FILE`** (path to YAML user list; see `src/targets/slicedice/data/users.example.yaml`). Docker helper scripts mount `src/targets/slicedice/data` at `/data/slicedice-users` and set `USERS_FILE=/data/slicedice-users/users.yaml`.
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

2. Open Grafana: http://localhost:3000 (see `.env` for admin user/password).

3. Run a load test (after observability is healthy):

   ```bash
   docker compose -f docker-compose.k6.yml build
   docker compose -f docker-compose.k6.yml --env-file .env --env-file .env.example.starwars run --rm k6-starwars
   ```

   Slicedice: copy the template, then run **`./scripts/run-load-test-slicedice.sh`** (builds, mounts `dist/slicedice.js` + `src/targets/slicedice/data` for `USERS_FILE`). Or equivalently:

   ```bash
   cp .env.example.slicedice.api .env.slicedice.api
   npm run build
   docker compose -f docker-compose.k6.yml --env-file .env --env-file .env.slicedice.api run --rm \
     -v "$PWD/dist/slicedice.js:/scripts/slicedice.js:ro" \
     -v "$PWD/src/targets/slicedice/data:/data/slicedice-users:ro" \
     k6-slicedice
   ```

   Prod: **`./scripts/run-load-test-slicedice-prod.sh`** (`--env-file .env.slicedice.prod`, same volume mounts).

   **Slicedice `BASE_URL` in Docker:** `http://localhost:…` points at the k6 container, not your laptop. Use **`http://host.docker.internal:<port>`** to hit an API running on the host, or **`http://<compose_service_name>:<port>`** if the API is another service on `k6load-net`. `docker-compose.k6.yml` maps `host.docker.internal` via `extra_hosts` for Linux; Docker Desktop already provides it.

   **k6 → Influx `unauthorized`:** InfluxDB 2 expects the **API token** (`INFLUX_ADMIN_TOKEN`), not the UI password. The token is fixed when the Influx **volume is first created**; changing `.env` later does not update an existing DB. Align **`INFLUX_ADMIN_TOKEN`**, **`INFLUX_ORG`**, and bucket with observability, or run `docker compose -f docker-compose.observability.yml down -v` and `up -d` again (drops Influx/Grafana data). Passing **`--env-file .env`** to `docker-compose.k6.yml` keeps k6’s `K6_INFLUXDB_*` in sync with the same `.env` used for observability.

   **k6 → Influx `connection refused` to `localhost:8086`:** Inside the runner container, **`localhost` is not InfluxDB**. `docker-compose.k6.yml` sets **`K6_INFLUXDB_ADDR=http://influxdb:8086`** (the service on `k6load-net`). The **`K6_INFLUXDB_ADDR` in `.env` is only for local `k6 run` on your host**, not substituted into Docker k6.

4. In Grafana → **k6** folder → **k6 overview**: choose **Influx datasource**, **bucket** (`k6_slicedice` / `k6_starwars`), and time range. The **`test_type`** variable is ready for panel queries once you add Flux filters matching your stored tags.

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

- **Single Grafana**, **multiple InfluxDB datasources**: `InfluxDB-k6-local` (`influx-k6-primary`) and `InfluxDB-k6-secondary` (`influx-k6-secondary`) both point at the **local** Influx service by default—use the pattern to add **staging/prod** URLs and tokens in `grafana/provisioning/datasources/`.
- Datasource `organization` in YAML is fixed to **`k6-org`** to match compose defaults; if you change `INFLUX_ORG`, update the YAML files accordingly.
- Grafana reads **`INFLUX_ADMIN_TOKEN`** from the container environment for the Influx token (`secureJsonData`).

## Auth (slicedice)

Credentials come from a **YAML array** (see [`src/targets/slicedice/data/users.example.yaml`](src/targets/slicedice/data/users.example.yaml)). Set **`USERS_FILE`** to its path; each VU gets a user via [`UserPool.forVu(__VU)`](src/lib/users.ts). [`SlicediceApi.loginWithCredentials`](src/targets/slicedice/api/client/api-client.ts) POSTs to `paths.login` (default keys `phone_number` / `password`). Define another target by adding a schema + `UserSchemaSpec` next to [`src/targets/slicedice/users/schema.ts`](src/targets/slicedice/users/schema.ts). Use **`anonymousSession()`** only if you need unauthenticated calls without logging in.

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
| `npm run slicedice:test:login` | Node `node:test` — slicedice API login (loads `.env.slicedice.api` if present; requires `tsx`) |
| `npm run slicedice:browser` (local k6) / `./scripts/slicedice/run-browser-smoke.sh` (Compose) | Browser smoke via **`grafana/k6:latest-with-browser`**. Credentials from **`USERS_FILE`** (same YAML pool as API; local: `./src/targets/slicedice/data/users.yaml`). Env from `.env.example.slicedice.browser` + optional `.env.slicedice.browser`; `run-browser-smoke.sh` mounts `src/targets/slicedice/data` at `/data/slicedice-users`. `K6_BROWSER_ARGS` is comma-separated, **no** `--` prefix — [k6 browser options](https://grafana.com/docs/k6/latest/using-k6-browser/options/). Compose sets **`shm_size: 1gb`**. |
| `npm run slicedice:browser:playwright` | Local **Playwright** mirror of [`browser/scenarios/smoke.ts`](src/targets/slicedice/browser/scenarios/smoke.ts): [`browser/debug/smoke.spec.ts`](src/targets/slicedice/browser/debug/smoke.spec.ts). Merges `.env.slicedice.api`, `.env.example.slicedice.browser`, `.env.slicedice.browser`. First run: `npx playwright install chromium`. Headed: `PLAYWRIGHT_HEADED=1`. |
| `npm run slicedice:seed:users` / `./scripts/slicedice-seed-users.sh` | Seed from Node: **default** merges `.env.slicedice.api` (container-friendly; `BASE_URL` unchanged). **`--fromLocal`** / **`SEED_LOCAL=1`**: merge `.env` + `.env.slicedice.api`; rewrite `host.docker.internal` → `127.0.0.1` (`SEED_BASE_URL` overrides). **Users YAML:** **`--usersFile <path>`** or **`SEED_USERS_FILE`**, else `USERS_FILE` from env, else `src/targets/slicedice/data/users.yaml`. **Prod API:** add **`--env-file .env.slicedice.prod`** after `--`. |

## License

Private / use as needed for your org.
