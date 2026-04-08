/**
 * Global debug helpers for Slicedice (Node / Playwright only; never imported by k6 bundles).
 *
 * This module is the single import target for:
 * - Node `node:test` helpers
 * - Playwright debug tests
 *
 * Generic debug helpers (env merge, fetch helpers, etc.) live in `src/lib/debug.ts`.
 */
export * from '../../lib/debug-base';

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bootstrapTestEnvWith,
  normalizeBaseUrl,
} from '../../lib/debug-base';
import type { EnvGet } from '../../lib/debug-base';
import { parseUsersFromYaml } from '../../lib/users';
import { slicediceUserSchema } from './users/schema';

/** Merge order: later paths override earlier. */
export const slicedicePlaywrightEnvMergePaths = [
  '.env.slicedice.api',
  '.env.example.slicedice.browser',
  '.env.slicedice.browser',
] as const;

export const slicedicePlaywrightEnv = bootstrapTestEnvWith({
  mergeIfExist: [...slicedicePlaywrightEnvMergePaths],
});

// --- Slicedice YAML pool + browser UI env (shared by api/debug, browser/debug, seed-users) ---

export type SlicedicePoolCredentials = { phone: string; password: string };

/** Default pool when cwd is the git repo root. */
export function slicediceUsersYamlUnderRepoRootCwd(cwd: string = process.cwd()): string {
  return path.join(cwd, 'src/targets/slicedice/data/users.yaml');
}

/**
 * `.../slicedice/data/users.yaml` relative to a directory at `slicedice/<area>/debug/` depth
 * (same layout as `api/debug` and `browser/debug`).
 */
export function slicediceDataUsersYamlNextToSlicediceRoot(moduleDir: string): string {
  // This file (`src/targets/slicedice/debug.ts`) lives at the Slicedice target root, so the canonical
  // YAML pool is adjacent at `data/users.yaml`.
  //
  // (Historically we had debug helpers under `slicedice/<area>/debug/` and used `../../data/users.yaml`;
  // after centralizing into a single module, that relative path no longer matches.)
  return path.join(moduleDir, 'data/users.yaml');
}

export function slicediceDataUsersYamlNextToThisModule(importMetaUrl: string): string {
  return slicediceDataUsersYamlNextToSlicediceRoot(path.dirname(fileURLToPath(importMetaUrl)));
}

/**
 * Use `USERS_FILE` if that path exists (relative to `cwd` when not absolute); else `fallbackYamlPath` if it exists.
 */
export function resolveSlicediceUsersYamlPath(
  env: EnvGet,
  cwd: string,
  fallbackYamlPath: string,
): string | null {
  const explicit = env('USERS_FILE')?.trim();
  if (explicit) {
    const resolved = path.isAbsolute(explicit) ? explicit : path.join(cwd, explicit);
    if (fs.existsSync(resolved)) {
      return resolved;
    }
  }
  return fs.existsSync(fallbackYamlPath) ? fallbackYamlPath : null;
}

export function loadFirstSlicedicePoolCredentialsFromPath(
  yamlPath: string | null,
): SlicedicePoolCredentials | null {
  if (!yamlPath) {
    return null;
  }
  const rows = parseUsersFromYaml(fs.readFileSync(yamlPath, 'utf8'), slicediceUserSchema);
  const u = rows[0];
  if (!u?.phone || !u?.password) {
    return null;
  }
  return { phone: u.phone, password: u.password };
}

export function loadFirstSlicedicePoolCredentials(
  env: EnvGet,
  cwd: string,
  fallbackYamlPath: string,
): SlicedicePoolCredentials | null {
  return loadFirstSlicedicePoolCredentialsFromPath(
    resolveSlicediceUsersYamlPath(env, cwd, fallbackYamlPath),
  );
}

export function requireSlicediceBrowserBaseUrl(env: EnvGet): string {
  const v = env('BROWSER_BASE_URL')?.trim() || env('FRONTEND_BASE_URL')?.trim() || '';
  if (!v) {
    throw new Error('Set BROWSER_BASE_URL or FRONTEND_BASE_URL (e.g. http://localhost:3000)');
  }
  return normalizeBaseUrl(v);
}

export function slicediceBrowserLoginPath(defaultPath: string, env: EnvGet): string {
  return env('BROWSER_LOGIN_PATH')?.trim() || defaultPath;
}

export function loadFirstSlicedicePoolCredentialsForPlaywright(
  e: EnvGet = slicedicePlaywrightEnv,
): SlicedicePoolCredentials | null {
  return loadFirstSlicedicePoolCredentials(
    e,
    process.cwd(),
    // Prefer the repo-root-relative default when running Playwright from repo root.
    // This also avoids Docker-only USERS_FILE values like `/data/...` causing a false negative locally.
    slicediceUsersYamlUnderRepoRootCwd(process.cwd()),
  );
}

/**
 * Playwright runs on the host: `host.docker.internal` (from Docker-oriented env files) often does not resolve
 * in Chromium. k6 browser smoke inside Compose reads env in the container and is unaffected by this helper.
 */
export function requireSlicedicePlaywrightBrowserBaseUrl(e: EnvGet = slicedicePlaywrightEnv): string {
  const base = requireSlicediceBrowserBaseUrl(e);
  try {
    const u = new URL(base);
    if (u.hostname.toLowerCase() === 'host.docker.internal') {
      u.hostname = 'localhost';
      return normalizeBaseUrl(u.origin);
    }
  } catch {
    /* keep base */
  }
  return base;
}

export function slicedicePlaywrightBrowserLoginPath(
  defaultPath: string,
  e: EnvGet = slicedicePlaywrightEnv,
): string {
  return slicediceBrowserLoginPath(defaultPath, e);
}

export const slicedicePlaywrightPoolUser = loadFirstSlicedicePoolCredentialsForPlaywright();
export const hasSlicedicePlaywrightPoolUser = !!slicedicePlaywrightPoolUser;

