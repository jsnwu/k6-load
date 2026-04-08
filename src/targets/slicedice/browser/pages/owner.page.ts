import { BasePage } from './base.page';

export class OwnerPage extends BasePage {
  /**
   * Owner UI route varies by app; keep this permissive and rely on UI-specific assertions later.
   * If your app has a stable owner URL, tighten this regex.
   */
  async waitForLoaded(timeoutMs: number = 30_000): Promise<void> {
    await this.page.waitForURL(/\/(owner|admin)(\/|$)/, { timeout: timeoutMs });
    await this.page.waitForLoadState('networkidle');
  }
}

