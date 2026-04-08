import { BasePage } from './base.page';

export class CartPage extends BasePage {
  static readonly path = '/cart';

  async waitForLoaded(timeoutMs: number = 30_000): Promise<void> {
    await this.page.waitForURL(/\/cart(\/|$)/, { timeout: timeoutMs });
    await this.page.waitForLoadState('networkidle');
  }
}

