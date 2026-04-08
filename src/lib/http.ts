import type { Params } from 'k6/http';

/** Shallow merge k6 request params (headers, tags, cookies). */
export function mergeParams(
  base: Params | undefined,
  extra: Params | undefined,
): Params {
  const out: Params = { ...(base ?? {}) };
  if (!extra) {
    return out;
  }
  if (extra.headers) {
    out.headers = { ...(out.headers ?? {}), ...extra.headers };
  }
  if (extra.cookies) {
    out.cookies = { ...(out.cookies ?? {}), ...extra.cookies };
  }
  if (extra.tags) {
    out.tags = { ...(out.tags ?? {}), ...extra.tags };
  }
  return out;
}
