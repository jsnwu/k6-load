import { expect } from 'https://jslib.k6.io/k6-testing/0.6.1/index.js';
import type { Options, Scenario } from 'k6/options';
import { requireBrowserBaseUrl } from '../env';
import { HomePage, LoginPage, MenuPage, TopNavPage } from '../pages';
import { buildTags } from '../../../../lib/tags';
import { envBoolDefaultTrue, getOrCreateVuSession, newAuthenticatedPage } from './shared';

export const browserSmallLoadScenarioDefinition: Scenario = {
  executor: 'ramping-vus',
  startVUs: 0,
  stages: [
    { duration: '30s', target: 1 },
    { duration: '1m', target: 2 },
    { duration: '10s', target: 0 },
  ],
  exec: 'browserSmallLoadScenario',
  options: {
    browser: {
      type: 'chromium',
    },
  },
};

export const options: Options = {
  scenarios: {
    browser_small_load: browserSmallLoadScenarioDefinition,
  },
  tags: buildTags('slicedice-browser'),
};

/**
 * Opens the SPA, signs in with {@link slicediceUserPool} credentials (same YAML as API `USERS_FILE`), waits for a post-auth shell selector.
 */
export async function browserSmallLoadScenario(): Promise<void> {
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
    const home = new HomePage(page, baseUrl);
    await home.goto();

    const topNav = new TopNavPage(page, baseUrl);
    try {
      console.log('account: ', await topNav.accountLink.innerText());
      await topNav.accountLink.waitFor({ state: 'visible', timeout: 10_000 });      
    } catch (e) {
      console.log('current url: ', await page.url());
      console.log('account link', await topNav.accountLink.innerText());
      console.log('account text unavailable (navigation/canceled?)', String(e));
    }
    await expect(topNav.accountLink).toBeVisible({ timeout: 10_000 });

    // Exercise a small amount of navigation to generate grouped browser metrics.
    const menu = await topNav.gotoMenu();
    await menu.addAllItemsToCart();
    const itemsInCart = await topNav.getItemsInCart();
    console.log('itemsInCart: ', itemsInCart);
    expect(itemsInCart).toBeGreaterThan(0);

    await topNav.gotoCart();
    await topNav.gotoTracker();
    await page.waitForTimeout(2000);
  } finally {
    await page.close();
    if (!reuseSession) {
      await session.context.close();
    }
  }
}
