import { test, expect, enter, openPanel } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Gerenciador de imagens da gestão (envio, enquadramento, prévia, cancelamento, versões, volta ao original e
// histórico, com efeito imediato no site) e cartões dos cursos na área do aluno.

// Imagem de origem gerada no próprio navegador (PNG), sem arquivos de terceiros.
async function sourceImage(page, width, height) {
  return Buffer.from(await page.evaluate(async ([w, h]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#143b63'); g.addColorStop(1, '#18a9be');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 120px sans-serif'; ctx.fillText('Capa de teste', 80, h / 2);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    return [...new Uint8Array(await blob.arrayBuffer())];
  }, [width, height]));
}

test.describe('Imagens dos cursos pela gestão', () => {
  test('Envio com enquadramento e prévia, cancelamento, troca imediata no site, versões, original e histórico', async ({ page, app, browser }) => {
    openCatalog(app);
    await enter(page, app, 'gestao#imagens', app.admin);
    await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
    const panel = page.locator('#imagens');
    await panel.getByLabel('Curso').selectOption('excel-avancado');
    const cover = panel.locator('.images-kind[data-kind="cover"]');
    await expect(cover).toContainText('Em uso: arte original do site');
    const png = await sourceImage(page, 1920, 1080);

    // Formatos e tamanhos recusados antes de qualquer envio.
    await cover.locator('input[type=file]').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
    await expect(page.locator('#imagesStatus')).toHaveText('Formato não aceito: use JPG, PNG ou WebP.');
    await cover.locator('input[type=file]').setInputFiles({ name: 'pequena.png', mimeType: 'image/png', buffer: await sourceImage(page, 800, 450) });
    await expect(page.locator('#imagesStatus')).toHaveText('A imagem tem 800×450 pixels; o mínimo é 1280×720.');

    // Prévia e cancelamento: nada é salvo.
    await cover.locator('input[type=file]').setInputFiles({ name: 'nova-capa.png', mimeType: 'image/png', buffer: png });
    await expect(cover.locator('canvas.images-preview')).toBeVisible();
    await cover.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#imagesStatus')).toHaveText('Alteração cancelada. Nada foi salvo.');
    expect(app.sql.prepare('SELECT count(*) n FROM course_images').get().n).toBe(0);

    // Envio com ajuste de enquadramento.
    await cover.locator('input[type=file]').setInputFiles({ name: 'nova-capa.png', mimeType: 'image/png', buffer: png });
    await cover.getByLabel('Zoom').fill('1.3');
    await cover.getByLabel('Posição horizontal').fill('20');
    await cover.getByLabel('Descrição para leitores de tela').fill('Capa de teste em azul com o nome do curso');
    page.once('dialog', d => d.accept());
    await cover.getByRole('button', { name: 'Salvar e usar no site' }).click();
    await expect(page.locator('#imagesStatus')).toContainText('Imagem salva e em uso no site.');
    const saved = app.sql.prepare('SELECT id, mime, framing_json FROM course_images').get();
    expect(['image/webp', 'image/jpeg']).toContain(saved.mime);
    expect(JSON.parse(saved.framing_json)).toEqual({ zoom: 1.3, x: 0.2, y: 0.5 });
    await expect(cover).toContainText('Em uso: versão enviada em');

    // O site usa a nova capa na hora, sem publicação; a thumbnail continua a original.
    const visitor = await browser.newContext({ ignoreHTTPSErrors: true });
    const site = await visitor.newPage();
    try {
      await site.goto(app.origin + '/cursos');
      const img = site.locator('#courses article').filter({ hasText: 'Excel Avançado' }).locator('a.cover-link img.cover');
      await expect(img).toHaveAttribute('src', `/api/v1/media/${saved.id}/640`);
      await expect(img).toHaveAttribute('alt', 'Excel Avançado — Automação, Modelagem e Dashboards Executivos: Capa de teste em azul com o nome do curso');
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
      await site.goto(app.origin + '/curso?c=excel-avancado');
      await expect(site.locator('#course-cover img.cover')).toHaveAttribute('src', /\/assets\/images\/courses\/excel-avancado\/thumbnail-640\.webp/);
      await expect(site.locator('#related')).toBeVisible();

      // Volta à arte original e depois à versão enviada, pela lista de versões.
      page.once('dialog', d => d.accept());
      await cover.getByRole('button', { name: 'Restaurar arte original do site' }).click();
      await expect(page.locator('#imagesStatus')).toHaveText('Arte original restaurada no site.');
      await site.goto(app.origin + '/cursos');
      await expect(site.locator('#courses article').filter({ hasText: 'Excel Avançado' }).locator('img.cover')).toHaveAttribute('src', /\/assets\/images\/courses\/excel-avancado\/cover-640\.webp/);
      page.once('dialog', d => d.accept());
      await cover.getByRole('button', { name: /^Usar a versão de / }).click();
      await expect(page.locator('#imagesStatus')).toHaveText('Versão anterior em uso no site.');
      await site.reload();
      await expect(site.locator('#courses article').filter({ hasText: 'Excel Avançado' }).locator('img.cover')).toHaveAttribute('src', `/api/v1/media/${saved.id}/640`);
    } finally { await visitor.close(); }

    await expect(page.locator('#imagesHistory tr')).toHaveCount(3);
    await expect(page.locator('#imagesHistory')).toContainText('Nova imagem enviada');
    await expect(page.locator('#imagesHistory')).toContainText('Arte original do site restaurada');
    await expect(page.locator('#imagesHistory')).toContainText('Versão anterior colocada em uso');
    // Atalho do editor do curso abre o gerenciador no curso escolhido.
    await openPanel(page, 'Cursos e ofertas');
    await page.getByRole('button', { name: /^Editar Excel Básico/ }).click();
    await page.getByRole('button', { name: 'Trocar capa e thumbnail' }).click();
    await expect(page.locator('#panelTitle')).toHaveText('Catálogo de cursos');
    await expect(page.getByRole('navigation', { name: 'Seções da tela' }).getByRole('link', { name: 'Imagens' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#imagesCourse')).toHaveValue('excel-basico');
  });
});

test.describe('Área do aluno', () => {
  test('Cartões com a capa, situação e progresso reais; capa e botão abrem o curso; nada de progresso inventado', async ({ page, app }) => {
    openCatalog(app);
    const version = slug => app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
    const enroll = slug => { const id = crypto.randomUUID(); app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(id, app.student.id, version(slug)); return id; };
    const started = enroll('excel-basico');
    enroll('ia-do-zero-na-pratica');
    // Plano com duas atividades de 2400 minutos e uma validada: 50% real.
    const activities = [{ id: 'a0', title: 'Atividade 1', body: 'Conteúdo', minutes: 2400 }, { id: 'a1', title: 'Atividade 2', body: 'Conteúdo', minutes: 2400 }];
    const exam = Array.from({ length: 10 }, (_, i) => ({ id: 'q' + i, prompt: 'Pergunta ' + i, options: ['a', 'b'], correct: 0 }));
    app.sql.prepare('INSERT INTO academic_plans(version_id,reviewer_id,review_json,activities_json,exams_json,total_minutes) VALUES (?,?,?,?,?,?)')
      .run(version('excel-basico'), app.admin.id, '{}', JSON.stringify(activities), JSON.stringify(Array(5).fill(exam)), 4800);
    const cycle = crypto.randomUUID();
    app.sql.prepare("INSERT INTO academic_cycles VALUES (?,?,1,'active')").run(cycle, started);
    app.sql.prepare('INSERT INTO academic_credits(cycle_id,activity_id,minutes,reviewer_id,evidence_id) VALUES (?,?,?,?,?)').run(cycle, 'a0', 2400, app.admin.id, 'ev-1');

    // Progresso real no ambiente de estudo: uma aula concluída de 17. Os minutos do plano anterior não contam.
    app.sql.prepare("INSERT INTO learning_lessons(user_id,slug,lesson_id) VALUES (?,'excel-basico','m1-l1')").run(app.student.id);

    await enter(page, app, 'student#cursos', app.student);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    const cards = page.locator('#myEnrollments li.course-card');
    await expect(cards).toHaveCount(2);
    // Pôsteres da biblioteca: imagem vertical do curso, progresso por aulas e ação conforme a situação.
    const excel = cards.filter({ has: page.getByRole('heading', { name: /^Excel Básico/ }) });
    await expect(excel.locator('.course-status')).toHaveText('Em andamento');
    await expect(excel.locator('.meta')).toHaveText('1 de 17 aulas5%');
    await expect(excel.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5');
    await expect(excel.locator('img.art')).toHaveAttribute('src', /\/assets\/images\/courses\/excel-basico\/poster-320\.webp/);
    await expect(excel.getByRole('heading', { name: 'Excel Básico — Domínio da Rotina sem Medo de Errar' })).toBeVisible();
    const ia = cards.filter({ has: page.getByRole('heading', { name: /^IA do Zero/ }) });
    await expect(ia.locator('.course-status')).toHaveText('Não iniciado');
    await expect(ia.locator('.meta')).toHaveText('0 de 17 aulas0%');
    await expect(ia.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');

    // "Continuar" abre a sala de aula na aula em andamento; "Iniciar curso" abre a apresentação.
    await excel.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page).toHaveURL(/#curso\/excel-basico\/(apresentacao|m[0-9]-l[0-9])$/);
    await expect(page.locator('.top-progress')).toContainText('5%');
    await page.getByRole('link', { name: 'Voltar para Cursos' }).click();
    await ia.getByRole('button', { name: 'Iniciar curso', exact: true }).click();
    await expect(page.locator('#crumbs')).toContainText('IA do Zero na Prática');
    // A API devolve só as matrículas do próprio aluno.
    expect(await page.evaluate(async () => (await (await fetch('/api/v1/enrollments')).json()).items.length)).toBe(2);
  });
});
