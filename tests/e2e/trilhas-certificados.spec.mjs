// Prioridade 17 na interface: com certificado válido nos três cursos da trilha de IA, o aluno vê o certificado da
// trilha na tela Trilhas e em Certificados; a consulta pública mostra a trilha, os cursos e o CPF mascarado; a
// Administração lista, revoga com justificativa e a consulta passa a mostrar o revogado.
import { randomUUID } from 'node:crypto';
import { test, expect, enter, openScreen } from './fixture.mjs';

const IA = ['ia-do-zero-na-pratica', 'automacoes-sem-codigo', 'assistente-de-trabalho'];
const CPF = '52998224725';

function certify(app, who, slug, n) {
  const attempt = randomUUID();
  app.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed)
    VALUES (?,?,?,1,'[0,0,0,0,0,0,0,0,0,0]',10,100,70,1)`).run(attempt, who.id, slug);
  app.sql.prepare(`INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,issued_at,pdf,pdf_sha256)
    VALUES (?,?,?,?,?,1,?,?,'***.982.247-**',80,100,unixepoch(),unixepoch(),?,?)`).run(randomUUID(), 'NX-TST' + n + '-E2E' + n, who.id, slug, attempt,
    'Curso ' + slug, 'Marina Lopes Teixeira', new Uint8Array(1200).fill(37), 'b'.repeat(64));
}

test('Certificado de trilha: tela Trilhas, lista do aluno, consulta pública e revogação na Administração', async ({ page, app, browser }) => {
  test.setTimeout(90000);
  const who = await app.identity('student', 'trilha-ia@example.invalid', 'Marina Lopes Teixeira');
  app.sql.prepare('INSERT INTO student_profiles(user_id, cpf) VALUES (?,?)').run(who.id, CPF);
  IA.forEach((slug, i) => certify(app, who, slug, i + 1));
  await enter(page, app, 'aluno', who);
  // A lista de certificados emite o que faltava (quem já tinha os três cursos) e mostra a trilha primeiro.
  await page.goto(app.origin + '/aluno#certificados');
  const trailItem = page.locator('#myCertificates .cert-item.trail');
  await expect(trailItem).toHaveCount(1);
  await expect(trailItem).toContainText('Trilha Inteligência Artificial e Automação');
  await expect(trailItem).toContainText('240 horas somadas dos cursos');
  await expect(page.locator('#certificateStatus')).toContainText('certificado da trilha Inteligência Artificial e Automação');
  const code = app.sql.prepare('SELECT code FROM trail_certificates WHERE user_id=?').get(who.id).code;
  // Tela Trilhas: a trilha de IA mostra o certificado emitido, com código e link do PDF.
  await page.goto(app.origin + '/aluno#trilhas/ia-e-automacao');
  await expect(page.getByRole('heading', { level: 1, name: 'Inteligência Artificial e Automação' })).toBeVisible();
  const box = page.locator('.trail-cert');
  await expect(box).toHaveAttribute('data-state', 'issued');
  await expect(box).toContainText('Código ' + code);
  await expect(box.getByRole('link', { name: 'Ver certificado' })).toHaveAttribute('href', /\/api\/v1\/certificates\/[0-9a-f-]{36}\/pdf\?ver=1$/);
  // Outra trilha, sem os cursos: explica o que falta.
  await page.goto(app.origin + '/aluno#trilhas/desenvolvimento-de-carreira');
  await expect(page.locator('.trail-cert')).toHaveAttribute('data-state', 'pending');
  await expect(page.locator('.trail-cert')).toContainText('Conclua os 4 cursos');
  // Consulta pública sem sessão: trilha, cursos e CPF mascarado.
  const visitor = await browser.newPage({ ignoreHTTPSErrors: true });
  await visitor.goto(app.origin + '/certificado?codigo=' + code);
  await expect(visitor.locator('#result-title')).toHaveText('Certificado de conclusão de trilha');
  await expect(visitor.locator('#r-course-label')).toHaveText('Trilha');
  await expect(visitor.locator('#r-course')).toHaveText('Inteligência Artificial e Automação');
  await expect(visitor.locator('#r-trail li')).toHaveCount(3);
  await expect(visitor.locator('#r-cpf')).toHaveText('***.982.247-**');
  await expect(visitor.locator('#r-hours')).toHaveText('240 horas');
  // Administração: lista e revogação com justificativa.
  const admin = await browser.newPage({ ignoreHTTPSErrors: true });
  await enter(admin, app, 'gestao', app.admin);
  await openScreen(admin, 'Certificados', 'Certificados de trilha', 'Certificados');
  const row = admin.locator('#trailCertRows tr', { hasText: code });
  await expect(row).toContainText('Inteligência Artificial e Automação');
  await expect(row).toContainText('240 h');
  await row.getByRole('button', { name: 'Revogar ' + code }).click();
  const dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Justificativa').fill('Teste de revogação da trilha');
  await dialog.getByRole('button', { name: 'Revogar', exact: true }).click();
  await expect(admin.locator('#trailCertStatus')).toContainText('Certificado ' + code + ' revogado.');
  await expect(row).toContainText('Revogado');
  await visitor.reload();
  await expect(visitor.locator('#result-badge')).toHaveText('Certificado revogado');
  // Os certificados dos cursos continuam válidos.
  expect(app.sql.prepare('SELECT count(*) AS n FROM course_certificates WHERE user_id=? AND revoked_at IS NULL').get(who.id).n).toBe(3);
  await visitor.close();
  await admin.close();
});
