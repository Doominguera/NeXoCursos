import { test as base, expect } from 'playwright/test';
import { start } from './server.mjs';

export const test = base.extend({
  app: async ({ page }, use, info) => {
    const app = await start();
    try {
      await use(app);
      if (info.status !== info.expectedStatus && !page.isClosed()) {
        const path = info.outputPath('attachments', 'interface.png');
        await page.screenshot({
          path,
          fullPage: true, mask: [page.locator('input, textarea, #qr, #paymentCode, #supportDesk, #commDesk, #overview')], timeout: 3000
        });
        await info.attach('Falha de interface', { path, contentType: 'image/png' });
      }
    } finally { await app.close(); }
  }
});

export async function enter(page, app, path, code) {
  await page.goto(app.origin + '/' + path);
  await page.getByLabel('Convite descartável').fill(code);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}
export const button = (page, name) => page.getByRole('button', { name, exact: true });


export { expect };
