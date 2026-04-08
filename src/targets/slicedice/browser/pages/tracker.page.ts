import { BasePage } from './base.page';

export class TrackerPage extends BasePage {
  static readonly path = '/track-order';

  async waitForLoaded(timeoutMs: number = 30_000): Promise<void> {
    await this.page.waitForURL(/\/track-order(\/|$)/, { timeout: timeoutMs });
    await this.page.waitForLoadState('networkidle');
  }
}

