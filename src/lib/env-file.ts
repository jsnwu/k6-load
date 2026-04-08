import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Parse KEY=value lines (shell-style, no export keyword). */
export function parseEnvFile(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of content.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function mergeParsedIntoProcessEnv(parsed: Record<string, string>, override: boolean): void {
  for (const [k, v] of Object.entries(parsed)) {
    if (override || process.env[k] === undefined) {
      process.env[k] = v;
    }
  }
}

export type MergeEnvFileIntoProcessEnvOptions = {
  /**
   * If true, every key from the file is applied (CLI `--env-file` layering).
   * If false (default), only keys not already set — used for default `.env` / `.env.*` chains.
   */
  override?: boolean;
};

/** Merge parsed keys from a file into `process.env`. */
export function mergeEnvFileIntoProcessEnv(
  pathRelativeToCwd: string,
  options?: MergeEnvFileIntoProcessEnvOptions,
): void {
  const abs = resolve(process.cwd(), pathRelativeToCwd);
  if (!existsSync(abs)) {
    throw new Error(`Env file not found: ${abs}`);
  }
  const parsed = parseEnvFile(readFileSync(abs, 'utf8'));
  mergeParsedIntoProcessEnv(parsed, options?.override ?? false);
}

/** Same as merge when the file exists; no-op if missing. */
export function mergeEnvFileIfExists(pathRelativeToCwd: string): void {
  const abs = resolve(process.cwd(), pathRelativeToCwd);
  if (!existsSync(abs)) {
    return;
  }
  mergeParsedIntoProcessEnv(parseEnvFile(readFileSync(abs, 'utf8')), false);
}
