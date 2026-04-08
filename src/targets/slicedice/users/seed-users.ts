/**
 * Seed users from the slicedice YAML pool via POST /api/auth/register.
 *
 *   npm run slicedice:seed:users
 *   npm run slicedice:seed:users -- --fromLocal
 *   npm run slicedice:seed:users -- --usersFile src/targets/slicedice/data/users.prod.yaml
 *   npm run slicedice:seed:users -- --fromLocal --env-file .env.slicedice.prod
 *   SEED_USERS_FILE=src/targets/slicedice/data/users.prod.yaml npm run slicedice:seed:users
 *   ./scripts/slicedice-seed-users.sh --fromLocal
 *
 * **Default (container-oriented):** merges only `.env.slicedice.api` — no root `.env`, and `BASE_URL` is left
 * unchanged (e.g. `host.docker.internal` for a seed job running inside Docker).
 *
 * **`--fromLocal` (or `SEED_LOCAL=1`):** merges `.env` then `.env.slicedice.api`, and rewrites
 * `host.docker.internal` → `127.0.0.1` in the API base. Override base with `SEED_BASE_URL`.
 *
 * **Users file:** `--usersFile <path>` (or `SEED_USERS_FILE`, then `USERS_FILE` from env). Paths are relative
 * to cwd unless absolute. Default if none resolve: `src/targets/slicedice/data/users.yaml`.
 *
 * **Other env (e.g. prod API):** pass `--env-file .env.slicedice.prod` (after `--`); merged after defaults and
 * **overrides** them (e.g. `BASE_URL` from prod replaces `.env.slicedice.api`).
 *
 * Later `--env-file` args still apply (see `bootstrapTestEnvWith`).
 *
 * If `USERS_FILE` points at a path that does not exist on this machine (e.g. Docker-only
 * `/data/slicedice-users/users.yaml` from `.env.slicedice.api`), the script warns and falls back
 * to `data/users.yaml`.
 *
 * Existence: login 200 → skip; else POST register; duplicate-style 4xx → ok.
 *
 * Blank **email** / **phone** on a row: filled with unique values from `@faker-js/faker` before register, then
 * the users YAML file is rewritten so those values persist (leading `#` comment lines are kept when present).
 */
import { faker } from '@faker-js/faker';
import { dump } from 'js-yaml';
import * as dns from 'node:dns';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  bootstrapTestEnvWith,
  fetchJsonPost,
  joinUrlPath,
  requireEnv,
} from '../../../lib/debug-base';
import { parseUsersFromYaml } from '../../../lib/users';
import { paths } from '../api/client/paths';
import { slicediceRegisterRequestBody } from '../api/client/register-body';
import { slicediceUserSchema, type SlicediceUser } from './schema';

/** Keep in sync with `api/client/api-client.ts` login body keys */
const loginIdentifierKey = 'phone_number';
const loginPasswordKey = 'password';

function parseSeedCli(argv: readonly string[]): {
  fromLocal: boolean;
  usersFile: string | null;
  rest: string[];
} {
  const rest: string[] = [];
  let fromLocal = false;
  let usersFile: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fromLocal') {
      fromLocal = true;
      continue;
    }
    if (a === '--usersFile' && argv[i + 1]) {
      usersFile = argv[++i];
      continue;
    }
    if (a.startsWith('--usersFile=')) {
      usersFile = a.slice('--usersFile='.length);
      continue;
    }
    rest.push(a);
  }
  return { fromLocal, usersFile, rest };
}

/** Container default: `.env.slicedice.api` only. `--fromLocal`: root `.env` then `.env.slicedice.api`. */
function mergeEnvFilesForSeed(fromLocal: boolean): string[] {
  if (fromLocal) {
    return ['.env', '.env.slicedice.api'];
  }
  return ['.env.slicedice.api'];
}

async function resolveApiBaseUrl(env: (k: string) => string | undefined, fromLocal: boolean): Promise<string> {
  const raw = process.env.SEED_BASE_URL?.trim() || requireEnv(env, 'BASE_URL');
  const normalized = raw.replace(/\/$/, '');
  const rewritten = normalized.replace(/host\.docker\.internal/gi, '127.0.0.1');
  if (!fromLocal) {
    // `host.docker.internal` is intended for *containers* to reach the host.
    // When running this seeder on the host, it may not resolve. If it doesn't, fall back to 127.0.0.1.
    if (rewritten !== normalized) {
      try {
        await dns.promises.lookup('host.docker.internal');
      } catch {
        console.log(`BASE_URL adjusted (host cannot resolve host.docker.internal): ${normalized} → ${rewritten}`);
        return rewritten;
      }
    }
    return normalized;
  }
  if (rewritten !== normalized) {
    console.log(`BASE_URL adjusted (--fromLocal): ${normalized} → ${rewritten}`);
  }
  return rewritten;
}

function defaultUsersYamlPath(): string {
  return path.join(process.cwd(), 'src/targets/slicedice/data', 'users.yaml');
}

function resolveUsersFilePath(raw: string): string {
  const t = raw.trim();
  return path.isAbsolute(t) ? t : path.join(process.cwd(), t);
}

