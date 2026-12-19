import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect, enter } from './fixture.mjs';

// Assinaturas por setor (pedido de 19/12/2026) na Administração: escolher o setor preenche nome e e-mail, a prévia
// mostra a assinatura inteira e acompanha a digitação, o rascunho de cada setor sobrevive à troca, a confirmação
// passa a valer nos envios, a cópia para o Outlook leva HTML e texto, o .htm é baixado e as prévias dos modelos
// (carrinho pelo Comercial, pagamento pelo Financeiro) saem assinadas pelo setor.
// Capturas para o relatório (só com NEXO_SHOTS): janela alta, para o cabeçalho fixo não cobrir o recorte.
const shot = async (page, name, target) => {
  if (!process.env.NEXO_SHOTS) return;
  const path = process.env.NEXO_SHOTS + '/' + name + '.png', size = page.viewportSize();
  await page.setViewportSize({ width: size.width, height: 2200 });
  await page.waitForTimeout(150);
  if (target) await target.screenshot({ path }); else await page.screenshot({ path, fullPage: true });
  await page.setViewportSize(size);
};
const overflow = page => page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
// A prévia da assinatura fica num quadro isolado, como num programa de e-mail.
const frame = page => page.frameLocator('#msFrame').locator('body');

async function whole(box, name, email) {
  await expect(box).toContainText('NeXo Cursos');
  await expect(box).toContainText('Conhecimento que transforma.');
  await expect(box).toContainText('Educação que conecta você ao futuro.');
  await expect(box).toContainText(name);
  await expect(box.getByRole('link', { name: email, exact: true })).toHaveAttribute('href', 'mailto:' + email);
  await expect(box.getByRole('link', { name: 'nexocursos.net.br', exact: true })).toHaveAttribute('href', 'https://nexocursos.net.br/');
  const img = box.locator('img[alt="N"]');
  await expect(img).toHaveAttribute('width', '34');
  expect(await img.evaluate(i => [i.complete && i.naturalWidth, Math.round(i.getBoundingClientRect().width), Math.round(i.getBoundingClientRect().height)])).toEqual([136, 34, 34]);
}

test('Assinaturas: setor preenche os campos, prévia inteira ao vivo, rascunho por setor, confirmação e situação na tabela', async ({ page, app }) => {
  await enter(page, app, 'gestao#atendimento/assinaturas', app.admin);
  const panel = page.locator('.admin-panel[data-panel="atendimento/assinaturas"]');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.lead')).toHaveText('Selecione o setor de envio e confirme o nome e o e-mail que devem aparecer na assinatura.');
  await expect(panel.getByLabel('Setor de envio').locator('option')).toHaveText(['Atendimento ao aluno', 'Comercial', 'Financeiro', 'Suporte', 'Institucional',
    'Certificados', 'Acesso à plataforma', 'Outro remetente']);
  await expect(panel.getByLabel('Nome da pessoa ou da equipe')).toHaveValue('Suporte ao aluno');
  await expect(panel.getByLabel('E-mail do remetente')).toHaveValue('suporteNeXo@outlook.com');
  await expect(page.locator('#msState')).toContainText('Em uso');
  await whole(frame(page), 'Suporte ao aluno', 'suporteNeXo@outlook.com');
  await expect(frame(page)).toContainText('Atenciosamente,');
  // Comercial: sugestão do kit, aguardando confirmação, com os modelos que o setor assina.
  await panel.getByLabel('Setor de envio').selectOption('comercial');
  await expect(panel.getByLabel('Nome da pessoa ou da equipe')).toHaveValue('Equipe Comercial');
  await expect(panel.getByLabel('E-mail do remetente')).toHaveValue('comercial@nexocursos.net.br');
  await expect(page.locator('#msState')).toContainText('Aguardando confirmação');
  await expect(page.locator('#msPurpose')).toContainText('Ofertas e promoções, Lembrete de carrinho');
  await whole(frame(page), 'Equipe Comercial', 'comercial@nexocursos.net.br');
  // Pessoa que assina pela equipe: a prévia acompanha a digitação, com a linha de cargo.
  await panel.getByLabel('Nome da pessoa ou da equipe').fill('Ana Souza');
  await panel.getByLabel(/Cargo ou setor/).fill('Consultora comercial');
  await expect(frame(page)).toContainText('Consultora comercial');
  await whole(frame(page), 'Ana Souza', 'comercial@nexocursos.net.br');
  // O rascunho do Comercial continua lá depois de passar pelo Financeiro.
  await panel.getByLabel('Setor de envio').selectOption('financeiro');
  await expect(panel.getByLabel('Nome da pessoa ou da equipe')).toHaveValue('Equipe Financeira');
  await panel.getByLabel('Setor de envio').selectOption('comercial');
  await expect(panel.getByLabel('Nome da pessoa ou da equipe')).toHaveValue('Ana Souza');
  // E-mail inválido não é salvo; confirmado, o setor passa a valer.
  await panel.getByLabel('E-mail do remetente').fill('comercial@');
  await panel.getByRole('button', { name: 'Salvar remetente' }).click();
  await expect(page.locator('#msStatus')).toHaveText('Informe um endereço de e-mail válido para este remetente.');
  await panel.getByLabel('E-mail do remetente').fill('comercial@nexocursos.net.br');
  await panel.getByRole('checkbox', { name: /Confirmo que esta caixa existe/ }).check();
  await panel.getByRole('button', { name: 'Salvar remetente' }).click();
  await expect(page.locator('#msStatus')).toHaveText('Remetente salvo e confirmado: vale a partir dos próximos envios.');
  await expect(page.locator('#msState')).toContainText('Em uso');
  const row = page.locator('#msRows tr').filter({ hasText: 'Comercial' });
  await expect(row).toContainText('Ana Souza · Consultora comercial');
  await expect(row).toContainText('Em uso');
  await expect(page.locator('#msRows tr').filter({ hasText: 'Financeiro' })).toContainText('Aguardando confirmação');
  expect(app.sql.prepare("SELECT display_name, role_line, confirmed FROM mail_senders WHERE key='comercial'").get())
    .toEqual({ display_name: 'Ana Souza', role_line: 'Consultora comercial', confirmed: 1 });
  await shot(page, 'assinaturas-comercial', page.locator('#mailSigners'));
  const axe = await new AxeBuilder({ page }).include('.admin-panel[data-panel="atendimento/assinaturas"]').analyze();
  expect(axe.violations.filter(v => ['critical', 'serious'].includes(v.impact)).map(v => v.id)).toEqual([]);
});

