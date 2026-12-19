// Central de Relatórios e Exportações (gestão): escolher o relatório, aplicar filtros, conferir a prévia e baixar.
// Os dados são sintéticos (amostra de 1 a 7 de dezembro de 2026) e vivem só no banco em memória de cada teste.
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { test, expect, enter, openScreen } from './fixture.mjs';
import { seedSales } from '../support/sales-sample.mjs';
import { readXlsx } from '../support/xlsx-read.mjs';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function audit(page, label) {
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => { try { a.finish(); } catch { return null; } return a.finished.catch(() => null); })));
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  const serious = violations.filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${label}: ${v.id} (${v.impact}) em ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  expect(serious, serious.join('\n')).toEqual([]);
}
const central = async (page, app, who = app.admin) => {
  await enter(page, app, 'gestao', who);
  await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
  await openScreen(page, 'Relatórios e exportações', null, 'Relatórios e exportações');
  // O catálogo vem do servidor: no CI carregado a primeira leitura pode passar de 5 s. Espera-se o catálogo
  // ou um aviso da tela; se vier um aviso, o teste falha mostrando o texto dele.
  const done = page.locator('#telaRelatorios').locator('[data-report], .state-box').first();
  await expect(done).toBeVisible({ timeout: 20000 });
  const warn = page.locator('#telaRelatorios .state-box');
  expect(await warn.count(), await warn.allTextContents().then(t => t.join(' | '))).toBe(0);
  await expect(page.locator('[data-report]').first()).toBeVisible();
};
const fresh = page => expect(page.locator('.rel-preview:not(.stale)[aria-busy="false"]')).toBeVisible();
const apply = async page => { await page.locator('.rel-config .rel-actions').getByRole('button', { name: 'Aplicar filtros' }).click(); await fresh(page); };
// Período fixo da amostra: os testes não dependem da data em que rodam.
async function week(page) {
  await page.locator('#rel-preset').selectOption('intervalo');
  await page.locator('#rel-from').fill('2026-12-01');
  await page.locator('#rel-to').fill('2026-12-07');
  await apply(page);
}
const go = page => page.locator('.rel-go');
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
async function download(page, control = go(page)) {
  const event = page.waitForEvent('download');
  await control.click();
  const file = await event;
  return { name: file.suggestedFilename(), bytes: new Uint8Array(readFileSync(await file.path())) };
}
const kpi = (page, label) => page.locator('.rel-kpis li', { hasText: label }).locator('strong');

