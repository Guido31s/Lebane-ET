import { Page } from '@playwright/test';
import { selectAutocompleteByDataCy } from '../utils/mui-autocomplete';
import { hideIntercom } from '../utils/interceptors';

export interface AreasConfigData {
  currency?: string;
  pricePerM2?: string;
  expectedYield?: string;
  floors?: string;
  basements?: string;
  tipologias?: string;
  unitsPerFloor?: string;
  garages?: string;
  priceListName?: string;
}

export class UnitsPage {
  // ── Locators ──
  private pricePerM2Input = this.page.locator('input[name="precioListaMetroCuadrado"]');
  private yieldInput = this.page.locator('input[name="gananciaEsperada"]');
  private floorsInput = this.page.locator('input[name="pisos"]');
  private basementsInput = this.page.locator('input[name="subsuelos"]');
  private unitsPerFloorInput = this.page.locator('input[name="unidadesPorPiso"]');
  private garagesInput = this.page.locator('input[name="cantidadCocheras"]');
  private priceListNameInput = this.page.locator('input[name="versionListaPrecios"]');
  private saveButton = this.page.getByRole('button', { name: 'Guardar' });
  private adicionarBtn = this.page.getByRole('button', { name: 'Agregar fila', exact: true });
  private unidadesTab = this.page.locator('[role="tab"]').filter({ hasText: 'Unidades' });
  private filasText = this.page.locator('text=/\\d+ filas/');
  private templatesBtn = this.page.getByRole('button', { name: 'Templates' });
  private cargarTemplateBtn = this.page.getByRole('button', { name: 'Cargar Template de Unidades', exact: true });
  private fileInput = this.page.locator('input[type="file"]').first();
  private uploadBtn = this.page.getByRole('button', { name: 'Cargar', exact: true });
  private snackbar = this.page.locator('[role="alert"]').first();
  private valorInput = this.page.locator('input[placeholder="Valor..."]');
  private dataRows = this.page.locator('tbody tr, [role="rowgroup"] tr');
  private confirmBtn = this.page.getByRole('button', { name: 'Confirmar' });
  private reportModal = this.page.locator('#error-report-modal-title, h6:has-text("reporte de template")').first();
  private cerrarBtn = this.page.getByRole('button', { name: 'Cerrar' });
  private cancelarBtn = this.page.getByRole('button', { name: 'Cancelar' });

  constructor(private page: Page) {}

  async isConfigFormVisible(): Promise<boolean> {
    return this.pricePerM2Input.isVisible({ timeout: 5000 }).catch(() => false);
  }

  async dismissReportModal(): Promise<void> {
    if (await this.reportModal.isVisible({ timeout: 3000 }).catch(() => false)) {
      if (await this.cerrarBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await this.cerrarBtn.click();
      } else if (await this.cancelarBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await this.cancelarBtn.click();
      } else {
        await this.page.keyboard.press('Escape');
      }
      await this.page.waitForTimeout(2000);
      await hideIntercom(this.page);
    }
  }

  async reloadAndGoToUnidadesTab(): Promise<void> {
    await this.page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(3000);
    await hideIntercom(this.page);
    await this.clickUnidadesTab();
    await this.page.waitForTimeout(3000);
  }