test('Outlook: cópia com HTML e texto, .htm inteiro e "Outro remetente" só para copiar', async ({ page, app, context, browserName }) => {
  // Só o Chromium permite ao teste ler a área de transferência; nos outros, confere-se a cópia ou a seleção para Ctrl + C.
  const chromium = browserName === 'chromium';
  if (chromium) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await enter(page, app, 'gestao#atendimento/assinaturas', app.admin);
  const panel = page.locator('.admin-panel[data-panel="atendimento/assinaturas"]');
  await panel.getByLabel('Setor de envio').selectOption('financeiro');
  await expect(panel.getByLabel('Nome da pessoa ou da equipe')).toHaveValue('Equipe Financeira');
  await panel.getByRole('button', { name: 'Copiar para o Outlook' }).click();
  if (chromium) {
    await expect(page.locator('#msCopyStatus')).toContainText('Assinatura de Equipe Financeira copiada');
    const copied = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      return { html: await (await item.getType('text/html')).text(), text: await (await item.getType('text/plain')).text() };
    });
    expect(copied.html).toContain('mailto:financeiro@nexocursos.net.br');
    expect(copied.html).toContain('src="data:image/png;base64,');
    expect(copied.text).toBe('Atenciosamente,\n\nNeXo Cursos\nConhecimento que transforma. Educação que conecta você ao futuro.\n\nEquipe Financeira\nfinanceiro@nexocursos.net.br\nhttps://nexocursos.net.br/');
  } else await expect(page.locator('#msCopyStatus')).toHaveText(/Assinatura de Equipe Financeira copiada|A assinatura está selecionada/);
  const [download] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: 'Baixar .htm' }).click()]);
  expect(download.suggestedFilename()).toBe('NeXo-financeiro.htm');
  const file = readFileSync(await download.path(), 'utf8');
  expect(file.startsWith('\uFEFF<!doctype html>')).toBe(true);
  expect(file).toContain('>Equipe Financeira</td>');
  expect(file).toContain('Educação que conecta você ao futuro.');
  // Outro remetente: campos livres, sem salvar e sem confirmação.
  await panel.getByLabel('Setor de envio').selectOption('outro');
  await expect(panel.getByLabel('Nome da pessoa ou da equipe')).toHaveValue('');
  await expect(panel.getByRole('button', { name: 'Salvar remetente' })).toBeHidden();
  await expect(panel.getByRole('checkbox', { name: /Confirmo que esta caixa existe/ })).toBeHidden();
  await panel.getByRole('button', { name: 'Copiar para o Outlook' }).click();
  await expect(panel.getByLabel('Nome da pessoa ou da equipe')).toBeFocused();
  await panel.getByLabel('Nome da pessoa ou da equipe').fill('Carlos Lima');
  await panel.getByLabel('E-mail do remetente').fill('carlos.lima@nexocursos.net.br');
  await expect(frame(page)).toContainText('Carlos Lima');
  await whole(frame(page), 'Carlos Lima', 'carlos.lima@nexocursos.net.br');
});