test('Central: escolher o relatório, filtrar, conferir a prévia e baixar o Excel com os mesmos números', async ({ page, app }) => {
  test.setTimeout(90000);
  seedSales(app.sql);
  await central(page, app);
  // Início: 13 modelos prontos (o primeiro é o Relatório geral), 14 relatórios por assunto e busca sem diferença de acentos.
  await expect(page.locator('[data-template]')).toHaveCount(13);
  await expect(page.locator('[data-template]').first()).toHaveAttribute('data-template', 'relatorio-geral');
  await expect(page.locator('[data-report]')).toHaveCount(14);
  await page.locator('#rel-find').fill('certificados');
  // "certificados" também aparece no texto do Relatório geral, que reúne as abas principais.
  await expect(page.locator('[data-template]')).toHaveText([/Relatório geral/, /Certificados pendentes/]);
  await expect(page.locator('[data-report]')).toHaveCount(3);
  await expect(page.locator('[data-report="10"]')).toContainText('Certificados');
  await expect(page.locator('[data-report="04"]')).toHaveCount(0);
  await page.locator('#rel-find').fill('conciliacao');
  await expect(page.locator('[data-report]')).toHaveText([/Conciliação financeira e estornos/]);
  await page.locator('#rel-find').fill('zzz');
  await expect(page.getByText('Nenhum relatório corresponde à busca.')).toBeVisible();
  await page.locator('#rel-find').fill('');
  await page.locator('[data-report="04"]').click();
  // Três etapas, com o relatório, a unidade de cada linha e as opções de escopo e formato.
  await expect(page.locator('.rel-step > h3')).toHaveText([/Escolher o relatório/, /Aplicar filtros/, /Conferir e baixar/]);
  await expect(page.locator('.rel-title')).toHaveText('Vendas e pedidos');
  await expect(page.locator('.rel-tabs-pick')).toContainText('Uma linha por pedido. Um pedido com três cursos conta uma vez.');
  await expect(page.getByRole('radio', { name: /Todos os resultados filtrados/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Excel (.xlsx)' })).toBeChecked();
  await expect(page.getByRole('radio', { name: /Somente registros selecionados \(0\)/ })).toBeDisabled();
  await fresh(page);
  // Mudar o período invalida a prévia: o download fica bloqueado até aplicar de novo.
  await page.locator('#rel-preset').selectOption('intervalo');
  await expect(page.locator('.rel-stale')).toContainText('aplique os filtros para conferir de novo antes de baixar');
  await expect(go(page)).toBeDisabled();
  await page.locator('#rel-from').fill('2026-12-01');
  await page.locator('#rel-to').fill('2026-12-07');
  await apply(page);
  await expect(page.locator('[data-effective]')).toContainText('Datas efetivas: 01/12/2026 a 07/12/2026 · horário de Brasília');
  await expect(page.locator('[data-total]')).toHaveText('12 pedidos');
  await expect(page.locator('.rel-facts')).toContainText('Criação do pedido');
  await expect(kpi(page, 'Pedidos distintos')).toHaveText('12');
  await expect(kpi(page, 'Pedidos pagos')).toHaveText('8');
  await expect(kpi(page, 'Itens vendidos')).toHaveText('15');
  await expect(kpi(page, 'Recebimentos')).toHaveText('R$ 254,20');
  await expect(kpi(page, 'Devoluções')).toHaveText('R$ 24,90');
  await page.getByRole('button', { name: 'Ver os 14 indicadores' }).click();
  await expect(kpi(page, 'Ticket médio')).toHaveText('R$ 31,78');
  await expect(kpi(page, 'Conversão Pix')).toHaveText('66,67%');
  await expect(kpi(page, 'Participação dos combos')).toHaveText('62,50%');
  await expect(page.locator('.rel-table tbody tr')).toHaveCount(10);
  await expect(page.locator('.rel-preview')).toContainText('Prévia: 10 de 12 linhas (página 1 de 2).');
  await expect(go(page)).toHaveText('Baixar Excel com 12 pedidos');
  // Filtros: valores do mesmo filtro somam (OU); filtros diferentes restringem (E). Cada um vira uma etiqueta removível.
  await page.locator('.rel-filter', { hasText: 'Modalidade' }).getByLabel('Combo Duplo', { exact: true }).check();
  await page.locator('.rel-filter', { hasText: 'Situação do pagamento' }).getByLabel('Pago', { exact: true }).check();
  await expect(go(page)).toBeDisabled();
  await expect(page.locator('.rel-chips')).toContainText('Modalidade: Combo Duplo');
  await expect(page.locator('.rel-chips')).toContainText('Situação do pagamento: Pago');
  await apply(page);
  await expect(page.locator('[data-total]')).toHaveText('3 pedidos');
  await expect(kpi(page, 'Recebimentos')).toHaveText('R$ 104,70');
  await expect(kpi(page, 'Devoluções')).toHaveText('R$ 5,00');
  // Segunda aba no mesmo arquivo: cada aba tem a própria contagem, e o filtro que ela não aceita é avisado.
  await page.getByLabel('Combinar com outra tabela').selectOption({ label: 'Itens' });
  await expect(page.locator('.rel-warn')).toContainText('O filtro "Situação do pagamento" não existe na aba Itens');
  await apply(page);
  await expect(page.getByRole('tab')).toHaveText([/Pedidos\s*3/, /Itens\s*6/]);
  await expect(page.locator('.rel-preview')).toContainText('Contagem por aba: Pedidos, 3 pedidos · Itens, 6 itens vendidos. As abas contam coisas diferentes e não se somam.');
  await expect(go(page)).toHaveText('Baixar Excel com 3 pedidos e 6 itens vendidos');
  await page.getByRole('tab', { name: /Itens/ }).click();
  await expect(page.locator('[data-total]')).toHaveText('6 itens vendidos');
  await expect(kpi(page, 'Receita atribuída')).toHaveText('R$ 104,70');
  await expect(kpi(page, 'Pedidos distintos')).toHaveText('3');
  await page.getByRole('tab', { name: /Pedidos/ }).click();
  // Só os códigos nesta exportação (a opção de nome e e-mail vem marcada e pode ser desmarcada).
  await page.getByRole('checkbox', { name: /Incluir nome e e-mail dos alunos/ }).uncheck();
  await apply(page);
  // Download: o arquivo abre como XLSX íntegro e traz exatamente o que a prévia mostrou.
  const file = await download(page);
  expect(file.name).toBe('NeXo_Vendas-e-pedidos_criacao_2026-12-01_a_2026-12-07.xlsx');
  const book = readXlsx(file.bytes);
  expect(book.names).toEqual(['Resumo', 'Pedidos', 'Itens', 'Critérios']);
  expect(book.sheets.Pedidos.table.ref).toBe('B8:T11');
  expect(book.sheets.Itens.table.ref).toBe('B8:N14');
  expect(book.sheets.Pedidos.cells.C6).toMatchObject({ formula: 'SUBTOTAL(103,B9:B11)', value: 3 });
  expect([book.sheets.Pedidos.cells.E6.value, book.sheets.Pedidos.cells.G6.value, book.sheets.Pedidos.cells.I6.value]).toEqual([104.7, 5, 99.7]);
  expect(Object.values(book.sheets['Critérios'].cells).map(c => c.text)).toEqual(expect.arrayContaining(['Modalidade: Combo Duplo'.split(': ')[1], 'Todos os resultados filtrados', 'Somente códigos']));
  await expect(page.locator('.rel-result')).toHaveText('Arquivo baixado. 3 pedidos e 6 itens vendidos.');
  await expect(page.locator('#admToast')).toHaveText('Exportação concluída.');
  // Registro: quem, quando, relatórios e volume; nunca o conteúdo das linhas.
  const logs = app.sql.prepare("SELECT action, entity_id, detail FROM audit_events WHERE action LIKE 'report.export.%'").all();
  expect(logs.map(l => [l.action, l.entity_id])).toEqual([['report.export.ok', 'pedidos,itens']]);
  expect(JSON.parse(logs[0].detail)).toMatchObject({ format: 'xlsx', rows: 9, scope: 'todos', personal: false, filters: { modalidade: ['Combo Duplo'], situacao: ['Pago'] } });
  expect(logs[0].detail).not.toMatch(/PV-00|example\.invalid/);
  // De volta ao início, o relatório aparece nos usos recentes.
  await page.getByRole('button', { name: 'Todos os relatórios' }).click();
  await expect(page.getByRole('heading', { name: 'Usados recentemente por você' })).toBeVisible();
  await expect(page.locator('.rel-list').last()).toContainText('Pedidos + Itens');
  await expect(page.locator('.rel-list').last()).toContainText('Excel · 9 linhas');
});

test('Escopo e formato: lista vazia, registros selecionados, somente esta página, CSV, resumo, colunas e dados pessoais', async ({ page, app }) => {
  test.setTimeout(90000);
  seedSales(app.sql);
  await central(page, app);
  await page.locator('[data-report="04"]').click();
  await week(page);
  // Nenhum registro: mensagem própria, download bloqueado e caminho para ajustar.
  await page.locator('#rel-search').fill('NAOEXISTE');
  await apply(page);
  await expect(page.getByText('Nenhum registro encontrado com estes filtros')).toBeVisible();
  await expect(go(page)).toBeDisabled();
  await expect(page.locator('.rel-chips')).toContainText('Busca por texto');
  await page.locator('.rel-chips').getByRole('button', { name: 'Remover a busca' }).click();
  await apply(page);
  await expect(page.locator('[data-total]')).toHaveText('12 pedidos');
  // Busca por código, sem diferença de maiúsculas ou espaços.
  await page.locator('#rel-search').fill('  pv-0003 ');
  await apply(page);
  await expect(page.locator('[data-total]')).toHaveText('1 pedido');
  await expect(go(page)).toHaveText('Baixar Excel com 1 pedido');
  await page.locator('#rel-search').fill('');
  await apply(page);
  // Somente registros selecionados: a opção só existe com seleção explícita e mostra a quantidade.
  await page.getByRole('checkbox', { name: 'Selecionar PV-0012' }).check();
  await page.getByRole('checkbox', { name: 'Selecionar PV-0010' }).check();
  await page.getByRole('radio', { name: 'Somente registros selecionados (2)' }).check();
  await expect(go(page)).toHaveText('Baixar Excel com 2 pedidos');
  const picked = readXlsx((await download(page)).bytes);
  // Nome e e-mail dos alunos entram por padrão (duas colunas a mais que os códigos).
  expect(picked.sheets.Pedidos.table.ref).toBe('B8:V10');
  expect([picked.sheets.Pedidos.cells.B9.text, picked.sheets.Pedidos.cells.B10.text]).toEqual(['PV-0012', 'PV-0010']);
  expect(Object.values(picked.sheets['Critérios'].cells).map(c => c.text)).toContain('Somente registros selecionados');
  // Somente esta página, em CSV: uma tabela, ponto e vírgula, vírgula decimal e acentos preservados.
  await page.getByRole('radio', { name: 'Somente esta página (10)' }).check();
  await page.getByRole('radio', { name: 'CSV para Excel' }).check();
  await expect(go(page)).toHaveText('Baixar CSV com 10 pedidos');
  const csv = await download(page);
  expect(csv.name).toBe('NeXo_Pedidos_criacao_2026-12-01_a_2026-12-07.csv');
  expect([...csv.bytes.slice(0, 3)]).toEqual([0xEF, 0xBB, 0xBF]);
  const lines = new TextDecoder().decode(csv.bytes).trim().split('\r\n');
  expect(lines).toHaveLength(11);
  // Nome e e-mail dos alunos entram por padrão, logo depois da matrícula do aluno.
  expect(lines[0]).toBe('Pedido;Criado em;Matrícula do aluno;Nome;E-mail;Modalidade;Cursos;Situação do pagamento;Pago em;Preço-base;Desconto;Cobrado;Recebido;Estornado;Saldo;Devolução;Itens pagos;Liberados;Pendentes;Vencimento;Estornado em');
  expect(lines[1]).toMatch(/^PV-0012;07\/12\/2026 23:55;NX-[0-9A-F]{6};[^;]*;demo-\d{3}-[0-9a-f]{6}@example\.invalid;Individual;1;Pendente;;19,90;0,00;19,90;0,00;0,00;0,00;Nenhuma;0;0;0;08\/12\/2026 00:10;$/);
  // Resumo: só indicadores; o CSV deixa de fazer sentido e é desativado.
  await page.getByRole('radio', { name: 'Todos os resultados filtrados (12)' }).check();
  await page.getByRole('radio', { name: 'Resumo', exact: true }).check();
  await expect(page.getByRole('radio', { name: 'CSV para Excel' })).toBeDisabled();
  await apply(page);
  await expect(go(page)).toHaveText('Baixar Excel com o resumo de 12 pedidos');
  const summary = readXlsx((await download(page)).bytes);
  expect(summary.names).toEqual(['Resumo', 'Critérios']);
  // Personalizado: escolher e ordenar colunas; a prévia e o arquivo seguem a escolha.
  await page.getByRole('radio', { name: 'Personalizado', exact: true }).check();
  const cols = page.locator('.rel-cols');
  await expect(cols.locator('summary')).toContainText('19 de');
  // (clique: ao desmarcar, a coluna sai da lista "na ordem do arquivo" e vai para a lista das disponíveis)
  await cols.locator('ol.rel-col-list').getByLabel('Modalidade', { exact: true }).click();
  await expect(cols.locator('ul.rel-col-list').getByLabel('Modalidade', { exact: true })).not.toBeChecked();
  await cols.getByRole('button', { name: 'Mover Saldo para a esquerda' }).click();
  await cols.getByRole('button', { name: 'Mover Saldo para a esquerda' }).click();
  await apply(page);
  const head = await page.locator('.rel-table thead th').allTextContents();
  expect(head).not.toContain('Modalidade');
  expect(head.indexOf('Saldo')).toBeLessThan(head.indexOf('Recebido'));
  await cols.getByRole('button', { name: 'Restaurar padrão' }).click();
  await apply(page);
  // Dados pessoais: no modo personalizado, só com a coluna escolhida; a opção vem marcada e pode mascarar.
  expect(await page.locator('.rel-table thead th').allTextContents()).not.toContain('E-mail');
  await page.getByRole('checkbox', { name: /Incluir nome e e-mail dos alunos/ }).check();
  await cols.locator('ul.rel-col-list').getByLabel('E-mail', { exact: true }).click();
  await expect(cols.locator('ol.rel-col-list').getByLabel('E-mail', { exact: true })).toBeChecked();
  await apply(page);
  await expect(page.locator('.rel-table thead th').last()).toHaveText('E-mail');
  await expect(page.locator('.rel-table tbody tr').first().locator('td').last()).toHaveText(/^demo-\d{3}-[0-9a-f]{6}@example\.invalid$/);
  await page.getByRole('checkbox', { name: /Mascarar nome e e-mail/ }).check();
  await apply(page);
  await expect(page.locator('.rel-table tbody tr').first().locator('td').last()).toHaveText('d***@example.invalid');
  await page.getByRole('checkbox', { name: /Incluir nome e e-mail dos alunos/ }).uncheck();
  await apply(page);
  expect(await page.locator('.rel-table thead th').allTextContents()).not.toContain('E-mail');
});

test('Falha no meio da exportação não baixa arquivo incompleto; nova tentativa conclui; perda de permissão é avisada', async ({ page, app }) => {
  test.setTimeout(90000);
  seedSales(app.sql);
  const support = await app.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  await central(page, app, support);
  await page.locator('[data-report="04"]').click();
  await week(page);
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  // Falha de rede na leitura das linhas.
  await page.route('**/api/v1/admin/reports/rows', route => route.abort());
  await go(page).click();
  await expect(page.locator('.rel-result.error')).toContainText('A exportação não foi concluída e nenhum arquivo incompleto foi baixado.');
  await expect(page.locator('.rel-result.error')).toContainText('Falha de rede');
  expect(downloads).toBe(0);
  await page.unroute('**/api/v1/admin/reports/rows');
  // A atualização silenciosa do catálogo (modelos e usos recentes), feita depois do download, fica retida até a troca
  // de perfil: assim ela chega já sem o relatório aberto, que é a ordem mais difícil para a tela.
  let release; const held = new Promise(resolve => { release = resolve; });
  const catalogUrl = url => url.pathname === '/api/v1/admin/reports';
  await page.route(catalogUrl, async route => { if (route.request().method() === 'GET') await held; await route.continue(); });
  const retry = await download(page, page.locator('.rel-result').getByRole('button', { name: 'Tentar de novo' }));
  expect(readXlsx(retry.bytes).sheets.Pedidos.table.ref).toBe('B8:V20');
  await expect(page.locator('.rel-result.ok')).toHaveText('Arquivo baixado. 12 pedidos.');
  expect(downloads).toBe(1);
  expect(app.sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'report.export.%' ORDER BY rowid").all().map(r => r.action)).toEqual(['report.export.falha', 'report.export.ok']);
  // O perfil perde o acesso depois da prévia: o servidor recusa e nada é baixado.
  app.sql.prepare("UPDATE team_members SET role_id='editor-aulas' WHERE user_id=?").run(support.id);
  const refreshed = page.waitForResponse(r => catalogUrl(new URL(r.url())) && r.request().method() === 'GET');
  release();
  expect((await (await refreshed).json()).reports.map(r => r.id)).not.toContain('04');
  await page.unroute(catalogUrl);
  await go(page).click();
  await expect(page.locator('.rel-result.error')).toContainText('O seu perfil não tem mais acesso a este relatório.');
  expect(downloads).toBe(1);
  await page.reload();
  await expect(page.locator('[data-report]')).toHaveText([/Visão geral/, /Avaliações acadêmicas/, /Avaliações dos alunos sobre os cursos/]);
  // Só o Relatório geral, com as abas que o perfil ainda pode ver.
  await expect(page.locator('[data-template]')).toHaveText([/Relatório geral/]);
  await expect(page.locator('[data-template]')).toContainText('Visão geral + Tentativas');
});

test('Atalhos "Exportar" dos módulos abrem a central com os filtros da tela, sem levar a busca para o endereço', async ({ page, app }) => {
  test.setTimeout(90000);
  seedSales(app.sql);
  await enter(page, app, 'gestao', app.admin);
  await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
  // Vendas: período, situação e busca da tela chegam à central; o CSV anterior continua disponível.
  await openScreen(page, 'Vendas');
  await page.getByLabel('Período dos pedidos').selectOption('90');
  await page.getByLabel('Situação do pedido').selectOption('pago');
  await expect(page.getByRole('link', { name: 'CSV rápido' })).toHaveAttribute('href', /^\/api\/v1\/admin\/orders\/list\.csv\?.*status=pago.*dias=90/);
  await page.locator('#panelActions').getByRole('button', { name: 'Exportar', exact: true }).click();
  await expect(page.locator('#panelTitle')).toHaveText('Relatórios e exportações');
  await expect(page.locator('.rel-title')).toHaveText('Vendas e pedidos');
  await expect(page.locator('#rel-preset')).toHaveValue('90d');
  await expect(page.locator('#rel-ref')).toHaveValue('criacao');
  await expect(page.locator('.rel-chips')).toContainText('Situação do pagamento: Pago');
  await expect(page.locator('.rel-chips')).toContainText('Devolução: Nenhuma');
  await fresh(page);
  // "Limpar filtros" e "Restaurar filtros da tela".
  await page.locator('.rel-config .rel-actions').getByRole('button', { name: 'Limpar filtros' }).click();
  await fresh(page);
  await expect(page.locator('.rel-chips')).toContainText('Nenhum filtro além do período.');
  await expect(page.locator('#rel-preset')).toHaveValue('tudo');
  await page.getByRole('button', { name: 'Restaurar filtros da tela' }).click();
  await fresh(page);
  await expect(page.locator('.rel-chips')).toContainText('Devolução: Nenhuma');
  await expect(page.locator('#rel-preset')).toHaveValue('90d');
  // Alunos: o termo de busca segue em memória, nunca no endereço da página.
  await openScreen(page, 'Alunos');
  await page.getByLabel('Buscar aluno por nome, e-mail ou matrícula').fill('demo-003');
  await expect(page.locator('.people-table')).toContainText('demo-003');
  await page.locator('#panelActions').getByRole('button', { name: 'Exportar', exact: true }).click();
  await expect(page.locator('.rel-title')).toHaveText('Alunos');
  await expect(page.locator('#rel-search')).toHaveValue('demo-003');
  await expect(page.locator('.rel-chips')).toContainText('Busca por texto');
  await fresh(page);
  await expect(page.locator('[data-total]')).toHaveText('1 aluno');
  expect(new URL(page.url()).hash).toBe('#relatorios');
  // Painéis do formato anterior: o link de CSV continua igual e ganha o atalho ao lado.
  await openScreen(page, 'Vendas', 'Pix e conciliação');
  await page.locator('#ordersFilter select[name="situacao"]').selectOption('late');
  await expect(page.locator('#ordersCsv')).toHaveAttribute('href', '/api/v1/admin/orders.csv?dias=30&situacao=late');
  await page.locator('#ordersCsv ~ [data-central]').click();
  await expect(page.locator('.rel-title')).toHaveText('Pix e recuperação');
  await expect(page.locator('.rel-chips')).toContainText('Pagamento tardio: Sim');
  await expect(page.locator('#rel-preset')).toHaveValue('30d');
  // Visão geral: o período da tela.
  await openScreen(page, 'Visão geral');
  await page.getByLabel('Período dos indicadores').selectOption('7');
  await page.locator('#panelActions').getByRole('button', { name: 'Exportar', exact: true }).click();
  await expect(page.locator('.rel-title')).toHaveText('Visão geral');
  await expect(page.locator('#rel-preset')).toHaveValue('7d');
});

test('Modelos: o modelo pronto abre com os filtros preenchidos; salvar, reabrir e excluir o próprio modelo', async ({ page, app }) => {
  test.setTimeout(60000);
  seedSales(app.sql);
  await central(page, app);
  await page.locator('[data-template="pix-pendentes"]').click();
  await expect(page.locator('.rel-title')).toHaveText('Pix e recuperação');
  await expect(page.locator('#rel-preset')).toHaveValue('tudo');
  await expect(page.locator('.rel-chips')).toContainText('Ainda válido (sem confirmação): Sim');
  await fresh(page);
  await expect(page.locator('[data-total]')).toHaveText(/^\d+ cobranças? Pix$/);
  // O modelo pronto continua editável antes do download.
  await page.locator('.rel-filter', { hasText: 'Modalidade' }).getByLabel('Individual', { exact: true }).check();
  await page.locator('#rel-search').fill('PV-0012');
  await page.getByRole('button', { name: 'Salvar como modelo' }).click();
  await expect(page.locator('#admDialog')).toContainText('Termos de busca, seleção de registros e dados pessoais não são gravados');
  await page.locator('#admDialog').getByLabel('Nome do modelo').fill('Pix em aberto, individuais');
  await page.locator('#admDialog').getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.locator('#admToast')).toHaveText('Modelo salvo.');
  expect(app.sql.prepare('SELECT config FROM report_models').get().config).not.toContain('PV-0012');
  await page.getByRole('button', { name: 'Todos os relatórios' }).click();
  await expect(page.getByRole('heading', { name: 'Meus modelos salvos' })).toBeVisible();
  await page.getByRole('button', { name: 'Pix em aberto, individuais', exact: true }).click();
  await expect(page.locator('.rel-chips')).toContainText('Modalidade: Individual');
  await expect(page.locator('.rel-chips')).toContainText('Ainda válido (sem confirmação): Sim');
  await expect(page.locator('#rel-search')).toHaveValue('');
  await page.getByRole('button', { name: 'Todos os relatórios' }).click();
  await page.getByRole('button', { name: 'Excluir o modelo Pix em aberto, individuais' }).click();
  await expect(page.locator('#admToast')).toHaveText('Modelo excluído.');
  await expect(page.getByRole('heading', { name: 'Meus modelos salvos' })).toHaveCount(0);
});

for (const width of [390, 768, 1366]) {
  test(`Layout em ${width} px: início e fluxo de filtros sem rolagem horizontal, com foco preservado e sem falhas graves de acessibilidade`, async ({ page, app }) => {
    test.setTimeout(90000);
    seedSales(app.sql);
    await page.setViewportSize({ width, height: 900 });
    await central(page, app);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await audit(page, 'início ' + width);
    await page.locator('[data-report="04"]').click();
    await week(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await audit(page, 'fluxo ' + width);
    // As três etapas aparecem na ordem; no computador, a prévia fica ao lado da configuração.
    const boxes = await page.locator('.rel-step').evaluateAll(steps => steps.map(s => { const r = s.getBoundingClientRect(); return { top: r.top, left: r.left }; }));
    expect(boxes[0].top).toBeLessThan(boxes[1].top);
    if (width >= 1101) expect(boxes[2].left).toBeGreaterThan(boxes[0].left); else expect(boxes[2].top).toBeGreaterThan(boxes[1].top);
    // Botão principal com área de toque confortável; a prévia rola dentro da própria caixa.
    expect((await go(page).boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.locator('.rel-table').evaluate(n => n.scrollWidth > n.clientWidth)).toBe(true);
    // Teclado: marcar um filtro redesenha a tela sem tirar o foco do controle.
    const option = page.locator('.rel-filter', { hasText: 'Modalidade' }).getByLabel('Combo Triplo', { exact: true });
    await option.focus();
    await page.keyboard.press('Space');
    await expect(page.locator('.rel-chips')).toContainText('Modalidade: Combo Triplo');
    await expect(page.locator('.rel-filter', { hasText: 'Modalidade' }).getByLabel('Combo Triplo', { exact: true })).toBeFocused();
    await apply(page);
    await expect(page.locator('[data-total]')).toHaveText('3 pedidos');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}