function resolveUsersFile(cliUsersFile: string | null, env: (k: string) => string | undefined): string {
  if (cliUsersFile) {
    const p = resolveUsersFilePath(cliUsersFile);
    if (!fs.existsSync(p)) {
      throw new Error(`Users file not found (--usersFile): ${p}`);
    }
    return p;
  }

  const fromSeed = process.env.SEED_USERS_FILE?.trim();
  if (fromSeed) {
    const p = resolveUsersFilePath(fromSeed);
    if (fs.existsSync(p)) {
      return p;
    }
    console.warn(`SEED_USERS_FILE not found (${p}); trying USERS_FILE / default`);
  }

  const raw = env('USERS_FILE')?.trim();
  if (raw) {
    const candidate = resolveUsersFilePath(raw);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
    console.warn(
      `USERS_FILE not found on host (${candidate}); using default: ${defaultUsersYamlPath()}`,
    );
  }

  const fallback = defaultUsersYamlPath();
  if (!fs.existsSync(fallback)) {
    throw new Error(`Users file not found: ${fallback}`);
  }
  return fallback;
}

const optionalSlicediceYamlKeys = ['full_name', 'street', 'city', 'state', 'credit_card'] as const;

/** Leading `#` / blank lines only; remainder is YAML document. */
function extractLeadingYamlCommentHeader(text: string): string {
  const lines = text.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*#/.test(line)) {
      i++;
      continue;
    }
    if (line.trim() === '') {
      i++;
      continue;
    }
    break;
  }
  const header = lines.slice(0, i).join('\n');
  return header.length > 0 ? `${header}\n` : '';
}

function slicediceRowForYamlDump(u: SlicediceUser): Record<string, string> {
  const row: Record<string, string> = {
    role: u.role,
    email: u.email,
    phone: u.phone,
    password: u.password,
  };
  for (const k of optionalSlicediceYamlKeys) {
    const v = u[k];
    if (v !== undefined && v.trim() !== '') {
      row[k] = v;
    }
  }
  return row;
}

function writeSlicediceUsersYamlFile(filePath: string, rows: readonly SlicediceUser[], originalYaml: string): void {
  const header = extractLeadingYamlCommentHeader(originalYaml);
  const doc = rows.map(slicediceRowForYamlDump);
  const body = dump(doc, {
    lineWidth: 120,
    noRefs: true,
    sortKeys: false,
    quotingType: '"',
  });
  const defaultHeader =
    '# Slicedice user pool — blank email/phone are filled by slicedice:seed:users and saved here.\n';
  fs.writeFileSync(filePath, (header || defaultHeader) + body, 'utf8');
}

function fillBlankEmailAndPhoneWithFaker(u: SlicediceUser, rowIndex: number): boolean {
  let changed = false;
  if (!u.email.trim()) {
    u.email = `seed.${rowIndex}.${faker.string.alphanumeric({ length: 10, casing: 'lower' })}@faker.local`;
    changed = true;
  }
  if (!u.phone.trim()) {
    u.phone = faker.string.numeric({ length: 10 });
    changed = true;
  }
  return changed;
}

async function canLogin(base: string, u: SlicediceUser): Promise<boolean> {
  const url = joinUrlPath(base, paths.login);
  const body = JSON.stringify({
    [loginIdentifierKey]: u.phone,
    [loginPasswordKey]: u.password,
  });
  const { status } = await fetchJsonPost(url, body);
  return status === 200;
}

function looksLikeDuplicateResponse(status: number, text: string): boolean {
  if (status === 409) {
    return true;
  }
  if (status !== 400 && status !== 422) {
    return false;
  }
  const lower = text.toLowerCase();
  return (
    lower.includes('already') ||
    lower.includes('exists') ||
    lower.includes('duplicate') ||
    lower.includes('unique') ||
    lower.includes('registered')
  );
}

async function registerUser(base: string, u: SlicediceUser): Promise<void> {
  const url = joinUrlPath(base, paths.register);
  const payload = slicediceRegisterRequestBody(u);
  const { status, text } = await fetchJsonPost(url, JSON.stringify(payload));

  if (status === 200 || status === 201) {
    return;
  }
  if (looksLikeDuplicateResponse(status, text)) {
    return;
  }
  throw new Error(`Register failed HTTP ${status}: ${text.slice(0, 500)}`);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const { fromLocal: fromLocalArgv, usersFile: usersFileOpt, rest } = parseSeedCli(argv);
  const fromLocal =
    fromLocalArgv ||
    process.env.SEED_LOCAL === '1' ||
    process.env.SEED_LOCAL === 'true';

  const env = bootstrapTestEnvWith({
    mergeIfExist: mergeEnvFilesForSeed(fromLocal),
    argv: rest,
  });

  const base = await resolveApiBaseUrl(env, fromLocal);
  const usersPath = resolveUsersFile(usersFileOpt, env);
  const yamlText = fs.readFileSync(usersPath, 'utf8');
  const rows = parseUsersFromYaml(yamlText, slicediceUserSchema, {
    allowEmptyRequiredKeys: ['email', 'phone'],
  }) as SlicediceUser[];

  const filledFromFaker = rows.map((u, i) => fillBlankEmailAndPhoneWithFaker(u, i)).some(Boolean);
  if (filledFromFaker) {
    writeSlicediceUsersYamlFile(usersPath, rows, yamlText);
    console.log(`Wrote generated email/phone to ${usersPath}`);
  }

  console.log(`seed fromLocal=${fromLocal}`);
  console.log(`BASE_URL=${base}`);
  console.log(`USERS_FILE=${usersPath} (${rows.length} row(s))`);

  for (const u of rows) {
    const label = `${u.email} (${u.phone})`;
    process.stdout.write(`${label} … `);
    if (await canLogin(base, u)) {
      console.log('already present (login ok), skip');
      continue;
    }
    await registerUser(base, u);
    console.log('registered (or duplicate treated as ok)');
  }

  console.log('Done.');
}

void main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
