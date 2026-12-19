// Pedido de 19/12/2026: o chamado aberto pelo aluno na Área do Aluno aparece em Atendimento › Chamados para a equipe
// responder; o aluno só volta a escrever depois da resposta da equipe.
import { test, expect, button, enter } from './fixture.mjs';

test('Chamado do aluno aparece em Atendimento › Chamados, é respondido pela equipe e só então o aluno responde', async ({ app, page, browser }) => {
  const staffContext = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'pt-BR' });
  const staff = await staffContext.newPage();
  try {
    await enter(page, app, 'aluno#suporte', app.student);
    await button(page, 'Novo chamado').click();
    await page.getByLabel('Assunto do chamado').fill('Não encontro o certificado');
    await page.getByLabel('Mensagem para a equipe').fill('Concluí o curso e o certificado não aparece.');
    await button(page, 'Registrar chamado').click();
    await expect(page.locator('#supportDesk')).toContainText('Aguardando atendimento');
    // Antes do retorno da equipe, o aluno não escreve de novo.
    await expect(page.locator('#supportDesk .support-wait')).toContainText('Aguardando a resposta da equipe');
    await expect(page.getByLabel('Sua resposta')).toHaveCount(0);
    await enter(staff, app, 'gestao#atendimento', app.admin);
    const item = staff.locator('.ticket-list').getByText('Não encontro o certificado');
    await expect(item).toBeVisible();
    await item.click();
    await staff.locator('.composer textarea').fill('O certificado sai logo depois da aprovação na avaliação final.');
    await staff.getByRole('button', { name: 'Enviar resposta' }).click();
    await expect(staff.locator('.thread')).toContainText('O certificado sai logo depois da aprovação');
    // Com a resposta da equipe, o aluno volta a poder responder.
    await page.reload();
    await button(page, 'Meus chamados').click();
    await button(page, 'Não encontro o certificado').click();
    await expect(page.locator('#supportDesk')).toContainText('O certificado sai logo depois da aprovação');
    await page.getByLabel('Sua resposta').fill('Obrigado, vou fazer a avaliação.');
    await button(page, 'Responder').click();
    await expect(page.locator('#supportDesk')).toContainText('Aguardando atendimento');
    // A lista da equipe se atualiza sozinha (sem recarregar a página).
    await staff.evaluate(() => dispatchEvent(new Event('focus')));
    await expect(staff.locator('.ticket-list')).toContainText('Não encontro o certificado');
  } finally { await staffContext.close(); }
});
