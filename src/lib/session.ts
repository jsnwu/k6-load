import type { Params } from 'k6/http';
import { mergeParams } from './http';

/**
 * Parse login JSON and return a bearer/credential string (varies by backend).
 * Tries common keys: access, access_token, token, refresh, key, nested data.*, etc.
 */
export function extractBearerToken(parsed: unknown): string | undefined {
  if (!parsed || typeof parsed !== 'object') {
    return undefined;
  }
  const o = parsed as Record<string, unknown>;

  const pick = (v: unknown): string | undefined =>
    typeof v === 'string' && v.length > 0 ? v : undefined;

  /** Prefer SimpleJWT-style `access` (short-lived) over generic `token` / `refresh`. */
  const direct =
    pick(o.access) ??
    pick(o.access_token) ??
    pick(o.token) ??
    pick(o.refresh) ??
    pick(o.key) ??
    pick(o.authToken) ??
    pick(o.jwt);

  if (direct) {
    return direct;
  }

  const data = o.data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    return (
      pick(d.access) ??
      pick(d.access_token) ??
      pick(d.token) ??
      pick(d.refresh) ??
      pick(d.key)
    );
  }

  return undefined;
}

/** Merge auth (headers/cookies) with per-request tags/params */
export interface Session {
  toParams(extra?: Params): Params;
}

export class SimpleSession implements Session {
  constructor(
    private readonly headers: Record<string, string> = {},
    private readonly cookies: Record<string, string> = {},
  ) {}

  toParams(extra?: Params): Params {
    const base: Params = {};
    if (Object.keys(this.headers).length > 0) {
      base.headers = { ...this.headers };
    }
    if (Object.keys(this.cookies).length > 0) {
      base.cookies = { ...this.cookies };
    }
    return mergeParams(base, extra);
  }
}
