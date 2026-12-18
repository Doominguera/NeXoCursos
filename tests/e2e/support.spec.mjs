import { test, expect, button, enter, adminLogout, studentLogout } from './fixture.mjs';

test('Aluno e equipe acompanham o mesmo chamado com privacidade, resposta e encerramento', async ({ app, page, browser }) => {
  const staff = await browser.newPage();
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await enter(page, app, 'student#suporte', app.student);
    await button(page, 'Novo chamado').click();
    await page.getByLabel('Assunto do chamado').fill('Dúvida sobre atividades');
    await page.getByLabel('Mensagem para a equipe').fill('Como ver <b>minhas atividades</b>?');
    await button(page, 'Registrar chamado').click();
    await expect(page.locator('#supportDesk')).toContainText('Aguardando atendimento');
    await expect(page.locator('#supportDesk article b')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await enter(staff, app, 'gestao#suporte', app.admin);
    await button(staff, 'Consultar relacionamento').click();
    await expect(staff.locator('#supportDesk')).toContainText('1 chamado aguardando atendimento');
    await button(staff, 'Fila de atendimento').click();
    await button(staff, 'Dúvida sobre atividades').click();
    await expect(staff.locator('#supportDesk')).toContainText('Como ver <b>minhas atividades</b>?');
    await staff.getByLabel('Sua resposta').fill('Consulte a seção Meus cursos.');
    await button(staff, 'Responder').click();
    await expect(staff.locator('#supportDesk')).toContainText('Respondido');
    await page.reload();
    await button(page, 'Meus chamados').click();
    await button(page, 'Dúvida sobre atividades').click();
    await expect(page.locator('#supportDesk')).toContainText('Consulte a seção Meus cursos.');
    page.once('dialog', dialog => dialog.accept());
    await button(page, 'Encerrar chamado').click();
    await expect(page.locator('#supportDesk')).toContainText('Encerrado');
    await expect(button(page, 'Responder')).toHaveCount(0);
    await button(staff, 'Consultar relacionamento').click();
    await expect(staff.locator('#supportDesk')).toContainText('0 chamados aguardando atendimento');
    await adminLogout(staff);
    await studentLogout(page);
    await expect(page).toHaveURL(app.origin + '/');
    for (const client of [staff, page]) await expect(client.locator('#supportDesk')).toHaveCount(0);
  } finally { await staff.close(); }
});
