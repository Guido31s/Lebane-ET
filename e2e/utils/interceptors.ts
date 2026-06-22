import { Page } from '@playwright/test';

export async function hideIntercom(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.querySelectorAll('iframe[title*="Intercom"]').forEach(f => {
      (f as HTMLElement).style.display = 'none';
    });
  }).catch(() => {});
}
