import { test, expect, enter } from './fixture.mjs';
import { completeCourse } from '../support/completion.mjs';
import { demoPdf } from '../../services/education/certificate-pdf.mjs';
import { issueDemo, rotateDemoKey, revokeCertificate } from '../../services/education/certificates.mjs';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

test('Certificado experimental permite conferir PDF, detectar alteração e consultar revogação', async ({ page, app, browser, browserName }, info) => {
  await enter(page, app, 'student?qa=1', app.student);
  await page.getByRole('button', { name: /Gerar Pix de teste/ }).click();
  await expect(page.locator('#paymentCode')).toBeVisible();
  expect((await app.confirm()).status).toBe(204);
  const cycle = await completeCourse(app);
  const env = { DB: app.DB, NEXO_ENV: 'test' };
  const key = await crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify']);
  await rotateDemoKey(env, app.admin.id, key.publicKey);
  // O PDF é gerado pelo emissor (lado servidor) com Chromium; no Firefox e no WebKit o aluno só baixa e confere.
  const issuer = browserName === 'chromium' ? browser : await chromium.launch();
  let id;
  try { id = await issueDemo(env, app.admin.id, cycle, key.privateKey, fields => demoPdf(issuer, app.origin, fields)); }
  finally { if (issuer !== browser) await issuer.close(); }
  await page.goto(app.origin + '/student?qa=1#certificados');
  await page.reload();
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Baixar PDF' }).click();
  const pdf = await download;
  const path = info.outputPath('exemplo-qa.pdf');
  await pdf.saveAs(path);
  const contents = await readFile(path);
  expect(contents.slice(0, 5).toString()).toBe('%PDF-');
  const verify = await page.locator('#myCertificates').getByRole('link', { name: 'Verificar' }).getAttribute('href');
  const visitor = await browser.newPage();
  try {
    await visitor.goto(app.origin + verify);
    await expect(visitor.locator('#status')).toContainText('Registro encontrado e assinatura conferida');
    await visitor.locator('#file').setInputFiles({ name: 'exemplo-qa.pdf', mimeType: 'application/pdf', buffer: contents });
    await expect(visitor.locator('#status')).toHaveText('O PDF corresponde ao certificado registrado.');
    await visitor.locator('#file').setInputFiles({ name: 'alterado.pdf', mimeType: 'application/pdf',
      buffer: Buffer.concat([contents, Buffer.from('x')]) });
    await expect(visitor.locator('#status')).toHaveText('O PDF não corresponde ao registro.');
    await revokeCertificate(app.DB, app.admin.id, id, 'Fim da demonstração');
    await visitor.reload();
    await expect(visitor.locator('#status')).toHaveText('Certificado revogado.');
    await page.reload();
    await expect(page.locator('#myCertificates')).toContainText('Revogado');
    await expect(page.getByRole('link', { name: 'Baixar PDF' })).toHaveCount(0);
  } finally { await visitor.close(); }
});
