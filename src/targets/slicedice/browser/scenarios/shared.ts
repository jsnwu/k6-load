import { browser, type BrowserContext, type Page } from 'k6/browser';
import { instance as execInstance } from 'k6/execution';
import { LoginPage } from '../pages';
import { slicediceUserPool } from '../../users/pool';
import type { SlicediceUser } from '../../users/schema';

export function envBoolDefaultTrue(key: string): boolean {
  const raw = __ENV[key];
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return true;
  }
  const v = String(raw).trim().toLowerCase();
  return !(v === '0' || v === 'false' || v === 'no' || v === 'off');
}

/**
 * Pick a pool user deterministically for this iteration.
 *
 * - **Across VUs**: each concurrent VU maps to a distinct "slot" (0..vusActive-1) when possible.
 * - **Across iterations**: rotate by `vusActive` so each iteration uses the next block of users.
 */
export function slicediceUserForBrowserIteration(): SlicediceUser {
  const active = Math.max(1, execInstance.vusActive);
  const slot = ((__VU - 1) % active + active) % active; // 0..active-1
  const index = __ITER * active + slot;
  return slicediceUserPool.at(index);
}

/** Stable per-VU mapping for session pinning. */
export function slicediceUserForBrowserVu(): SlicediceUser {
  const active = Math.max(1, execInstance.vusActive);
  return slicediceUserPool.forActiveSlots(__VU, active);
}

export type VuSession = {
  context: BrowserContext;
  user: SlicediceUser;
  baseUrl: string;
  loginPath: string;
  /** True once we have logged in successfully for this VU/context. */
  authenticated: boolean;
};

let vuSession: VuSession | null = null;
let vuPinnedUser: SlicediceUser | null = null;

/**
 * Get a browser context ready for authenticated flows.
 *
 * - When `reuse=true`, each VU logs in once and reuses its **context session** across iterations,
 *   while callers should create a fresh `Page` per iteration to avoid navigation/cancellation issues.
 * - When `reuse=false`, callers should create a new context+page and login each time.
 */
export async function getOrCreateVuSession(
  baseUrl: string,
  loginPath: string,
  reuse: boolean,
): Promise<VuSession> {
  if (reuse && vuSession && vuSession.baseUrl === baseUrl && vuSession.loginPath === loginPath) {
    return vuSession;
  }

  if (vuSession) {
    try {
      await vuSession.context.close();
    } catch {}
    vuSession = null;
  }

  const context = await browser.newContext();

  // With session reuse, pin one user per VU so the cached session isn't mismatched across iterations.
  const user = reuse
    ? (vuPinnedUser ?? (vuPinnedUser = slicediceUserForBrowserVu()))
    : slicediceUserForBrowserIteration();

  const sess: VuSession = { context, user, baseUrl, loginPath, authenticated: false };
  if (reuse) {
    vuSession = sess;
  }
  return sess;
}

/**
 * Create a fresh page for this iteration, ensuring the VU context is authenticated.
 */
export async function newAuthenticatedPage(
  baseUrl: string,
  loginPath: string,
  reuse: boolean,
): Promise<{ session: VuSession; page: Page }> {
  let session = await getOrCreateVuSession(baseUrl, loginPath, reuse);
  let page: Page;
  try {
    page = await session.context.newPage();
  } catch (e) {
    // In ramping/external interrupts Chromium/CDP can drop the connection; treat as a stale context and recreate.
    try {
      await session.context.close();
    } catch {}
    if (reuse) {
      // Reset cached session so subsequent calls can recreate it.
      // (Per-VU globals; safe to null out here.)
      vuSession = null;
    }
    session = await getOrCreateVuSession(baseUrl, loginPath, false);
    page = await session.context.newPage();
  }

  if (!session.authenticated) {
    const login = new LoginPage(page, baseUrl);
    await login.goto(loginPath);
    await login.login(session.user.phone, session.user.password);
    session.authenticated = true;
  }

  return { session, page };
}

