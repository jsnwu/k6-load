import { Locator } from 'k6/browser';
import { BasePage } from './base.page';

export class HomePage extends BasePage {
  readonly welcomeLink: Locator = this.page.locator('a[href="/account"]', { hasText: 'Welcome'});



  async goto(timeoutMs: number = 30_000): Promise<void> {
    await this.withFlow('HomePage', async () => {
      await this.page.goto(this.absolutePath('/'), {
        waitUntil: 'networkidle',
        timeout: timeoutMs,
      });
    });
  }

  async waitForLoaded(timeoutMs: number = 30_000): Promise<void> {
    await this.page.waitForURL(/\/($|\\?)/, { timeout: timeoutMs });
    await this.page.waitForLoadState('networkidle');
  }
}
