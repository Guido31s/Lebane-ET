import { Page } from '@playwright/test';
import { hideIntercom } from '../utils/interceptors';
import { selectAutocompleteByDataCy } from '../utils/mui-autocomplete';

export class ProjectCreatePage {
  // ── Locators ──
  private logo = this.page.locator('header a, [class*="logo"], button:has(svg), a[href="/"]').first();
  private addProjectBtn = this.page.getByRole('button', { name: /agregar proyecto/i }).first();
  private addProjectText = this.page.getByText(/agregar.*proyecto/i).first();
  private projectNameInput = this.page.locator('[data-cy="new-renderer-field-nombreProyecto"]');
  private calleInput = this.page.locator('[data-cy="new-renderer-field-calle"]');
  private numeroInput = this.page.locator('[data-cy="new-renderer-field-numeroPuerta"]');
  private fechaFinInput = this.page.locator('[data-cy="new-renderer-field-fechaFin"]');
  private razonSocialInput = this.page.locator('input[placeholder="Escribí para buscar o crear"]');
  private registerBtn = this.page.getByRole('button', { name: 'Registrar' });
  private nameInputFallback = this.page.locator('input[name="nombreProyecto"]');

  constructor(private page: Page) {}

  async clickAddProjectHeader(): Promise<void> {
    if (await this.logo.isVisible({ timeout: 3000 }).catch(() => false)) {
      await this.logo.click();
    } else {
      await this.page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    }
    await this.page.waitForTimeout(3000);
    await hideIntercom(this.page);
    await this.page.keyboard.press('Escape');
    await this.page.waitForTimeout(500);

    if (await this.addProjectBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await this.addProjectBtn.click();
    } else if (await this.addProjectText.isVisible({ timeout: 3000 }).catch(() => false)) {
      await this.addProjectText.click();
    } else {
      console.log('Botón no encontrado, URL:', this.page.url());
      throw new Error('No se encontró botón Agregar proyecto');
    }
    await this.page.waitForLoadState('networkidle');
    await this.nameInputFallback.waitFor({ state: 'visible', timeout: 10000 });
  }

  async fillProjectForm(): Promise<string> {
    const projectName = `Proyecto QA Automatizado ${Date.now()}`;
    await hideIntercom(this.page);
    await this.page.keyboard.press('Escape');
    await this.page.waitForTimeout(500);

    await this.projectNameInput.fill(projectName);
    await this.page.waitForTimeout(500);

    await selectAutocompleteByDataCy(this.page, 'new-renderer-field-moneda', 'ARS');
    await this.page.waitForTimeout(500);

    await selectAutocompleteByDataCy(this.page, 'new-renderer-field-pais', 'Argentina');
    await this.page.waitForTimeout(500);

    await selectAutocompleteByDataCy(this.page, 'new-renderer-field-estado', '');
    await this.page.waitForTimeout(500);

    await selectAutocompleteByDataCy(this.page, 'new-renderer-field-ciudad', '');
    await this.page.waitForTimeout(500);

    await this.calleInput.fill('Calle Falsa 123');
    await this.page.waitForTimeout(300);

    await this.numeroInput.fill('123');
    await this.page.waitForTimeout(300);

    await this.fechaFinInput.fill('31/12/2026');
    await this.page.waitForTimeout(500);

    await selectAutocompleteByDataCy(this.page, 'new-renderer-field-tipoConstruccion', '');
    await this.page.waitForTimeout(500);

    await selectAutocompleteByDataCy(this.page, 'new-renderer-field-modalidadAjuste', '');
    await this.page.waitForTimeout(500);

    if (await this.razonSocialInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await this.razonSocialInput.click({ force: true });
      await this.page.waitForTimeout(1000);
      const firstOption = this.page.locator('[role="option"]').first();
      await firstOption.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
      await firstOption.click().catch(() => {});
      await this.page.waitForTimeout(1000);
    }

    return projectName;
  }

  async submit(): Promise<void> {
    await hideIntercom(this.page);
    await this.registerBtn.waitFor({ state: 'visible', timeout: 10000 });
    await this.registerBtn.click({ force: true });
    await this.page.waitForLoadState('networkidle');
  }

  async waitForProjectCreated(): Promise<string> {
    await this.page.waitForURL(/\/proyecto\//, { timeout: 30000 });
    await this.page.waitForTimeout(3000);
    await hideIntercom(this.page);
    return this.getProjectId();
  }

  getProjectId(): string {
    return this.page.url().match(/\/proyecto\/(\d+)/)?.[1] || '';
  }
}
