import { expect } from 'https://jslib.k6.io/k6-testing/0.6.1/index.js';
import type { Scenario } from 'k6/options';
import { requireBrowserBaseUrl } from '../env';
import { HomePage, LoginPage, TopNavPage } from '../pages';
import { envBoolDefaultTrue, getOrCreateVuSession, newAuthenticatedPage } from './shared';

export const browserSmokeScenarioDefinition: Scenario = {
  executor: 'shared-iterations',
  vus: 1,
  iterations: 1,
  maxDuration: '3m',
  exec: 'browserSmokeScenario',
  options: {
    browser: {
      type: 'chromium',
    },
  },
};

/**
 * Opens the SPA, signs in with {@link slicediceUserPool} credentials (same YAML as API `USERS_FILE`), waits for a post-auth shell selector.
 */
export async function browserSmokeScenario(): Promise<void> {
  const baseUrl = requireBrowserBaseUrl();
  const loginPath = __ENV.BROWSER_LOGIN_PATH?.trim() || LoginPage.defaultPath;
  const reuseSession = envBoolDefaultTrue('BROWSER_REUSE_SESSION');

  console.log('baseUrl', baseUrl);
  console.log('loginPath', loginPath);
  console.log('reuseSession', reuseSession);

  const session = await getOrCreateVuSession(baseUrl, loginPath, reuseSession);
  const { page } = await newAuthenticatedPage(baseUrl, loginPath, reuseSession);
  console.log('user', session.user);

  try {
    const topNav = new TopNavPage(page, baseUrl);
    console.log('account: ', await topNav.accountLink.innerText());
    await expect(topNav.accountLink).toBeVisible({ timeout: 2000 });;

    // Example grouped navigation (destination grouping via TopNavPage + page objects).
    // This makes page-level slices possible in Influx/Grafana using the `group` tag.
    await topNav.gotoMenu();
    await topNav.gotoTracker();
  } finally {
    await page.close();
    if (!reuseSession) {
      await session.context.close();
    }
  }
}
