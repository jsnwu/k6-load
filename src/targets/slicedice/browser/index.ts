/**
 * k6 **browser** smoke for the Slicedice web app (Chromium via `k6/browser`).
 *
 * Requires a k6 binary **with browser support** (e.g. official Grafana k6 ≥ v0.52).
 * The Docker image in this repo is built with xk6-influxdb only; run browser tests locally
 * or rebuild k6 with the browser extension.
 *
 *   npm run build
 *   BROWSER_BASE_URL=http://localhost:3000 USERS_FILE=./src/targets/slicedice/data/users.yaml \
 *     k6 run dist/slicedice-browser.js
 *
 * Page objects: `pages/*.locators.ts` (selectors) + `pages/*.page.ts` (actions).
 */
import type { Options } from 'k6/options';
import { buildTags } from '../../../lib/tags';
import { browserSmokeScenario, browserSmokeScenarioDefinition } from './scenarios/smoke';

export { browserSmokeScenario };

export const options: Options = {
  scenarios: {
    browser_smoke: browserSmokeScenarioDefinition,
  },
  tags: buildTags('slicedice-browser'),
};
