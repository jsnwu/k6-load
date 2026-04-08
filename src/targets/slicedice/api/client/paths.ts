/**
 * Path constants for the slicedice HTTP API.
 * Hand-maintained; intended to be replaceable or mergeable from an OpenAPI/Swagger spec later.
 */
export const paths = {
  health: '/health',
  register: '/api/auth/register',
  login: '/api/auth/login',
  me: '/api/auth/me',
  address: '/api/auth/addresses',
  menu: '/api/menu/items',
} as const;
