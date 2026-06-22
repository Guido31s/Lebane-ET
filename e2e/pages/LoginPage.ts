import { Page } from '@playwright/test';
import { CREDENTIALS } from '../fixtures/test-data';

export class LoginPage {
  private emailInput = this.page.getByPlaceholder('ejemplo@compañia.com');
  private passwordInput = this.page.getByPlaceholder('Contraseña');
  private loginButton = this.page.getByRole('button', { name: 'Ingresar' });

  constructor(private page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/');
  }

  async login(email?: string, password?: string): Promise<void> {
    await this.emailInput.fill(email ?? CREDENTIALS.email);
    await this.passwordInput.fill(password ?? CREDENTIALS.password);
    await this.loginButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  async isLoggedIn(): Promise<boolean> {
    return this.page.getByText('Agregar primer proyecto').isVisible({ timeout: 5000 }).catch(() => false);
  }
}
