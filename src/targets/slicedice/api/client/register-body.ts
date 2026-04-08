import type { SlicediceUser } from '../../users/schema';

/**
 * JSON body for POST /api/auth/register — same keys as the browser (email, full_name, phone_number, password).
 */
export function slicediceRegisterRequestBody(user: SlicediceUser): Record<string, string> {
  const full_name =
    (user.full_name && user.full_name.trim()) ||
    user.email.split('@')[0] ||
    'user';
  return {
    email: user.email,
    full_name,
    phone_number: user.phone,
    password: user.password,
  };
}
