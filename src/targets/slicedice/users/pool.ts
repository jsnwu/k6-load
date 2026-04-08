/**
 * Init context: reads {@link __ENV.USERS_FILE} via k6 `open()`.
 * Blank email/phone rows get deterministic placeholders (no Faker in k6 bundle).
 */
import { parseUsersFromYaml, UserPool } from '../../../lib/users';
import { slicediceUserSchema, type SlicediceUser } from './schema';

function requireUsersFilePath(): string {
  const p = __ENV.USERS_FILE;
  if (!p?.trim()) {
    throw new Error('Missing required env USERS_FILE (path to users YAML, e.g. ./src/targets/slicedice/data/users.yaml)');
  }
  return p.trim();
}

function fillPoolPlaceholderIdentity(u: SlicediceUser, index: number): void {
  if (!u.email.trim()) {
    u.email = `k6-pool-${index}@load.placeholder`;
  }
  if (!u.phone.trim()) {
    u.phone = `9${(index % 1_000_000_000).toString().padStart(9, '0')}`;
  }
}

const yamlText = open(requireUsersFilePath());

const poolRows = parseUsersFromYaml(yamlText, slicediceUserSchema, {
  allowEmptyRequiredKeys: ['email', 'phone'],
}) as SlicediceUser[];

for (let i = 0; i < poolRows.length; i++) {
  fillPoolPlaceholderIdentity(poolRows[i], i);
}

if (poolRows.length === 0) {
  throw new Error('User pool: YAML array must contain at least one user');
}

export const slicediceUserPool = new UserPool<SlicediceUser>(poolRows);
