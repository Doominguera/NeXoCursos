import { test, expect, enter, openPanel } from './fixture.mjs';

const link = (app, email, path) => app.sql.prepare('SELECT body FROM mail_simulated WHERE to_email=? ORDER BY rowid DESC')
  .all(email).map(r => r.body.match(new RegExp(path + '#[a-f0-9]{64}'))?.[0]).find(Boolean);
const email = page => page.getByLabel('E-mail', { exact: true });

test.describe('Conta e acesso', () => {

  test('Cadastro abre "Confirme seu e-mail" com destino mascarado; o código certo leva à Área do Aluno com saudação', async ({ page, app }) => {
    await page.goto(app.origin + '/cadastro');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.locator('#form-status')).toHaveText('Revise os campos destacados.');
    await expect(page.getByLabel('Nome completo')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Nome completo')).toBeFocused();
    await page.getByLabel('Nome completo').fill('Bruna Teste');
    await email(page).fill('bruna@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('planilha2026');
    await page.getByRole('button', { name: 'Mostrar' }).click();
    await expect(page.getByLabel('Senha', { exact: true })).toHaveAttribute('type', 'text');
    await page.getByLabel(/Li e aceito/).check();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeFocused();
    await expect(page.locator('#code-dest')).toHaveText('br•••@example.invalid');
    await expect(page.getByRole('button', { name: 'Reenviar código' })).toBeDisabled();
    await expect(page.locator('#code-timer')).toContainText('Você pode pedir outro código em 0:');
    // Código errado mostra quantas tentativas restam; recarregar a página retoma a mesma etapa.
    await page.getByLabel('Código de confirmação').fill('000000');
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
    await expect(page.locator('#code-error')).toContainText(/Código incorreto|tentativas/);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    const code = app.lastCode('bruna@example.invalid');
    await page.getByLabel('Código de confirmação').fill(code);
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
    await expect(page).toHaveURL(app.origin + '/student');
    // Nenhuma senha, código ou token no armazenamento do navegador nem acessível ao JavaScript.
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
    expect(stored).not.toContain('planilha2026');
    expect(stored).not.toContain(code);
    expect(stored).not.toMatch(/[a-f0-9]{64}/);
    await expect(page.locator('#greeting')).toHaveText('Olá, Bruna. Bom ver você de volta.');
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    // Recarregar e fechar/reabrir a aba mantêm a sessão; o site reconhece o aluno sem nova entrada.
    await page.reload();
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    const again = await page.context().newPage();
    await page.close();
    await again.goto(app.origin + '/cursos');
    await expect(again.locator('.site-header').getByRole('link', { name: 'Meus cursos' })).toBeVisible();
    await again.locator('.site-header').getByRole('link', { name: 'Meus cursos' }).click();
    await expect(again).toHaveURL(app.origin + '/student');
    await expect(again.locator('#sessionStatus')).toHaveText('Sessão ativa');
    const cookie = (await again.context().cookies()).find(c => c.name === '__Host-nexo');
    expect(cookie.httpOnly && cookie.secure && cookie.sameSite === 'Strict').toBe(true);
    expect(cookie.expires * 1000).toBeGreaterThan(Date.now() + 25 * 86400 * 1000);
  });

  test('Entrada: senha errada recusada, "Corrigir e-mail" volta ao início, reenvio troca o código e "Sair" vale para todas as abas', async ({ page, app }) => {
    await page.goto(app.origin + '/entrar');
    await email(page).fill(app.student.email);
    await page.getByLabel('Senha', { exact: true }).fill('errada12345');
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.locator('#form-status')).toHaveText('E-mail ou senha incorretos.');
    await expect(page.locator('#code-step')).toBeHidden();
    await page.getByLabel('Senha', { exact: true }).fill(app.student.password);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    await page.getByRole('button', { name: 'Corrigir e-mail' }).click();
    await expect(email(page)).toBeFocused();
    await expect(page.locator('#code-step')).toBeHidden();
    await page.getByLabel('Senha', { exact: true }).fill(app.student.password);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    const first = app.lastCode(app.student.email);
    // Reenvio liberado depois da contagem: o código anterior deixa de valer.
    app.sql.prepare('UPDATE login_challenges SET sent_at=sent_at-61 WHERE used_at IS NULL').run();
    await page.reload();
    await page.getByRole('button', { name: 'Reenviar código' }).click();
    await expect(page.locator('#form-status')).toContainText('Enviamos um novo código');
    expect(app.lastCode(app.student.email)).not.toBe(first);
    await page.getByLabel('Código de confirmação').fill(first);
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
    await expect(page.locator('#code-error')).toContainText('Código incorreto');
    await page.getByLabel('Código de confirmação').fill(app.lastCode(app.student.email));
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
    await expect(page).toHaveURL(app.origin + '/student');
    const other = await page.context().newPage();
    await other.goto(app.origin + '/student');
    await expect(other.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(app.origin + '/');
    await expect(other).toHaveURL(/\/entrar\?next=%2Fstudent/);
    expect(await other.evaluate(async () => (await fetch('/api/v1/me')).status)).toBe(401);
  });

  test('Esqueci minha senha: link de uso único, nova senha encerra as sessões e a Administração não guarda códigos', async ({ page, app, browser }) => {
    await page.goto(app.origin + '/recuperar-senha');
    await email(page).fill(app.student.email);
    await page.getByRole('button', { name: 'Enviar link' }).click();
    await expect(page.locator('#form-status')).toContainText('Se o e-mail estiver cadastrado');
    const reset = link(app, app.student.email, '/redefinir-senha');
    await page.goto(app.origin + reset);
    await page.getByLabel('Nova senha', { exact: true }).fill('segunda2026x');
    await page.getByLabel('Repita a nova senha').fill('diferente2026');
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page.locator('#confirm-error')).toHaveText('As senhas não são iguais.');
    await page.getByLabel('Repita a nova senha').fill('segunda2026x');
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page.locator('#form-status')).toContainText('Senha alterada');
    await page.goto('about:blank'); // nova carga da página, não só troca do fragmento
    await page.goto(app.origin + reset);
    await page.getByLabel('Nova senha', { exact: true }).fill('terceira2026');
    await page.getByLabel('Repita a nova senha').fill('terceira2026');
    await page.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(page.locator('#form-status')).toContainText('Link inválido ou expirado');
    await enter(page, app, 'student', { email: app.student.email, password: 'segunda2026x' });
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');

    const context = await browser.newContext({ locale: 'pt-BR' });
    const staff = await context.newPage();
    try {
      await enter(staff, app, 'gestao', app.admin);
      await openPanel(staff, 'Configurações');
      await expect(staff.locator('#mailRows')).toContainText('Nova senha');
      await expect(staff.locator('#mailRows')).toContainText('Código de acesso');
      await expect(staff.locator('#mailRows')).not.toContainText(/\d{6}|[a-f0-9]{64}/);
      await expect(staff.locator('#mailRows')).toContainText('st•••@example.invalid');
    } finally { await context.close(); }
  });
});
