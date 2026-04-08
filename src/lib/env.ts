/** Read env var with UPPER_SNAKE prefix, e.g. SLICEDICE_BASE_URL */
export function envPrefixed(prefix: string, key: string): string | undefined {
  const name = `${prefix}_${key}`;
  return __ENV[name];
}

export function requirePrefixed(prefix: string, key: string): string {
  const v = envPrefixed(prefix, key);
  if (!v) {
    throw new Error(`Missing required env ${prefix}_${key}`);
  }
  return v;
}

export function loadTestType(): string | undefined {
  return __ENV.LOAD_TEST_TYPE;
}

export function testRunId(): string | undefined {
  return __ENV.TEST_RUN_ID;
}

export function requireBaseUrl(): string {
  const v = __ENV.BASE_URL;
  if (!v) {
    throw new Error('Missing required env BASE_URL');
  }
  return v.replace(/\/$/, '');
}