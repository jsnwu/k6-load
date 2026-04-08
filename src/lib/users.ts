import { load as yamlLoad } from 'js-yaml';

/**
 * Describes required vs optional string fields for YAML user rows.
 * Other targets can define their own schema and pass it to {@link parseUsersFromYaml} / {@link createUserPoolFromYamlText}.
 */
export interface UserSchemaSpec {
  readonly requiredKeys: readonly string[];
  readonly optionalKeys?: readonly string[];
}

export type ParseUsersYamlOptions = {
  /**
   * Required keys that may be missing or whitespace-only in YAML; stored as `""` for callers to fill
   * (e.g. seed script with Faker, k6 pool with deterministic placeholders).
   */
  allowEmptyRequiredKeys?: readonly string[];
};

/**
 * Parse a YAML document that must be a top-level array of objects.
 * Each object is coerced to string values; missing required keys throw.
 */
export function parseUsersFromYaml(
  yamlText: string,
  schema: UserSchemaSpec,
  options?: ParseUsersYamlOptions,
): Record<string, string>[] {
  const requiredKeys = schema.requiredKeys;
  const optionalKeys = schema.optionalKeys ?? [];
  const emptyOk = new Set(options?.allowEmptyRequiredKeys ?? []);

  const doc = yamlLoad(yamlText) as unknown;
  if (!Array.isArray(doc)) {
    throw new Error('Users YAML must be a top-level array of objects');
  }

  const out: Record<string, string>[] = [];

  for (let i = 0; i < doc.length; i++) {
    const row = doc[i];
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      throw new Error(`Users[${i}]: expected an object`);
    }
    const src = row as Record<string, unknown>;
    const user: Record<string, string> = {};

    for (const k of requiredKeys) {
      const v = src[k];
      const raw = v === undefined || v === null ? '' : String(v).trim();
      if (raw === '' && !emptyOk.has(k)) {
        throw new Error(`Users[${i}]: missing or empty required field "${k}"`);
      }
      user[k] = raw;
    }

    for (const k of optionalKeys) {
      const v = src[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        user[k] = String(v);
      }
    }

    out.push(user);
  }

  return out;
}

export function createUserPoolFromYamlText<T extends Record<string, string>>(
  yamlText: string,
  schema: UserSchemaSpec,
): UserPool<T> {
  const rows = parseUsersFromYaml(yamlText, schema);
  if (rows.length === 0) {
    throw new Error('User pool: YAML array must contain at least one user');
  }
  return new UserPool(rows as T[]);
}

/**
 * Round-robin access for load tests.
 *
 * For **ramping-vus**, use {@link UserPool.forActiveSlots} with k6
 * `execution.instance.vusActive` so each concurrent VU maps to one of the first
 * `vusActive` logical slots (0..vusActive-1), then the pool recycles:
 * slot `s` uses `users[s % pool.length]`.
 */
export class UserPool<T extends Record<string, string>> {
  constructor(private readonly users: ReadonlyArray<T>) {}

  get length(): number {
    return this.users.length;
  }

  /**
   * Map a 1-based VU id to pool rows by **current concurrent VU count** (e.g. k6
   * `instance.vusActive`). With target=2, VU 1→slot 0, VU 2→slot 1; with target=4
   * and a 2-row pool, slots map to users 0,1,0,1.
   */
  forActiveSlots(vu: number, activeVuCount: number): T {
    const k = Math.max(1, activeVuCount);
    const slot = ((vu - 1) % k + k) % k;
    return this.at(slot);
  }

  /** Direct modulo on pool length only (ignores stage concurrency). Prefer {@link forActiveSlots} for ramping stages. */
  forVu(vu: number): T {
    return this.at(vu - 1);
  }

  at(index: number): T {
    const n = this.users.length;
    const idx = ((index % n) + n) % n;
    return this.users[idx];
  }
}
