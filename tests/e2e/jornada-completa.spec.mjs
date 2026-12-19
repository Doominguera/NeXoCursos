// Jornada completa do aluno (entrega das 12 prioridades), no servidor local com o Pix de teste (sem cobrança):
// cadastro → carrinho → compra → matrícula → primeira aula → retomada do vídeo → download → uso do Tutor →
// conclusão → certificado. A conclusão das aulas, atividades e exercícios dos seis módulos é feita pela API da
// própria sala de aula (as mesmas chamadas dos botões), para o teste caber no tempo; a avaliação final e o
// certificado são feitos pela interface.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';
import { seedLibrary } from '../support/library-seed.mjs';
import { COURSES } from '../../services/education/content/index.mjs';

const shot = async (page, name) => { if (process.env.NEXO_SHOTS) await page.screenshot({ path: process.env.NEXO_SHOTS + '/' + name + '.png' }); };
const TITLE = 'Excel Básico — Domínio da Rotina sem Medo de Errar';
const VTT = 'WEBVTT\n\n00:00.000 --> 00:12.000\nLegenda da aula de teste.\n';

test('Jornada do aluno: cadastro, carrinho, compra, matrícula, primeira aula, retomada do vídeo, download, Tutor, conclusão e certificado', async ({ page, app }, info) => {
  test.skip(info.project.use.browserName === 'webkit', 'O WebKit do Playwright no Linux não reproduz WebM (o vídeo de teste).');
  test.setTimeout(240000);
  openCatalog(app);
  seedLibrary(app.sql);
  app.sql.prepare("INSERT INTO tutor_settings(slug, enabled, daily_limit) VALUES ('excel-basico', 1, 20)").run();
  // Aula com vídeo publicada pela Administração (aula 1 do módulo 2), com legenda.
  const course = structuredClone(COURSES['excel-basico']);
  const lesson = course.modules[1].lessons[0];
  lesson.video = { url: '/videos-teste/aula.webm', seconds: 12, captions: '/videos-teste/aula.vtt' };
  const json = JSON.stringify(course);
  app.sql.prepare("INSERT INTO course_content(slug,revision,status,json,sha256,published_at) VALUES ('excel-basico',1,'published',?,?,unixepoch())")
    .run(json, createHash('sha256').update(json).digest('hex'));
  const video = readFileSync(new URL('../fixtures/aula-teste.webm', import.meta.url));
  await page.route('**/videos-teste/aula.webm', route => {
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || '');
    if (!range) return route.fulfill({ status: 200, contentType: 'video/webm', headers: { 'Accept-Ranges': 'bytes' }, body: video });
    const start = Number(range[1]), end = range[2] ? Math.min(Number(range[2]), video.length - 1) : video.length - 1;
    return route.fulfill({ status: 206, contentType: 'video/webm', body: video.subarray(start, end + 1),
      headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${video.length}` } });
  });
  await page.route('**/videos-teste/aula.vtt', route => route.fulfill({ status: 200, contentType: 'text/vtt', body: VTT }));
  await page.setViewportSize({ width: 1440, height: 900 });

  // 1. Carrinho: o visitante escolhe o curso no catálogo e finaliza a compra.
  await page.goto(app.origin + '/cursos');
  await page.getByRole('button', { name: 'Comprar: ' + TITLE }).click();
  await expect(page.locator('#cart-count')).toHaveText('1');
  await page.locator('#cart-link').click();
  await page.locator('#cart-summary').getByRole('link', { name: 'Finalizar compra' }).click();
  await expect(page).toHaveURL(/\/checkout\?itens=excel-basico$/);

  // 2. Cadastro com confirmação do e-mail (código da caixa local de teste).
  await page.locator('#co-register').click();
  const email = 'jornada.completa@example.invalid';
  await page.getByLabel('Nome completo').fill('Marina Jornada Completa');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill('jornada2026completa');
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
  await page.getByLabel('Código de confirmação').fill(app.lastCode(email));
  await page.getByRole('button', { name: 'Confirmar e entrar' }).click();

  // 3. Compra: Pix exclusivo (de teste, sem valor) confirmado pelo provedor de teste; matrícula liberada na hora.
  await expect(page).toHaveURL(/\/checkout\?itens=excel-basico$/);
  await page.getByRole('button', { name: 'Gerar Pix' }).click();
  await expect(page.locator('#co-code')).toHaveValue(/^NEXO-TESTE-SEM-VALOR:[a-f0-9]{32}$/);
  expect((await app.confirm()).status).toBe(204);
  await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 20000 });
  const userId = app.sql.prepare('SELECT id FROM users WHERE email=?').get(email).id;
  expect(app.sql.prepare('SELECT count(*) AS n FROM enrollments WHERE user_id=?').get(userId).n).toBe(1);
  await shot(page, 'jornada-01-pagamento-confirmado');

  // 4. Matrícula e primeira aula, sem pedir login de novo (mesma sessão da compra).
  await page.getByRole('link', { name: 'Começar o curso agora' }).click();
  await expect(page).toHaveURL(app.origin + '/aluno#curso/excel-basico');
  await expect(page.locator('body')).not.toContainText('Entre na sua conta');
  const first = course.modules[0].lessons[0];
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + first.id);
  await page.getByLabel('Sua resposta').fill('Meu plano: estudar 30 minutos por dia, de segunda a sexta.');
  await page.getByRole('button', { name: 'Marcar como concluída' }).click();
  // A aula concluída leva sozinha à próxima; voltando, a aula aparece como concluída.
  await expect(page.locator('.study-flash')).toContainText('Aula concluída e progresso salvo.');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Aula concluída' }).first()).toBeVisible();
  await shot(page, 'jornada-02-primeira-aula');

  // 5. Videoaula: a posição é salva e a aula retoma do mesmo ponto depois de recarregar.
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + lesson.id);
  const player = page.locator('.lesson-media video');
  await page.waitForFunction(() => document.querySelector('.lesson-media video')?.readyState >= 1);
  const saved = page.waitForRequest(r => r.url().includes('/api/v1/study/excel-basico/position') && r.method() === 'POST');
  await player.evaluate(v => new Promise(resolve => { v.addEventListener('seeked', resolve, { once: true }); v.currentTime = 7; }));
  await player.evaluate(v => v.dispatchEvent(new Event('pause')));
  await saved;
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.lesson-media video')?.readyState >= 1);
  await expect.poll(() => player.evaluate(v => Math.round(v.currentTime))).toBe(7);
  await shot(page, 'jornada-03-video-retomado');

  // 6. Download de um material exclusivo da biblioteca do curso.
  await page.getByRole('navigation', { name: 'Seções da Área do Aluno' }).getByRole('link', { name: 'Materiais' }).click();
  const rows = page.locator('#libraryView .mat-item');
  await expect(rows.first()).toBeVisible();
  const download = page.waitForEvent('download');
  await rows.first().getByRole('link', { name: /^Baixar / }).click();
  expect((await download).suggestedFilename()).toMatch(/\.(xlsx|docx|pptx|pdf|csv|txt)$/);

  // 7. NeXo Tutor: pergunta respondida com o trecho e a aula de origem.
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + lesson.id);
  await page.getByRole('tab', { name: 'NeXo Tutor' }).click();
  await page.locator('.tutor').getByLabel('Sua pergunta').fill('O que é a Barra de Fórmulas?');
  await page.locator('.tutor').getByRole('button', { name: 'Perguntar ao Tutor' }).click();
  await expect(page.locator('.tutor-cites a').first()).toHaveAttribute('href', '#curso/excel-basico/' + lesson.id);
  await shot(page, 'jornada-04-tutor');

  // 8. Conclusão dos seis módulos (as mesmas chamadas dos botões da sala de aula).
  const modules = course.modules.filter(m => m.status === 'developed').map(m => ({ id: m.id, lessons: m.lessons.map(l => l.id), quiz: m.quiz.map(q => q.correct) }));
  const failures = await page.evaluate(async list => {
    const post = (path, body) => fetch('/api/v1/study/excel-basico/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => r.ok ? 0 : 1);
    let bad = 0;
    for (const m of list) {
      for (const id of m.lessons) bad += await post('lesson', { lessonId: id, done: true, answer: 'Minha resposta ao exercício da aula.' });
      bad += await post('activity', { moduleId: m.id });
      bad += await post('quiz', { moduleId: m.id, answers: m.quiz });
    }
    return bad;
  }, modules);
  expect(failures).toBe(0);

  // 9. Avaliação final pela interface (o Tutor fica pausado enquanto ela está aberta) e certificado.
  await page.goto(app.origin + '/aluno#curso/excel-basico/avaliacao');
  await expect(page.locator('.study-exam fieldset')).toHaveCount(10);
  expect(await page.evaluate(() => fetch('/api/v1/tutor', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug: 'excel-basico', mode: 'resumir' }) }).then(r => r.status))).toBe(423);
  for (const [i, q] of course.exam.entries()) await page.locator('.study-exam fieldset').nth(i).getByLabel(q.options[q.correct], { exact: true }).check();
  await page.getByRole('button', { name: 'Enviar respostas' }).click();
  await page.getByRole('button', { name: 'Confirmar envio' }).click();
  await expect(page.locator('.study-flash')).toContainText('Aprovado com 100%');
  await page.getByRole('button', { name: 'Minha conta' }).click();
  await page.getByRole('link', { name: 'Meus dados' }).click();
  await page.getByLabel('CPF').fill('00000000191');
  await page.getByRole('button', { name: 'Salvar meus dados' }).click();
  await expect(page.locator('#profileStatus')).toHaveText('Dados salvos. O seu certificado foi emitido.');
  await page.goto(app.origin + '/aluno#certificados');
  const cert = page.locator('#myCertificates .cert-item').filter({ hasText: TITLE.split(' — ')[0] });
  await expect(cert).toHaveCount(1);
  const code = (await cert.textContent()).match(/NX-[0-9A-Z]{4}-[0-9A-Z]{4}/)[0];
  await shot(page, 'jornada-05-certificado');
  // Verificação pública do certificado, sem login.
  await page.goto(app.origin + '/certificado?codigo=' + code);
  await expect(page.locator('#result-badge')).toHaveText('Certificado válido');
  await expect(page.locator('#r-cpf')).toHaveText('***.000.001-**');
});
