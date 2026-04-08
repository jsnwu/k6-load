import { Locator } from 'k6/browser';
import { BasePage } from './base.page';
import { CartPage } from './cart.page';
import { HomePage } from './home.page';
import { LoginPage } from './login.page';
import { MenuPage } from './menu.page';
import { OwnerPage } from './owner.page';
import { TrackerPage } from './tracker.page';

/**
 * Primary site header (`nav.top-nav`). Desktop and mobile variants share this root.
 */
export class TopNavPage extends BasePage {
  readonly mobileMenuButton: Locator = this.page.locator('button.top-nav-mobile-menu-btn');

  readonly homeLink: Locator = this.page.getByRole('link', { name: 'Home' }).first();
  readonly menuLink: Locator = this.page.locator('a[href="/menu"]').first();
  readonly trackerLink: Locator = this.page.locator('a[href="/track-order"]').first();
  readonly brandLink: Locator = this.page.locator('a.top-nav-brand[href="/"]').first();
  readonly ownerButton: Locator = this.page.locator('button[type="button"]').first();
  readonly accountLink: Locator = this.page.locator('a[href="/account"]').first();
  readonly welcomeLink: Locator = this.page.locator('a[href="/account"]', { hasText: 'Welcome'});
  readonly itemsInCart: Locator = this.page.locator('.top-nav-cart-count');

  readonly cartLink: Locator = this.page.locator('a.top-nav-cart-link[href="/cart"]');

  async gotoHome(useClick: boolean = false): Promise<HomePage> {
    return this.withFlow('HomePage', async () => {
      const dest = new HomePage(this.page, this.baseUrl);      
      if (useClick) 
        await this.homeLink.click();
      else
        await this.page.goto(this.absolutePath('/'));
      await dest.waitForLoaded();
      return dest;
    });
  }

  async gotoMenu(useClick: boolean = false): Promise<MenuPage> {
    return this.withFlow('MenuPage', async () => {
      const dest = new MenuPage(this.page, this.baseUrl);
      if (useClick) 
        await this.menuLink.click();
      else
        await this.page.goto(this.absolutePath('/menu'));
      await dest.waitForLoaded();
      return dest;
    });
  }

  async gotoTracker(useClick: boolean = false): Promise<TrackerPage> {
    return this.withFlow('TrackerPage', async () => {
      const dest = new TrackerPage(this.page, this.baseUrl);
      if (useClick) 
        await this.trackerLink.click();
      else
        await this.page.goto(this.absolutePath('/track-order'));
      await dest.waitForLoaded();
      return dest;
    });
  }

  async gotoAccount(useClick: boolean = false): Promise<LoginPage> {
    return this.withFlow('LoginPage', async () => {
      const dest = new LoginPage(this.page, this.baseUrl);
      if (useClick) 
        await this.accountLink.click();
      else
        await this.page.goto(this.absolutePath('/account'));
      await dest.waitForLoaded();
      return dest;
    });
  }

  async gotoCart(useClick: boolean = false): Promise<CartPage> {
    return this.withFlow('CartPage', async () => {
      const dest = new CartPage(this.page, this.baseUrl);
      if (useClick) 
        await this.cartLink.click();
      else
        await this.page.goto(this.absolutePath('/cart'));
      await dest.waitForLoaded();
      return dest;
    });
  }

  async gotoOwner(): Promise<OwnerPage> {
    return this.withFlow('OwnerPage', async () => {
      const dest = new OwnerPage(this.page, this.baseUrl);
      await this.ownerButton.click();
      await dest.waitForLoaded();
      return dest;
    });
  }

  async getItemsInCart(): Promise<number> {
    if(await this.itemsInCart.isVisible()) {
      return parseInt(await this.itemsInCart.innerText());
    }
    return 0;
  }
}
