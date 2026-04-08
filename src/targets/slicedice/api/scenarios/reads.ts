import { sleep } from 'k6';
import { instance as execInstance } from 'k6/execution';
import type { Stage } from 'k6/options';
import type { Session } from '../../../../lib/session';
import { requireBaseUrl } from '../../../../lib/env';
import { SlicediceApi } from '../client';
import { slicediceUserPool } from '../../users/pool';
import type { SlicediceUser } from '../../users/schema';
import { expect } from 'chai';


/** Ramping stages for the named `read` k6 scenario (see `api/index.ts` `options.scenarios.read`). */
export const readsStages: Stage[] = [
  { duration: '10s', target: 2 },
  { duration: '30s', target: 4 },
  { duration: '5s', target: 0 },
];

const api = new SlicediceApi(requireBaseUrl());
let vuSession: Session | null = null;
/** Pool user index used for this VU’s session — re-login if stage concurrency changes the mapping. */
let sessionUserSlot: number | null = null;

function userForThisVu(): SlicediceUser {
  const active = Math.max(1, execInstance.vusActive);
  return slicediceUserPool.forActiveSlots(__VU, active);
}

function currentUserSlot(): number {
  const active = Math.max(1, execInstance.vusActive);
  const k = active;
  return ((__VU - 1) % k + k) % k;
}

/**
 * VU function for `options.scenarios.read` — sets system tag `scenario=read` on metrics.
 */
export function readsScenario(): void {
  const slot = currentUserSlot();
  const user = userForThisVu();
  if (vuSession === null || sessionUserSlot !== slot) {
    sessionUserSlot = slot;
    console.debug('BASE_URL:', requireBaseUrl());
    console.debug(`user: vusActive=${execInstance.vusActive} - slot=${slot} - phone=${user.phone} - email=${user.email}`);
    vuSession = api.loginWithCredentials(user.phone, user.password);
  }
  hitReadEndpoints(api, vuSession, user);
}

export function hitReadEndpoints(api: SlicediceApi, session: Session, user: SlicediceUser): void {
  // const health = api.getHealth(session);
  const me = api.getMe(session);
  expect(me.status).to.equal(200);
  const meJson = JSON.parse(me.body as string);
  expect(meJson.email).to.equal(user.email);

  const address = api.getAddress(session);
  expect(address.status).to.equal(200);
  const addressJson = JSON.parse(address.body as string);
  // console.log('addressBody', addressBody);

  const menu = api.getMenu(session);
  expect(menu.status).to.equal(200);
  const menuJson = JSON.parse(menu.body as string);
  expect(menuJson).to.have.lengthOf.greaterThan(0);

  // small delay to avoid overwhelming the API
  sleep(0.3);
}
