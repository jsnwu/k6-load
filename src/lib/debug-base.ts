/**
 * Node-only test/debug helpers (env bootstrap, URL/fetch utilities).
 *
 * Target-specific helpers should live under their target folder (e.g. `src/targets/slicedice/debug.ts`).
 */
import { mergeEnvFileIfExists, mergeEnvFileIntoProcessEnv } from './env-file';

/** Read env after optional file merge. */
export type EnvGet = (key: string) => string | undefined;

/**
 * Apply each `--env-file <path>` from argv (paths relative to cwd).
 * Values from these files **override** keys already set (including prior `mergeIfExist` defaults).
 */
export function applyEnvFilesFromArgv(argv: readonly string[]): void {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--env-file' && argv[i + 1]) {
      mergeEnvFileIntoProcessEnv(argv[++i], { override: true });
    }
  }
}

export function envFromProcess(): EnvGet {
  return (key) => process.env[key];
}

export function bootstrapTestEnv(argv: readonly string[] = process.argv.slice(2)): EnvGet {
  applyEnvFilesFromArgv(argv);
  return envFromProcess();
}

export type BootstrapTestEnvOptions = {
  mergeIfExist?: readonly string[];
  argv?: readonly string[];
};

export function bootstrapTestEnvWith(options?: BootstrapTestEnvOptions): EnvGet {
  for (const p of options?.mergeIfExist ?? []) {
    mergeEnvFileIfExists(p);
  }
  applyEnvFilesFromArgv(options?.argv ?? process.argv.slice(2));
  return envFromProcess();
}

export function requireEnv(env: EnvGet, key: string): string {
  const v = env(key);
  if (v === undefined || v === '') {
    throw new Error(`Missing required env ${key}`);
  }
  return v;
}

export function normalizeBaseUrl(url: string): string {
  return url.replace(/\/$/, '');
}

export function joinUrlPath(base: string, urlPath: string): string {
  const b = normalizeBaseUrl(base);
  const p = urlPath.startsWith('/') ? urlPath : `/${urlPath}`;
  return `${b}${p}`;
}

export async function fetchJsonPost(
  url: string,
  body: string,
  extraHeaders?: Record<string, string>,
): Promise<{ status: number; text: string }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...extraHeaders,
    },
    body,
  });
  const text = await res.text();
  return { status: res.status, text };
}

export function parseJsonResponse<T>(text: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Response is not JSON (truncated): ${text.slice(0, 500)}`);
  }
}

export function assertHttpStatus(status: number, expected: number, bodyText: string): void {
  if (status !== expected) {
    throw new Error(`HTTP ${status} (expected ${expected}): ${bodyText.slice(0, 500)}`);
  }
}

export function runWithEnvFilesArgv(
  main: (env: EnvGet) => void | Promise<void>,
  argv: readonly string[] = process.argv.slice(2),
): void {
  const env = bootstrapTestEnv(argv);
  void Promise.resolve(main(env)).catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
