declare module 'https://jslib.k6.io/k6-testing/0.6.1/index.js' {
  /**
   * Minimal typing shim for k6 jslib URL imports.
   *
   * Runtime: k6 can import this URL directly.
   * TypeScript/Node: needs a declaration so `tsc` can resolve the module specifier.
   */
  export const expect: any;
}

