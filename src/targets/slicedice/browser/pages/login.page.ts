import { Locator } from 'k6/browser';
import { BasePage } from './base.page';

export class LoginPage extends BasePage {
  // These inputs use `id="..."` (not `data-testid`), so `getByTestId(...)` will not match them.
  readonly phoneInput: Locator = this.page.locator('#account-phone');
  readonly passwordInput: Locator = this.page.locator('#account-password');
  readonly submitButton: Locator = this.page.getByRole('button', { name: 'Submit' });

  /** Default route to the sign-in view (override with BROWSER_LOGIN_PATH). */
  static readonly defaultPath = '/account';

  async goto(loginPath: string = LoginPage.defaultPath): Promise<void> {
    await this.withFlow('LoginPage', async () => {
      await this.page.goto(this.absolutePath(loginPath), {
        waitUntil: 'domcontentloaded',
        timeout: 30_000,
      });
    });
  }

  async login(phone: string, password: string): Promise<void> {
    await this.withFlow('LoginPage', async () => {
      await this.phoneInput.fill(phone);
      await this.passwordInput.fill(password);
      await this.submitButton.click();
      await this.page.waitForLoadState('networkidle');
    });
  }

  async waitForLoaded(timeoutMs: number = 30_000): Promise<void> {
    await this.page.waitForURL(/\/account(\/|$)/, { timeout: timeoutMs });
    await this.page.waitForLoadState('networkidle');
  }
}
