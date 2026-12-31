import type { Locator, Page } from '@playwright/test';

export class LoginPage {
  readonly heading: Locator;
  readonly username: Locator;
  readonly password: Locator;
  readonly signIn: Locator;
  readonly toast: Locator;
  readonly language: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Log in to your Personal Account' });
    this.username = page.locator('#username');
    this.password = page.locator('#password');
    this.signIn = page.locator('form button[type="submit"]');
    this.toast = page.locator('.Toastify__toast--error');
    this.language = page.getByRole('button', { name: /Select Application Languages/ });
  }

  async open() {
    await this.page.goto('/login');
    await this.heading.waitFor();
  }

  async login(username: string, password: string) {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.signIn.click();
  }

  link(name: string | RegExp) {
    return this.page.getByRole('link', { name });
  }

  /** Built-in browser validation state of a field. */
  validity(field: Locator) {
    return field.evaluate((el: HTMLInputElement) => ({
      valid: el.validity.valid,
      missing: el.validity.valueMissing,
      badFormat: el.validity.typeMismatch,
    }));
  }
}
