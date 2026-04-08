/**
 * Node:test — mirrors SlicediceApi.loginSession (see `api/client/api-client.ts`).
 *
 *   npm run slicedice:test:login
 *
 * Loads `.env.slicedice.api` from cwd when present (`bootstrapTestEnvWith` from `api/client/debug.ts`).
 * Override: `node --env-file=other.env --import tsx/esm --test -- src/.../login.test.ts`
 */
import { expect } from 'chai';
import { describe, test } from 'node:test';
import {
  bootstrapTestEnvWith,
  fetchJsonPost,
  joinUrlPath,
  loadFirstSlicedicePoolCredentials,
  parseJsonResponse,
  requireEnv,
  slicediceUsersYamlUnderRepoRootCwd,
} from '../../debug';

import { paths } from '../client';

/** Keep in sync with `api/client/api-client.ts` login body keys */
const loginIdentifierKey = 'phone_number';
const loginPasswordKey = 'password';

const env = bootstrapTestEnvWith({ mergeIfExist: ['.env.slicedice.api'] });

const loginUser = loadFirstSlicedicePoolCredentials(
  env,
  process.cwd(),
  slicediceUsersYamlUnderRepoRootCwd(),
);
const hasLoginCreds = !!loginUser;

describe('slicedice login', () => {
  test(
    'POST login returns a token (access_token, token, access, key, …)',
    { skip: !hasLoginCreds },
    async () => {
      const base = requireEnv(env, 'BASE_URL');
      const loginPath = process.env.DEBUG_LOGIN_PATH ?? paths.login;
      const url = joinUrlPath(base, loginPath);
      const body = JSON.stringify({
        [loginIdentifierKey]: loginUser!.phone,
        [loginPasswordKey]: loginUser!.password,
      });

      const { status, text } = await fetchJsonPost(url, body);
      console.log('text', text);
      expect(status, `expected 200, got ${status}\n${text.slice(0, 500)}`).to.equal(200);

      const parsed: unknown = parseJsonResponse(text);
      expect(parsed).to.have.property('access');
      expect(parsed).to.have.property('refresh');
    },
  );
});
