import type { Page } from 'k6/browser';

import { browserFlowDuration } from '../metrics/flow';

export abstract class BasePage {
  constructor(
    readonly page: Page,
    readonly baseUrl: string,
  ) {}

  /**
   * Wrap async browser work in a logical flow name for metrics.
   * Do not use `group()` here: it does not keep tags across `await` boundaries for browser APIs
   * (see https://k6.io/docs/javascript-api/k6/group/ — avoid async inside group).
   * Instead we record a tagged {@link browserFlowDuration} sample per flow.
   */
  protected async withFlow<T>(flow: string, fn: () => Promise<T>): Promise<T> {
    const start = Date.now();
    try {
      return await fn();
    } finally {
      browserFlowDuration.add(Date.now() - start, { flow });
    }
  }

  protected absolutePath(path: string): string {
    const p = path.startsWith('/') ? path : `/${path}`;
    return `${this.baseUrl.replace(/\/$/, '')}${p}`;
  }
}