  async navigate(projectId: string): Promise<void> {
    await hideIntercom(this.page);

    await this.page.goto(`/proyecto/${projectId}`, { waitUntil: 'domcontentloaded' });
    await this.page.waitForTimeout(3000);
    await hideIntercom(this.page);

    await this.page.evaluate((id) => {
      const links = document.querySelectorAll('a[href*="/areas"]');
      for (const link of links) {
        if (link.textContent?.includes('Unidades')) {
          (link as HTMLAnchorElement).click();
          return;
        }
      }
      window.history.pushState({}, '', `/proyecto/${id}/areas`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, projectId);
    await this.page.waitForTimeout(4000);

    await hideIntercom(this.page);
  }

  async fillConfigForm(data: AreasConfigData): Promise<void> {
    const { pricePerM2, floors, tipologias, unitsPerFloor } = data;

    await hideIntercom(this.page);

    if (pricePerM2) {
      await this.pricePerM2Input.fill(pricePerM2);
    }
    if (floors) {
      await this.floorsInput.fill(floors);
    }
    if (tipologias) {
      await selectAutocompleteByDataCy(this.page, 'new-renderer-field-tipologias', tipologias);
    }
    if (unitsPerFloor) {
      await this.unitsPerFloorInput.fill(unitsPerFloor);
    }
  }

  async save(): Promise<void> {
    await hideIntercom(this.page);
    await this.saveButton.click({ force: true });
    await this.page.waitForTimeout(3000);
  }

  async clickUnidadesTab(): Promise<void> {
    await hideIntercom(this.page);
    await this.unidadesTab.click({ force: true });
    await this.page.waitForTimeout(2000);
  }

  async scrollGridToTop(): Promise<void> {
    await this.page.evaluate(() => {
      const scroller = document.querySelector('.MuiDataGrid-virtualScroller');
      if (scroller) { scroller.scrollTop = 0; return; }
      const all = document.querySelectorAll('*');
      for (const el of all) {
        const style = window.getComputedStyle(el);
        if ((style.overflow === 'auto' || style.overflow === 'scroll') && el.scrollHeight > el.clientHeight) {
          el.scrollTo(0, 0);
          return;
        }
      }
    });
    await this.page.waitForTimeout(1500);
  }

  async editUnitPrice(unitName: string, price: string): Promise<string> {
    await hideIntercom(this.page);

    await this.page.evaluate((name) => {
      const rows = document.querySelectorAll('tr, [role="row"]');
      for (const row of rows) {
        const cells = row.querySelectorAll('td, [role="cell"]');
        if (cells.length > 12 && cells[1]?.textContent?.trim() === name) {
          row.scrollIntoView({ block: 'center' });
          return;
        }
      }
    }, unitName);
    await this.page.waitForTimeout(1500);

    const row = this.page.locator('tr, [role="row"]').filter({ hasText: unitName }).first();
    await row.waitFor({ state: 'attached', timeout: 10000 });

    await row.locator('td, [role="cell"]').nth(12).click();
    await this.page.waitForTimeout(1500);

    await this.valorInput.waitFor({ timeout: 5000 });
    await this.valorInput.fill(price);
    await this.page.keyboard.press('Enter');
    await this.page.waitForTimeout(2000);
    await hideIntercom(this.page);

    const displayed = await this.getUnitPrice(unitName);
    return displayed || '';
  }

  async getUnitPrice(unitName: string): Promise<string | null> {
    return this.page.evaluate((name) => {
      const allRows = document.querySelectorAll('tr, [role="row"]');
      for (const row of allRows) {
        const cells = row.querySelectorAll('td, [role="cell"]');
        if (cells.length > 13 && cells[1]?.textContent?.trim() === name) {
          return cells[12]?.textContent?.trim() || null;
        }
      }
      return null;
    }, unitName);
  }

  async addUnit(unitName: string): Promise<string> {
    await hideIntercom(this.page);
    const beforeCount = await this.getGridRowCount();
    await this.adicionarBtn.click({ force: true });
    await this.page.waitForTimeout(2000);

    const afterCount = await this.getGridRowCount();
    if (afterCount <= beforeCount) {
      throw new Error(`No new row appeared after clicking Adicionar. Before: ${beforeCount}, After: ${afterCount}`);
    }

    const count = await this.dataRows.count();
    const newRow = this.dataRows.nth(count - 1);

    await hideIntercom(this.page);

    await newRow.locator('td, [role="cell"]').nth(1).click({ force: true });
    await this.page.waitForTimeout(1500);

    await this.valorInput.waitFor({ timeout: 5000 });
    await this.valorInput.fill(unitName);
    await this.page.waitForTimeout(500);

    await this.page.keyboard.press('Enter');
    await this.page.waitForTimeout(2000);

    const snackbar = await this.waitForSnackbar('creada', 10000).catch(() => '');
    return snackbar;
  }

  async deleteUnit(unitName: string): Promise<void> {
    await hideIntercom(this.page);

    const found = await this.page.evaluate((name) => {
      const rows = document.querySelectorAll('tr, [role="row"]');
      for (const row of rows) {
        if (row.textContent?.includes(name)) {
          (row as HTMLElement).scrollIntoView({ block: 'center' });
          return true;
        }
      }
      return false;
    }, unitName);
    if (!found) throw new Error(`Unit "${unitName}" not found for deletion`);
    await this.page.waitForTimeout(1000);

    const row = this.page.locator('tr, [role="row"]').filter({ hasText: unitName }).first();
    await row.waitFor({ state: 'attached', timeout: 5000 });

    const deleteBtn = row.locator('td, [role="cell"]').last().locator('button').last();
    await deleteBtn.waitFor({ state: 'visible', timeout: 5000 });
    await deleteBtn.click({ force: true });
    await this.page.waitForTimeout(1500);

    if (await this.confirmBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await this.confirmBtn.click({ force: true });
      await this.page.waitForTimeout(3000);
    }
  }

  async deleteRandomUnit(): Promise<string> {
    await hideIntercom(this.page);
    await this.scrollGridToTop();

    const visibleNames = await this.page.evaluate(() => {
      const rows = document.querySelectorAll('tr, [role="row"]');
      const names: string[] = [];
      for (const row of rows) {
        const cells = row.querySelectorAll('td, [role="cell"]');
        if (cells.length >= 2) {
          const name = cells[1]?.textContent?.trim();
          if (name) names.push(name);
        }
      }
      return names;
    });

    if (visibleNames.length === 0) throw new Error('No visible units to delete');

    const target = visibleNames[Math.floor(Math.random() * visibleNames.length)];
    await this.deleteUnit(target);
    return target;
  }

  async getGridRowCount(): Promise<number> {
    const text = await this.filasText.textContent({ timeout: 5000 }).catch(() => '0 filas');
    const match = text?.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  async clickTemplatesBtn(): Promise<void> {
    await this.templatesBtn.waitFor({ state: 'visible', timeout: 10000 });
    await this.templatesBtn.click();
    await this.page.waitForTimeout(2000);
  }

  async clickCargarTemplateUnidades(): Promise<void> {
    await this.cargarTemplateBtn.waitFor({ state: 'visible', timeout: 10000 });
    await this.cargarTemplateBtn.click();
    await this.page.waitForTimeout(2000);
  }

  async uploadUnitsTemplate(filePath: string): Promise<{ success: boolean; message?: string }> {
    await this.clickCargarTemplateUnidades();
    await this.page.waitForTimeout(2000);

    await this.fileInput.waitFor({ state: 'attached', timeout: 8000 });
    await this.fileInput.setInputFiles(filePath);
    await this.page.waitForTimeout(2000);

    if (await this.uploadBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await this.uploadBtn.click();
      await this.page.waitForTimeout(3000);
    }

    const snackbar = await this.waitForSnackbar(undefined, 15000).catch(() => '');
    const success = snackbar.toLowerCase().includes('correctamente') || snackbar.toLowerCase().includes('exito');
    return { success, message: snackbar.substring(0, 200) };
  }

  async waitForSnackbar(expectedText?: string, timeout = 8000): Promise<string> {
    await this.snackbar.waitFor({ state: 'visible', timeout });
    const text = await this.snackbar.textContent() || '';
    if (expectedText) {
      const ok = text.toLowerCase().includes(expectedText.toLowerCase());
      if (!ok) {
        console.log(`Snackbar visible but text mismatch. Got: "${text.substring(0, 100)}", expected: "${expectedText}"`);
      }
    }
    return text;
  }
}
