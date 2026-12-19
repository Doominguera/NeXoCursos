// Automação de e-mails (19/12/2026) no navegador: tela Atendimento › Automações de e-mail (ligar e pausar cada
// automação, o que saiu nos últimos 30 dias, retorno do provedor e endereços bloqueados com liberação), histórico com
// período e situações novas, e o link do e-mail de pedido de avaliação abrindo o formulário na área do aluno.
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

const overflow = page => page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test('Automações: começam pausadas, ligam com a data de início, mostram o retorno do provedor e liberam endereço bloqueado', async ({ page, app }) => {
  app.sql.prepare("INSERT INTO mail_webhook_events(id,type,provider_id,outcome) VALUES ('evt-e2e','email.bounced','re-e2e','aplicado')").run();
  app.sql.prepare("INSERT INTO mail_suppressions(email,reason,event_id) VALUES ('devolvido@example.invalid','devolucao','evt-e2e')").run();
  await enter(page, app, 'gestao#atendimento/automacoes', app.admin);
  const panel = page.locator('.admin-panel[data-panel="atendimento/automacoes"]');
  await expect(panel).toBeVisible();
  await expect(page.locator('#maRows tr')).toHaveCount(6);
  await expect(page.locator('#maProvider')).toContainText('Retorno do provedor (entregas, devoluções e reclamações): aguardando configuração');
  const sw = page.getByRole('switch', { name: 'Retomar estudos: pausada' });
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await sw.click();
  await expect(page.locator('#maStatus')).toContainText('Retomar estudos: ligada. Vale para o que acontecer a partir de');
  await expect(page.getByRole('switch', { name: 'Retomar estudos: ligada' })).toHaveAttribute('aria-checked', 'true');
  expect(app.sql.prepare("SELECT active, enabled_at IS NOT NULL AS since FROM mail_automations WHERE key='retomar'").get()).toEqual({ active: 1, since: 1 });
  await expect(page.locator('#maRows tr').filter({ hasText: 'Lembrete de carrinho' })).toContainText('Configurar em Vendas › Carrinhos e lembretes');
  // Endereço bloqueado: aparece mascarado e volta a receber depois da liberação.
  const row = page.locator('#maBlocked tr').filter({ hasText: 'de•••@example.invalid' });
  await expect(row).toContainText('Devolução definitiva');
  await row.getByRole('button', { name: 'Liberar endereço' }).click();
  await expect(page.locator('#maStatus')).toContainText('Endereço liberado: de•••@example.invalid.');
  await expect(page.locator('#maBlocked')).toContainText('Nenhum endereço bloqueado.');
  expect(app.sql.prepare("SELECT released_at IS NOT NULL AS r FROM mail_suppressions WHERE email='devolvido@example.invalid'").get().r).toBe(1);
  const { violations } = await new AxeBuilder({ page }).include('.admin-panel[data-panel="atendimento/automacoes"]').withTags(tags).analyze();
  expect(violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id)).toEqual([]);
  // Celular: sem rolagem horizontal.
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test('Registro de envios: filtro por período e situações do retorno do provedor', async ({ page, app }) => {
  const at = d => Math.floor(Date.parse(d + 'T12:00:00-03:00') / 1000);
  for (const [d, status, reason] of [['2026-12-10', 'entregue', null], ['2026-12-15', 'devolvido', 'devolução definitiva']])
    app.sql.prepare("INSERT INTO mail_messages(id,template,user_id,status,reason,destination,created_at,updated_at) VALUES (?,'pagamento',?,?,?,'al•••@example.invalid',?,?)")
      .run(randomUUID(), app.student.id, status, reason, at(d), at(d));
  await enter(page, app, 'gestao#atendimento/recados', app.admin);
  await expect(page.locator('#mlRows')).toContainText('Entregue');
  // O código de acesso da entrada também fica no registro (hoje): o período de 12 a 16/12 deixa só a devolução.
  await page.locator('#mlFrom').fill('2026-12-12');
  await page.locator('#mlFrom').dispatchEvent('change');
  await page.locator('#mlTo').fill('2026-12-16');
  await page.locator('#mlTo').dispatchEvent('change');
  await expect(page.locator('#mlRows tr')).toHaveCount(1);
  await expect(page.locator('#mlRows')).toContainText('Devolvido · devolução definitiva');
  await page.locator('#mlStatus').selectOption('entregue');
  await expect(page.locator('#mlRows')).toContainText('Nenhum envio registrado com estes filtros.');
});

test('Link do pedido de avaliação: depois de entrar, a área do aluno abre o formulário do curso', async ({ page, app }) => {
  openCatalog(app);
  const version = app.sql.prepare("SELECT version_id AS v FROM catalog_courses WHERE slug='excel-basico'").get().v;
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), app.student.id, version);
  await enter(page, app, 'aluno#avaliar/excel-basico', app.student);
  const dialog = page.locator('#reviewDialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#reviewCourse')).toContainText('Excel Básico');
  await expect(page).toHaveURL(/\/aluno#cursos$/);
});
