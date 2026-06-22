import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { ProjectCreatePage } from '../pages/ProjectCreatePage';
import { UnitsPage } from '../pages/UnitsPage';
import { hideIntercom } from '../utils/interceptors';
import * as path from 'path';

test.describe("Flujo completo - Lista de Precios", () => {
  test.setTimeout(300000);

  test("TC01 a TC07", async ({ page }) => {
    const login = new LoginPage(page);
    const units = new UnitsPage(page);
    const projectCreate = new ProjectCreatePage(page);

    // ── 1. Login ──
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear()).catch(() => {});
    await login.goto();
    await login.login();
    await page.waitForTimeout(5000);
    await hideIntercom(page);

    // ── 2. Crear proyecto ──
    await projectCreate.clickAddProjectHeader();
    const projectName = await projectCreate.fillProjectForm();
    await projectCreate.submit();
    const projectId = await projectCreate.waitForProjectCreated();
    expect(projectId).toBeTruthy();
    console.log(`Proyecto creado: "${projectName}" ID: ${projectId}`);

    // ── 3. Sidebar → Comercial → Unidades ──
    await units.navigate(projectId);
    await hideIntercom(page);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);

    // ── 4. Completar formulario de áreas ──
    if (await units.isConfigFormVisible()) {
      await units.fillConfigForm({
        pricePerM2: '1',
        floors: '1',
        tipologias: 'Monoambiente',
        unitsPerFloor: '1',
      });
      await units.save();
      await units.waitForSnackbar('creadas', 10000);
      console.log('Lista de precios creada');
      await page.waitForTimeout(3000);
    }

    // ── 5. Ir a Unidades tab ──
    await units.clickUnidadesTab();
    await page.waitForTimeout(2000);
    await hideIntercom(page);

    // ── 6. Cargar template ──
    const templatePath = path.resolve(__dirname, '../../template_ejemplo_01 (1).xlsx');
    await units.clickTemplatesBtn();
    const uploadResult = await units.uploadUnitsTemplate(templatePath);
    console.log('Template:', uploadResult);
    expect(uploadResult.success).toBeTruthy();
    await page.waitForTimeout(3000);

    await units.dismissReportModal();
    await units.reloadAndGoToUnidadesTab();

    const rowCountAfterUpload = await units.getGridRowCount();
    console.log(`Filas después del template: ${rowCountAfterUpload}`);

    // ── 7. Agregar unidad ──
    const unitName = '123';
    const snackbarAdd = await units.addUnit(unitName);
    console.log('Unidad agregada:', snackbarAdd);

    // ── 8. Eliminar todo ──
    let safety = 2000;
    while (safety-- > 0) {
      const count = await units.getGridRowCount().catch(() => 0);
      if (count === 0) {
        console.log('Grilla vacía');
        break;
      }
      console.log(`Eliminando fila... (quedan ${count})`);
      await units.deleteRandomUnit();
      await units.scrollGridToTop();
      await page.waitForTimeout(2000);
      await hideIntercom(page);
    }

    const finalCount = await units.getGridRowCount();
    expect(finalCount).toBe(0);
    console.log('Test completo');
  });
});
