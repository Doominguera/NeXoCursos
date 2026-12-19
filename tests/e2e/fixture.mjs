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
  // Área do aluno e Administração: espera a sessão ser aberta na página (as primeiras leituras da conta terminam antes
  // de o teste navegar para outra página; no Firefox, navegar no meio delas interrompe a carga com NS_BINDING_ABORTED).
  if (/^(?:aluno|gestao)\b/.test(path)) await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
}
export const button = (page, name) => page.getByRole('button', { name, exact: true });
// Administração (10 telas): os painéis da versão anterior viraram seções das telas novas. openPanel aceita os nomes
// antigos (abre a tela e a seção correspondentes) e os nomes das telas; openScreen abre uma tela e, se pedido, a seção.
const SECTIONS = {
  'Visão geral': ['Visão geral', 'CRM e relacionamento'], Suporte: ['Atendimento', 'Fila e prazos'], 'Comunicação': ['Atendimento', 'Comunicação'],
  Certificados: ['Certificados', 'Emitidos e revogados'], 'Conteúdo e avaliações': ['Aulas', 'Situação dos cursos'], Alunos: ['Alunos', 'Contas e sessões'],
  'Matrículas': ['Alunos', 'Matrículas e atividades'], Financeiro: ['Vendas', 'Financeiro'], 'Cursos e ofertas': ['Cursos', 'Página e oferta'],
  Pedidos: ['Vendas', 'Pix e conciliação'], Combos: ['Cursos', 'Combos'], 'Vendas por modalidade': ['Vendas', 'Modalidades'], Imagens: ['Cursos', 'Imagens'],
  'Avaliações dos alunos': ['Cursos', 'Avaliações dos alunos']
};
export async function openScreen(page, screen, section, title) {
  if ((page.viewportSize()?.width ?? 1280) <= 960) {
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(page.locator('body')).toHaveAttribute('data-drawer', 'open');
  }
  // Configurações fica na base do menu lateral, fora da lista das dez telas.
  const link = screen === 'Configurações' ? page.locator('#settingsLink')
    : page.getByRole('navigation', { name: 'Painéis da Administração' }).getByRole('link', { name: new RegExp('^' + screen + '( \\d+)?$') });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
  if (section) {
    const tab = page.getByRole('navigation', { name: 'Seções da tela' }).getByRole('link', { name: new RegExp('^' + section + '( · \\d+)?$') });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-current', 'page');
  }
  if (title) await expect(page.locator('#panelTitle')).toHaveText(title);
}
export async function openPanel(page, label, title) {
  const [screen, section] = SECTIONS[label] || [label, null];
  await openScreen(page, screen, section, title);
}
// Administração: "Sair" fica no menu da conta, na base do menu lateral (no celular, dentro da gaveta "Menu").
export async function adminLogout(page) {
  if ((page.viewportSize()?.width ?? 1280) <= 960) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.locator('#accountBtn').click();
  await page.locator('#logout').click();
  await page.waitForURL(url => url.pathname === '/');
}


export { expect };

// Área do Aluno: "Sair" fica no menu "Minha conta", na base do menu lateral (no celular, dentro do menu).
export async function studentLogout(page) {
  if ((page.viewportSize()?.width ?? 1280) <= 1023) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.locator('#accountBtn').click();
  await page.locator('#studentLogout').click();
  await page.waitForURL(url => url.pathname === '/');
}


// Avaliação final (19/12/2026): uma questão por tela. Marca a alternativa de cada questão (pelo texto), confere que a
// resposta foi salva, segue até a revisão e confirma o envio, que é único por tentativa.
export async function answerExam(page, picks) {
  const total = picks.length;
  for (const [i, text] of picks.entries()) {
    await expect(page.getByRole('heading', { name: 'Questão ' + String(i + 1).padStart(2, '0') + ' / ' + total, exact: true })).toBeVisible();
    await page.locator('.qz-options').getByRole('radio', { name: text, exact: true }).check();
    await expect(page.locator('.qz-saved')).toHaveText('Resposta salva nesta tela.');
    await page.locator('.qz-nav').getByRole('button', { name: i === total - 1 ? 'Revisar respostas' : 'Próxima questão', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Revisão antes do envio' })).toBeVisible();
  await expect(page.locator('.qz-review-stat strong')).toHaveText(total + ' de ' + total + ' respondidas');
  await page.getByRole('button', { name: 'Enviar respostas', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar envio', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Seu resultado' })).toBeVisible();
}

// Atividade prática (19/12/2026): do roteiro, uma etapa por tela até "Concluir a atividade".
export async function doActivity(page, steps) {
  await expect(page.getByRole('heading', { name: 'Seu roteiro' })).toBeVisible();
  await page.getByRole('button', { name: /^(Começar a atividade|Continuar da etapa \d+)$/ }).click();
  for (let i = 0; i < steps; i++) {
    await expect(page.locator('.act-card .qz-kicker')).toHaveText('Etapa ' + String(i + 1).padStart(2, '0') + ' de ' + String(steps).padStart(2, '0'));
    await page.locator('.act-card').getByRole('button', { name: i === steps - 1 ? 'Concluir a atividade' : 'Concluir etapa', exact: true }).click();
  }
}
