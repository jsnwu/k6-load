import { Locator } from 'k6/browser';
import { BasePage } from './base.page';

export class MenuPage extends BasePage {
  static readonly path = '/menu';
  readonly addToCartButton: Locator = this.page.getByRole('button', { name: 'Add to Cart' });
  readonly notFoundHeading: Locator = this.page.getByRole('heading', {
    name: /This page could not be found\.?/,
  });

  async addToCart(index: number): Promise<void> {
    await this.addToCartButton.nth(index).click();
  }

  async waitForHasItems(): Promise<number> {
    await this.addToCartButton.first().waitFor({ state: 'visible' });;
    return await this.addToCartButton.count();
  }

  async addAllItemsToCart(): Promise<void> {
    console.log('adding all to cart');
    console.log('addToCartButton count: ', await this.addToCartButton.count());
    for (let i = 0; i < await this.addToCartButton.count(); i++) {
      await this.addToCart(i);
      await this.page.waitForTimeout(200);
    }
  }

  async waitForLoaded(): Promise<void> {
    await this.waitForHasItems();
  }
}

