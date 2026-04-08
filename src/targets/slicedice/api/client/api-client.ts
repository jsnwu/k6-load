/**
 * Slicedice API client — hand-maintained; replace with an OpenAPI-generated client when available.
 * Login is performed here (Bearer from JSON access_token / token); no AUTH_TYPE env.
 */
import http from 'k6/http';
import { extractBearerToken, SimpleSession, type Session } from '../../../../lib/session';
import { paths } from './paths';
import { slicediceRegisterRequestBody } from './register-body';
import type { SlicediceUser } from '../../users/schema';

function normalizeBase(base: string): string {
  return base.replace(/\/$/, '');
}

/** JSON keys for login POST — change if your API expects e.g. phone_number instead of username */
const loginIdentifierKey = 'phone_number';
const loginPasswordKey = 'password';

const anonymousSession = new SimpleSession();

export class SlicediceApi {
  constructor(private readonly baseUrl: string) {}

  private url(path: string): string {
    return `${normalizeBase(this.baseUrl)}${path}`;
  }

  /**
   * POST to paths.login with credentials from your user pool (e.g. phone + password).
   */
  loginWithCredentials(identifier: string, password: string): Session {
    const loginUrl = this.url(paths.login);
    const body: Record<string, string> = {
      [loginIdentifierKey]: identifier,
      [loginPasswordKey]: password,
    };

    const res = http.post(loginUrl, JSON.stringify(body), {
      headers: { 'Content-Type': 'application/json' },
      tags: { name: 'login' },
    });

    if (res.status !== 200) {
      throw new Error(`slicedice login failed: HTTP ${res.status} ${String(res.body).slice(0, 200)}`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(res.body as string);
    } catch {
      throw new Error('slicedice login: response is not JSON');
    }

    const tok = extractBearerToken(parsed);
    if (!tok) {
      throw new Error(
        `slicedice login: no token in JSON (expected access, access_token, token, …) ${String(res.body).slice(0, 200)}`,
      );
    }

    return new SimpleSession({ Authorization: `Bearer ${tok}` });
  }

  /** Unauthenticated requests only (no Bearer). */
  anonymousSession(): Session {
    return anonymousSession;
  }

  getHealth(session: Session): ReturnType<typeof http.get> {
    return http.get(this.url(paths.health), session.toParams({ tags: { name: 'health' } }));
  }

  /**
   * POST /api/auth/register — unauthenticated JSON body (matches web client / curl shape).
   */
  registerUser(user: SlicediceUser): ReturnType<typeof http.post> {
    const body = slicediceRegisterRequestBody(user);
    return http.post(this.url(paths.register), JSON.stringify(body), {
      headers: {
        'Content-Type': 'application/json',
        Accept: '*/*',
      },
      tags: { name: 'register' },
    });
  }

  getMe(session: Session): ReturnType<typeof http.get> {
    return http.get(this.url(paths.me), session.toParams({ tags: { name: 'me' } }));
  }

  getMenu(session: Session): ReturnType<typeof http.get> {
    return http.get(this.url(paths.menu), session.toParams({ tags: { name: 'menu' } }));
  }

  getAddress(session: Session): ReturnType<typeof http.get> {
    return http.get(this.url(paths.address), session.toParams({ tags: { name: 'addresses' } }));
  }
}
