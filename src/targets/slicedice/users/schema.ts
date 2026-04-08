import type { UserSchemaSpec } from '../../../lib/users';

/** Slicedice user rows — extend optional list here if APIs need more fields. */
export const slicediceUserSchema: UserSchemaSpec = {
  requiredKeys: ['role', 'email', 'phone', 'password'],
  optionalKeys: ['full_name', 'street', 'city', 'state', 'credit_card'],
};

export type SlicediceUser = {
  role: string;
  email: string;
  phone: string;
  password: string;
  full_name?: string;
  street?: string;
  city?: string;
  state?: string;
  credit_card?: string;
};
