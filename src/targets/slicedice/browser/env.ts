/**
 * Browser UI base URL is separate from API `BASE_URL` (e.g. app on :3000, API on :8000).
 */
export function requireBrowserBaseUrl(): string {
  const v = __ENV.BROWSER_BASE_URL?.trim() || __ENV.FRONTEND_BASE_URL?.trim();
  if (!v) {
    throw new Error(
      'Set BROWSER_BASE_URL (or FRONTEND_BASE_URL) to the web app origin, e.g. http://localhost:3000',
    );
  }
  return v.replace(/\/$/, '');
}
