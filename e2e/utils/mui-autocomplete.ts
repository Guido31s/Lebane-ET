import { Page } from '@playwright/test';
import { hideIntercom } from './interceptors';

export async function selectAutocompleteByDataCy(
  page: Page,
  dataCy: string,
  optionText: string,
): Promise<void> {
  await hideIntercom(page);
  const input = page.locator(`[data-cy="${dataCy}"]`);
  if (await input.isDisabled().catch(() => false)) return;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await input.click({ force: true });
  await page.waitForTimeout(3000);

  if (!optionText) {
    const firstOption = page.locator('[role="option"]').first();
    await firstOption.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    await firstOption.click().catch(() => {});
  } else {
    const option = page.getByRole('option', { name: optionText, exact: true }).first();
    await option.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {
      page.locator('[role="option"]').filter({ hasText: optionText }).first().click({ force: true }).catch(() => {});
      return;
    });
    await option.click().catch(() => {});
  }
  await page.waitForTimeout(2000);
}
