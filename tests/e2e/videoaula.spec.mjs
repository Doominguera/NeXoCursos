// Prioridade 11 no reprodutor: aula com vídeo, legenda e transcrição associadas pelo conteúdo publicado; velocidade
// lembrada, legendas que ligam e desligam, tela cheia e retomada da última posição por aluno e por aula, inclusive em
// outro dispositivo. O vídeo do teste (12 s, WebM, em tests/fixtures) é entregue pela rota interceptada.
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, enter } from './fixture.mjs';
import { COURSES } from '../../services/education/content/index.mjs';

function enroll(app, userId, slug) {
  let version = app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug)?.version_id;
  if (!version) {
    const course = randomUUID(); version = randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
  }
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, version);
}
const VTT = 'WEBVTT\n\n00:00.000 --> 00:05.000\nPrimeira legenda da aula de teste.\n\n00:05.000 --> 00:12.000\nSegunda legenda da aula de teste.\n';

test('Videoaula: velocidade lembrada, legendas, tela cheia e retomada por aula em outro dispositivo', async ({ page, app, browser, browserName }) => {
  test.skip(browserName === 'webkit', 'O WebKit do Playwright no Linux não reproduz WebM; o reprodutor é o mesmo elemento de vídeo nativo.');
  test.setTimeout(90000);
  // Vídeo de teste versionado (12 s, 160×90, WebM, 72 KB), para a CI não depender do ffmpeg. Gerado com:
  // ffmpeg -f lavfi -i testsrc=size=160x90:rate=10 -f lavfi -i anullsrc=r=48000:cl=mono -t 12 -c:v libvpx -b:v 40k
  //   -c:a libopus -b:a 16k -shortest -fflags +bitexact tests/fixtures/aula-teste.webm
  const video = readFileSync(new URL('../fixtures/aula-teste.webm', import.meta.url));
  // Conteúdo publicado pela Administração: a aula 1 do módulo 2 passa a ter vídeo, legenda e transcrição.
  const course = structuredClone(COURSES['excel-basico']);
  const lesson = course.modules[1].lessons[0];
  lesson.video = { url: '/videos-teste/aula.webm', seconds: 12, captions: '/videos-teste/aula.vtt' };
  lesson.transcript = [{ at: 0, text: 'Primeira legenda da aula de teste.' }, { at: 5, text: 'Segunda legenda da aula de teste.' }];
  const json = JSON.stringify(course);
  app.sql.prepare("INSERT INTO course_content(slug,revision,status,json,sha256,published_at) VALUES ('excel-basico',1,'published',?,?,unixepoch())")
    .run(json, createHash('sha256').update(json).digest('hex'));
  const serve = async p => {
    // Como um servidor de arquivos estáticos: aceita pedidos parciais (Range), que o navegador usa para avançar no vídeo.
    await p.route('**/videos-teste/aula.webm', route => {
      const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || '');
      if (!range) return route.fulfill({ status: 200, contentType: 'video/webm', headers: { 'Accept-Ranges': 'bytes' }, body: video });
      const start = Number(range[1]), end = range[2] ? Math.min(Number(range[2]), video.length - 1) : video.length - 1;
      return route.fulfill({ status: 206, contentType: 'video/webm', body: video.subarray(start, end + 1),
        headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${video.length}` } });
    });
    await p.route('**/videos-teste/aula.vtt', route => route.fulfill({ status: 200, contentType: 'text/vtt', body: VTT }));
  };
  const who = await app.identity('student', 'video@example.invalid', 'Caio Mendes Prado');
  enroll(app, who.id, 'excel-basico');
  await serve(page);
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + lesson.id);
  const player = page.locator('.lesson-media video');
  await expect(player).toBeVisible();
  await page.waitForFunction(() => document.querySelector('.lesson-media video')?.readyState >= 1);
  // Velocidade: muda o vídeo e fica lembrada neste navegador.
  const speed = page.getByLabel('Velocidade do vídeo');
  await expect(speed).toHaveValue('1');
  await speed.selectOption('1.5');
  expect(await player.evaluate(v => v.playbackRate)).toBe(1.5);
  // Legendas: ligadas por padrão, desligam pelo botão.
  const captions = page.getByRole('button', { name: 'Legendas' });
  await expect(captions).toHaveAttribute('aria-pressed', 'true');
  await captions.click();
  await expect(captions).toHaveAttribute('aria-pressed', 'false');
  expect(await player.evaluate(v => v.textTracks[0].mode)).toBe('hidden');
  // Tela cheia: o vídeo e os controles juntos.
  await page.getByRole('button', { name: 'Tela cheia' }).click();
  // O modo tela cheia do navegador sem janela só é conferido no Chromium; nos demais, o botão não pode gerar erro.
  if (browserName === 'chromium') {
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className || '')).toContain('lesson-media');
    await page.evaluate(() => document.exitFullscreen());
  } else await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  // Posição: pausa aos 7 s; a posição vai para o servidor.
  const saved = page.waitForRequest(r => r.url().includes('/api/v1/study/excel-basico/position') && r.method() === 'POST');
  await player.evaluate(v => new Promise(resolve => { v.addEventListener('seeked', resolve, { once: true }); v.currentTime = 7; }));
  await player.evaluate(v => { v.dispatchEvent(new Event('timeupdate')); v.dispatchEvent(new Event('pause')); });
  expect(JSON.parse((await saved).postData()).seconds).toBe(7);
  await expect.poll(() => app.sql.prepare('SELECT seconds FROM lesson_positions WHERE user_id=? AND lesson_id=?').get(who.id, lesson.id)?.seconds).toBe(7);
  // Outra aula e de volta: cada aula guarda o próprio ponto.
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + course.modules[1].lessons[1].id);
  await expect(page.getByRole('heading', { level: 1, name: course.modules[1].lessons[1].title })).toBeVisible();
  await page.reload();
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + lesson.id);
  await page.waitForFunction(() => document.querySelector('.lesson-media video')?.readyState >= 1);
  await expect.poll(() => player.evaluate(v => Math.round(v.currentTime))).toBe(7);
  await expect(page.getByLabel('Velocidade do vídeo')).toHaveValue('1.5');
  // Outro dispositivo (outro navegador, sem nada guardado): retoma do mesmo ponto pelo servidor.
  const other = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const phone = await other.newPage();
  await serve(phone);
  await enter(phone, app, 'aluno', who);
  await phone.goto(app.origin + '/aluno#curso/excel-basico/' + lesson.id);
  await phone.waitForFunction(() => document.querySelector('.lesson-media video')?.readyState >= 1);
  await expect.poll(() => phone.locator('.lesson-media video').evaluate(v => Math.round(v.currentTime))).toBe(7);
  await expect(phone.getByLabel('Velocidade do vídeo')).toHaveValue('1');
  // Transcrição ligada ao vídeo e conteúdo em texto preservado.
  await phone.getByRole('tab', { name: 'Transcrição' }).click();
  await expect(phone.getByRole('tabpanel')).toContainText('Segunda legenda da aula de teste.');
  expect(await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await other.close();
});
