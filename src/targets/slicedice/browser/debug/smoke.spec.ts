/**
 * Playwright — mirrors `scenarios/smoke.ts` (same locators, pool user, login path).
 *
 *   npm run slicedice:browser:debug
 *
 * Env / pool: `bootstrap.ts` wraps `api/client/debug.ts`.
 */

import { expect, test } from '@playwright/test';
import { HomePage, LoginPage } from '../pages';
import {
  joinUrlPath,
  loadFirstSlicedicePoolCredentialsForPlaywright,
  requireSlicedicePlaywrightBrowserBaseUrl,
  slicedicePlaywrightBrowserLoginPath,
} from '../../debug';

test.describe('slicedice browser smoke (Playwright)', () => {
  test('open login, sign in with pool user, see post-auth shell', async ({ page }) => {
    const poolUser = loadFirstSlicedicePoolCredentialsForPlaywright();
    test.skip(!poolUser, 'no users YAML / first row missing phone+password');

    const baseUrl = requireSlicedicePlaywrightBrowserBaseUrl();

    const { phone, password } = poolUser!;

    const login = new LoginPage(page as any, baseUrl);
    await login.goto();
    await login.login(phone, password);

    const home = new HomePage(page as any, baseUrl);
    const welcome = home.welcomeLink as any;
    await welcome.waitFor({ state: 'visible' });
    await expect(welcome).toBeVisible();
    await page.pause();
  });
});