test('Celular: a assinatura cabe inteira em 360 px, sem cortar o e-mail nem rolar a página', async ({ page, app }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await enter(page, app, 'gestao#atendimento/assinaturas', app.admin);
  const panel = page.locator('.admin-panel[data-panel="atendimento/assinaturas"]');
  await panel.getByLabel('Setor de envio').selectOption('certificados');
  await expect(frame(page)).toContainText('certificados@nexocursos.net.br');
  await whole(frame(page), 'Equipe de Certificados', 'certificados@nexocursos.net.br');
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  // O quadro cabe no painel; dentro dele, a assinatura cabe na largura (sem rolagem lateral) e na altura (sem corte).
  const box = await page.evaluate(() => {
    const c = document.querySelector('.ms-canvas').getBoundingClientRect(), f = document.querySelector('#msFrame').getBoundingClientRect();
    return f.left >= c.left - 0.5 && f.right <= c.right + 0.5;
  });
  expect(box).toBe(true);
  await expect.poll(() => page.locator('#msFrame').evaluate(f => f.getBoundingClientRect().height - f.contentDocument.body.scrollHeight)).toBeGreaterThanOrEqual(0);
  const fit = await frame(page).evaluate(b => {
    const de = b.ownerDocument.documentElement, t = b.querySelector('table'), m = [...b.querySelectorAll('a')].find(a => a.href.startsWith('mailto:'));
    return { scroll: de.scrollWidth - de.clientWidth, inside: t.getBoundingClientRect().right <= de.clientWidth + 0.5, mail: m.getBoundingClientRect().right <= t.getBoundingClientRect().right + 0.5,
      wraps: getComputedStyle(b.querySelector('td[style*="padding:12px 18px 13px 18px"]')).whiteSpace };
  });
  expect(fit).toEqual({ scroll: 0, inside: true, mail: true, wraps: 'normal' });
  await shot(page, 'assinaturas-celular', page.locator('.ms-preview'));
});

test('Modelos: carrinho pelo Comercial e pagamento pelo Financeiro, em HTML no computador e no celular e em texto', async ({ page, app }) => {
  await enter(page, app, 'gestao#atendimento/emails', app.admin);
  const panel = page.locator('.admin-panel[data-panel="atendimento/emails"]');
  await page.locator('#mtList .mt-item').filter({ hasText: 'Lembrete de carrinho' }).click();
  await expect(page.locator('#mtSigner')).toContainText('Assinado pelo setor Comercial: Equipe Comercial · comercial@nexocursos.net.br');
  await expect(page.locator('#mtSigner')).toContainText('Aguardando confirmação');
  await expect(page.locator('#mtLegal')).toContainText('Para cancelar a qualquer momento: {{descadastro}}');
  await panel.getByRole('button', { name: 'Pré-visualizar' }).click();
  await expect(page.locator('#mtPrevSigner')).toContainText('Assinatura: Equipe Comercial · comercial@nexocursos.net.br (Comercial).');
  await expect(page.locator('#mtPrevSigner')).toContainText('hoje os envios saem com Suporte ao aluno · suporteNeXo@outlook.com');
  const mail = page.frameLocator('#mtPrevHtml').locator('body');
  await whole(mail, 'Equipe Comercial', 'comercial@nexocursos.net.br');
  await expect(mail).toContainText('Para cancelar a qualquer momento');
  const order = await page.frameLocator('#mtPrevHtml').locator('body').evaluate(b => b.innerText.indexOf('Equipe Comercial') < b.innerText.indexOf('Para cancelar'));
  expect(order).toBe(true);
  await expect.poll(() => page.locator('#mtPrevHtml').evaluate(f => f.getBoundingClientRect().height)).toBeGreaterThan(400);
  await shot(page, 'previa-carrinho-comercial', page.locator('#mtPreviewBox'));
  // Pagamento, no celular e em texto simples.
  await page.locator('#mtList .mt-item').filter({ hasText: 'Confirmação de pagamento' }).click();
  await panel.getByRole('button', { name: 'Pré-visualizar' }).click();
  await expect(page.locator('#mtPrevSigner')).toContainText('Equipe Financeira · financeiro@nexocursos.net.br (Financeiro)');
  await page.locator('#mtPreviewBox').getByRole('button', { name: 'Celular' }).click();
  await expect(page.locator('#mtPreviewBox .mt-mail')).toHaveAttribute('data-view', 'celular');
  const pay = page.frameLocator('#mtPrevHtml').locator('body');
  await whole(pay, 'Equipe Financeira', 'financeiro@nexocursos.net.br');
  await expect(pay).not.toContainText('comercial@nexocursos.net.br');
  expect(await page.locator('#mtPreviewBox .mt-mail').evaluate(n => Math.round(n.getBoundingClientRect().width))).toBeLessThanOrEqual(390);
  await shot(page, 'previa-pagamento-financeiro', page.locator('#mtPreviewBox'));
  await page.locator('#mtPreviewBox').getByRole('button', { name: 'Texto simples' }).click();
  await expect(page.locator('#mtPrevText')).toBeVisible();
  await expect(page.locator('#mtPrevText')).toContainText('Equipe Financeira\nfinanceiro@nexocursos.net.br\nhttps://nexocursos.net.br/');
  await expect(page.locator('#mtPreviewBox .mt-mail')).toBeHidden();
});
