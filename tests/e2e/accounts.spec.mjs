import { test, expect, enter } from './fixture.mjs';

const link = (app, email, path) => app.sql.prepare('SELECT body FROM mail_simulated WHERE to_email=? ORDER BY rowid DESC')
  .all(email).map(r => r.body.match(new RegExp(path + '#[a-f0-9]{64}'))?.[0]).find(Boolean);

test.describe('Conta do aluno', () => {
  test.skip(({ browserName }) => browserName === 'webkit', 'Sessão Secure exige HTTPS no servidor local de testes');

  test('Cadastro, confirmação por link e entrada com senha levam à área do aluno com saudação', async ({ page, app }) => {
    await page.goto(app.origin + '/cadastro');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.locator('#form-status')).toHaveText('Revise os campos destacados.');
    await expect(page.getByLabel('Nome')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Nome')).toBeFocused();
    await page.getByLabel('Nome').fill('Bruna Teste');
    await page.getByLabel('E-mail').fill('bruna@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('planilha2026');
    await page.getByRole('button', { name: 'Mostrar' }).click();
    await expect(page.getByLabel('Senha', { exact: true })).toHaveAttribute('type', 'text');
    await page.getByLabel(/Li e aceito/).check();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.locator('#form-status')).toContainText('Enviamos um link de confirmação para bruna@example.invalid');

    await page.goto(app.origin + '/entrar');
    await page.getByLabel('E-mail').fill('bruna@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('planilha2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.locator('#form-status')).toContainText('Confirme seu e-mail');
    await expect(page.getByRole('button', { name: 'Reenviar link de confirmação' })).toBeVisible();

    await page.goto(app.origin + link(app, 'bruna@example.invalid', '/confirmar-email'));
    await expect(page.locator('#form-status')).toHaveText('E-mail confirmado. Sua conta está ativa.');
    expect(page.url()).toBe(app.origin + '/confirmar-email');
    await page.getByRole('link', { name: 'Entrar', exact: true }).last().click();
    await page.getByLabel('E-mail').fill('bruna@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('planilha2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(app.origin + '/student');
    await expect(page.locator('#greeting')).toHaveText('Olá, Bruna. Bom ver você de volta.');
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
  });

  test('Recuperação gera link de uso único, troca a senha e a equipe vê só a caixa simulada', async ({ page, app, browser }) => {
    await page.goto(app.origin + '/cadastro');
    await page.getByLabel('Nome').fill('Caio Teste');
    await page.getByLabel('E-mail').fill('caio@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('primeira2026');
    await page.getByLabel(/Li e aceito/).check();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.locator('#form-status')).toContainText('Enviamos');
    await page.goto(app.origin + link(app, 'caio@example.invalid', '/confirmar-email'));
    await expect(page.locator('#form-status')).toContainText('E-mail confirmado');

    await page.goto(app.origin + '/recuperar-senha');
    await page.getByLabel('E-mail').fill('caio@example.invalid');
    await page.getByRole('button', { name: 'Enviar link' }).click();
    await expect(page.locator('#form-status')).toContainText('Se o e-mail estiver cadastrado');
    const reset = link(app, 'caio@example.invalid', '/redefinir-senha');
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

    const context = await browser.newContext({ locale: 'pt-BR' });
    const staff = await context.newPage();
    try {
      await enter(staff, app, 'gestao', app.admin.code);
      await expect(staff.locator('#outboxList li')).toHaveCount(2); // confirmação e nova senha
      await expect(staff.locator('#outboxList')).toContainText('Redefina sua senha na NeXo Cursos');
      await expect(staff.locator('#outboxList a').first()).toHaveText(/link de uso único/);
      await staff.getByRole('button', { name: 'Sair' }).click();
      await expect(staff.locator('#outboxList li')).toHaveCount(0);
    } finally { await context.close(); }
  });
});
