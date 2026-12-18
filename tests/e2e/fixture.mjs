import { test as base, expect } from 'playwright/test';
import { start } from './server.mjs';

export const test = base.extend({
  // test.use({ mode: 'homologacao' }) sobe o servidor como o ambiente publicado (Pix simulado aprovado pela gestão).
  mode: ['test', { option: true }],
  app: async ({ page, mode }, use, info) => {
    const app = await start({ mode });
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

// Entrada real: e-mail e senha, depois o código enviado ao e-mail da conta. Volta para a página pedida.
export async function enter(page, app, path, who) {
  await page.goto(app.origin + '/' + path);
  await page.waitForURL(/\/entrar\?next=/);
  await page.getByLabel('E-mail', { exact: true }).fill(who.email);
  await page.getByLabel('Senha', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
  await page.getByLabel('Código de confirmação').fill(app.lastCode(who.email));
  await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
  await page.waitForURL(url => url.pathname === '/' + path.split(/[?#]/)[0]);
}
export const button = (page, name) => page.getByRole('button', { name, exact: true });
// Administração: abre um painel pelo menu lateral (no celular, pela gaveta "Menu") e espera o título.
export async function openPanel(page, label, title) {
  if ((page.viewportSize()?.width ?? 1280) <= 960) {
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(page.locator('body')).toHaveAttribute('data-drawer', 'open');
  }
  const link = page.getByRole('navigation', { name: 'Painéis da Administração' }).getByRole('link', { name: label, exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
  if (title) await expect(page.locator('#panelTitle')).toHaveText(title);
}


export { expect };

// Área do Aluno: "Sair" fica no menu "Minha conta", na base do menu lateral (no celular, dentro do menu).
export async function studentLogout(page) {
  if ((page.viewportSize()?.width ?? 1280) <= 1023) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.locator('#accountBtn').click();
  await page.locator('#studentLogout').click();
  await page.waitForURL(url => url.pathname === '/');
}

// Administração: "Sair" fica no rodapé do menu lateral (no celular, dentro da gaveta).
export async function adminLogout(page) {
  if ((page.viewportSize()?.width ?? 1280) <= 960) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.locator('#logout').click();
  await page.waitForURL(url => url.pathname === '/');
}
