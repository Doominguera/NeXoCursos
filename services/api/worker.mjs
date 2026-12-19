import { operations } from './operations.mjs';
import { communications, processDue } from './communications.mjs';
import { support } from './support.mjs';
import { certificateRoute } from '../education/certificates.mjs';
import { qaCheckout, checkoutOrder, simulatedApprovals, pixWebhook, publicOffers, checkoutQuote, reconcilePending } from '../finance/qa-checkout.mjs';
import { logout, hash as digest } from './auth.mjs';
import { currentUser, wrongArea } from './sessions.mjs';
import { favorites } from './favorites.mjs';
import { settingsAdmin } from './settings-admin.mjs';
import { manage } from './management.mjs';
import { learning, grade } from '../education/learning.mjs';
import { academicAdmin } from './academic-admin.mjs';
import { readBody } from './json-body.mjs';
import { accounts } from './accounts.mjs';
import { commerceAdmin } from './commerce-admin.mjs';
import { publicCatalog, catalogAdmin } from './catalog.mjs';
import { funnelEvent, funnelAdmin } from './funnel.mjs';
import { publicCombos, combosAdmin, salesAdmin } from './combos-admin.mjs';
import { ordersAdmin } from './orders-admin.mjs';
import { courseMedia, courseImagesAdmin } from './course-images.mjs';
import { publicReviews, studentReviews, reviewsAdmin } from './reviews.mjs';
import { publicPreview, previewAdmin } from './reviews-preview.mjs';
import { profilePhotoRoute, publicReviewPhoto } from './review-photos.mjs';
import { mailAdmin, unsubscribe, dispatch, finishCampaigns } from './mail-center.mjs';
import { scanJourneys } from './mail-journeys.mjs';
import { mailEvents } from './mail-events.mjs';
import { webbookRoute, webbookAdmin } from './webbook-routes.mjs';
import { revokeTrail, reissueTrail } from '../education/trail-certificates.mjs';
import { evolutionRoute, evolutionAdmin } from './evolution-routes.mjs';
import { libraryRoute, libraryAdmin } from './library-routes.mjs';
import { publicCertificate, certificatePdfRoute, studentCertificates, profileRoute, studyRoute, learningAdmin } from './study-routes.mjs';
import { workspace } from './workspace.mjs';
import { guard, auditStaff } from './permissions.mjs';
import { adminRoutes } from './admin.mjs';
import { reportsAdmin } from './reports.mjs';
import { cartRoute, redeem, adminCarts, scanCarts } from '../finance/carts.mjs';
import { commercialAdmin } from './commercial.mjs';
import { tutorRoute, tutorAdmin } from '../education/tutor.mjs';
import { studentAnnouncements, adminAnnouncements } from './announcements.mjs';
export { digest };

const json = (data, status = 200) => Response.json(data, { status, headers: {
  'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'
} });

export default {
  // Rotina agendada: acompanhamentos da central de comunicação e fila de e-mails (pagamento, liberação,
  // certificado e campanhas que ficaram pendentes).
  async scheduled(_event, env) {
    const due = await processDue(env);
    try { await reconcilePending(env, 5); } catch { /* a próxima rodada tenta de novo */ }
    // Carrinhos que passaram do prazo de inatividade: decisão do lembrete (prioridade 09), enviada pela fila abaixo.
    try { await scanCarts(env, { limit: 5 }); } catch { /* a próxima rodada tenta de novo */ }
    // Jornada do aluno por e-mail (automações ligadas na Administração): poucos cursos por rodada, retomando de onde parou.
    try { await scanJourneys(env, { limit: 2 }); } catch { /* a próxima rodada tenta de novo */ }
    try { await dispatch(env, { limit: 20 }); await finishCampaigns(env.DB); } catch { /* a fila continua pendente para a próxima rodada */ }
    return due;
  },
  async fetch(req, env) {
    try {
      const { pathname } = new URL(req.url);
      if (req.method === 'GET' && pathname === '/api/v1/health') {
        await env.DB.prepare('SELECT 1').first();
        return json({ status: 'ok', environment: env.NEXO_ENV === 'production' ? 'production' : 'homologacao',
          ...(/^[a-f0-9]{40}$/.test(env.QA_REVISION ?? '') ? { revision: env.QA_REVISION } : {}) });
      }
      if (req.method === 'GET' && pathname === '/api/v1/courses') {
        const rows = await env.DB.prepare(`SELECT c.id,c.title,v.version FROM courses c
          JOIN course_versions v ON v.course_id=c.id WHERE v.status='published' ORDER BY c.title LIMIT 100`).all();
        return json({ items: rows.results });
      }
      // Verificação pública de certificados: pelo identificador do QR Code ou pelo código impresso.
      if (/^\/api\/v1\/certificates\/(?:[a-f0-9-]{36}\/verify|code\/[^/]+)$/.test(pathname))
        return await publicCertificate(req, env) || await certificateRoute(req, env.DB);
      if (pathname.startsWith('/api/v1/account/')) return await accounts(req, env);
      if (pathname === '/api/v1/offers') return await publicOffers(req, env);
      if (/^\/api\/v1\/catalog(?:\/[a-z0-9-]{3,80})?$/.test(pathname)) return await publicCatalog(req, env);
      if (pathname === '/api/v1/funnel') return await funnelEvent(req, env);
      if (pathname.startsWith('/api/v1/media/')) return await courseMedia(req, env);
      if (pathname === '/api/v1/reviews' && req.method === 'GET') return await publicReviews(req, env);
      if (pathname === '/api/v1/reviews/previa' || pathname.startsWith('/api/v1/reviews/previa/')) return await publicPreview(req, env);
      // Foto aprovada de uma avaliação feita na NeXo (migração 0053).
      if (/^\/api\/v1\/reviews\/[0-9a-f-]{36}\/foto$/.test(pathname)) return await publicReviewPhoto(req, env);
      if (pathname === '/api/v1/combos') return await publicCombos(req, env);
      if (pathname === '/api/v1/pix/webhook/pix') return await pixWebhook(req, env);
      if (pathname === '/api/v1/mail/descadastro') return await unsubscribe(req, env);
      if (pathname === '/api/v1/mail/eventos') return await mailEvents(req, env);
      // Retomada do carrinho pelo link do lembrete: devolve só a seleção conferida; não entra na conta.
      if (pathname === '/api/v1/carrinho/retomar') return await redeem(req, env);
      const token = req.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1] ||
        req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-nexo=([a-f0-9]{64})(?:;|$)/)?.[1];
      if (pathname === '/api/v1/session' && req.method === 'GET' && !token) return json({ role: null });
      if (!token) return json({ error: 'Autenticação necessária' }, 401);
      const user = await currentUser(env.DB, token);
      // Estado da sessão sem erro para visitantes: o carrinho marca cursos já adquiridos ou em Pix pendente.
      if (pathname === '/api/v1/session' && req.method === 'GET') {
        if (!user) return json({ role: null });
        if (user.role !== 'student') return json({ role: user.role, name: user.name });
        const [owned, pending] = await Promise.all([
          env.DB.prepare('SELECT version_id FROM enrollments WHERE user_id=?').bind(user.id).all(),
          env.DB.prepare('SELECT version_id FROM order_item_locks WHERE user_id=?').bind(user.id).all()]);
        return json({ role: 'student', name: user.name ?? null, owned: owned.results.map(r => r.version_id), pending: pending.results.map(r => r.version_id) });
      }
      if (!user) return json({ error: 'Sessão inválida' }, 401);
      // Produção: rotas da equipe só no endereço da Administração; sessão de outro endereço não abre a área.
      if (env.ADMIN_HOST && pathname.startsWith('/api/v1/admin/') && new URL(req.url).hostname !== env.ADMIN_HOST)
        return json({ error: 'Recurso não encontrado' }, 404);
      const area = wrongArea(env, req, user.role);
      if (area) return json({ error: area }, 403);
      // Permissão da equipe conferida no servidor antes de qualquer rota da Administração (inclusive chamadas diretas).
      const denied = await guard(req, env, user);
      if (denied) return denied;
      const response = await route(req, env, user, token, pathname);
      if (user.role === 'admin') await auditStaff(env, user, req, response.status);
      return response;
    } catch (error) {
      // Registro técnico para diagnóstico (sem dados da requisição); a resposta continua genérica.
      console.error('Falha na API:', error?.message || String(error));
      return json({ error: 'Serviço indisponível' }, 503);
    }
  }
};

async function route(req, env, user, token, pathname) {
      if (pathname === '/api/v1/logout' && req.method === 'POST') return await logout(env.DB, token, user);
      if (pathname === '/api/v1/logout/all' && req.method === 'POST') return await logout(env.DB, token, user, true);
      if (pathname === '/api/v1/me' && req.method === 'GET') return json(user);
      if (pathname === '/api/v1/favorites') return await favorites(req, env, user);
      if (pathname === '/api/v1/carrinho') return await cartRoute(req, env, user);
      if (pathname === '/api/v1/tutor' || /^\/api\/v1\/tutor\/[a-z0-9-]{3,80}$/.test(pathname)) return await tutorRoute(req, env, user);
      if (pathname === '/api/v1/admin/tutor' || /^\/api\/v1\/admin\/tutor\/[a-z0-9-]{3,80}$/.test(pathname)) return await tutorAdmin(req, env, user);
      if (pathname === '/api/v1/admin/settings') return await settingsAdmin(req, env, user);
      if (pathname.startsWith('/api/v1/admin/pix/simulated')) return await simulatedApprovals(req, env, user);
      if (pathname === '/api/v1/profile') return await profileRoute(req, env, user);
      // Foto do perfil do aluno, usada também nas avaliações que ele publicar (19/12/2026).
      if (pathname === '/api/v1/perfil/foto' || pathname === '/api/v1/perfil/foto/remover') return await profilePhotoRoute(req, env, user);
      // Avisos e comunicados da equipe na caixa de entrada da Área do Aluno (19/12/2026).
      if (pathname === '/api/v1/avisos' || pathname.startsWith('/api/v1/avisos/')) return await studentAnnouncements(req, env, user);
      if (pathname === '/api/v1/admin/avisos' || pathname.startsWith('/api/v1/admin/avisos/')) return await adminAnnouncements(req, env, user);
      // WebBook (19/12/2026): livros de leitura dos cursos, para o aluno matriculado e para a validação da equipe.
      if (pathname === '/api/v1/webbook' || /^\/api\/v1\/webbook\/[a-z0-9-]{3,80}$/.test(pathname)) return await webbookRoute(req, env, user);
      if (pathname === '/api/v1/admin/webbook' || /^\/api\/v1\/admin\/webbook\/[a-z0-9-]{3,80}$/.test(pathname)) return await webbookAdmin(req, env, user);
      if (pathname === '/api/v1/study' || pathname.startsWith('/api/v1/study/')) return await studyRoute(req, env, user);
      if (pathname === '/api/v1/workspace' || pathname.startsWith('/api/v1/workspace/') || pathname === '/api/v1/paths' ||
        pathname === '/api/v1/notes' || pathname.startsWith('/api/v1/notes/')) return await workspace(req, env, user);
      if (pathname === '/api/v1/admin/reports' || pathname.startsWith('/api/v1/admin/reports/')) return await reportsAdmin(req, env, user);
      if (pathname.startsWith('/api/v1/admin/')) {
        const handled = await adminRoutes(req, env, user);
        if (handled) return handled;
      }
      if (pathname.startsWith('/api/v1/admin/learning/') || pathname.startsWith('/api/v1/admin/certificates')) {
        const academic = await learningAdmin(req, env, user);
        if (academic) return academic;
      }
      if (pathname === '/api/v1/admin/orders' || pathname === '/api/v1/admin/orders.csv' || pathname.startsWith('/api/v1/admin/pix/late'))
        return await ordersAdmin(req, env, user);
      if (pathname === '/api/v1/admin/funnel') return await funnelAdmin(req, env, user);
      if (pathname === '/api/v1/admin/carrinhos' || pathname.startsWith('/api/v1/admin/carrinhos/')) return await adminCarts(req, env, user);
      if (pathname === '/api/v1/admin/comercial' || pathname === '/api/v1/admin/comercial.csv') return await commercialAdmin(req, env);
      if (pathname.startsWith('/api/v1/admin/combos')) return await combosAdmin(req, env, user);
      if (pathname === '/api/v1/admin/sales' || pathname === '/api/v1/admin/sales.csv') return await salesAdmin(req, env, user);
      if (pathname === '/api/v1/admin/reviews/previa' || pathname.startsWith('/api/v1/admin/reviews/previa/')) return await previewAdmin(req, env, user);
      if (pathname === '/api/v1/admin/mail' || pathname.startsWith('/api/v1/admin/mail/')) return await mailAdmin(req, env, user);
      if (pathname === '/api/v1/admin/trail-certificates' || pathname.startsWith('/api/v1/admin/trail-certificates/')) return await trailAdmin(req, env, user);
      if (pathname === '/api/v1/biblioteca' || pathname.startsWith('/api/v1/biblioteca/')) return await libraryRoute(req, env, user);
      if (pathname === '/api/v1/admin/biblioteca' || pathname.startsWith('/api/v1/admin/biblioteca/')) return await libraryAdmin(req, env, user);
      if (pathname === '/api/v1/evolucao') return await evolutionRoute(req, env, user);
      if (pathname === '/api/v1/admin/evolution' || pathname === '/api/v1/admin/evolution/settings') return await evolutionAdmin(req, env, user);
      if (pathname === '/api/v1/admin/reviews' || pathname.startsWith('/api/v1/admin/reviews/')) return await reviewsAdmin(req, env, user);
      if (pathname === '/api/v1/reviews' || /^\/api\/v1\/reviews\/[0-9a-f-]{36}\/denuncia$/.test(pathname)) return await studentReviews(req, env, user);
      if (pathname === '/api/v1/admin/course-images' || pathname === '/api/v1/admin/course-images/activate')
        return await courseImagesAdmin(req, env, user);
      if (pathname.startsWith('/api/v1/admin/catalog')) {
        const catalog = await catalogAdmin(req, env, user);
        if (catalog) return catalog;
      }
      if (/^\/api\/v1\/admin\/(?:offers|coupons)(?:\/|$)/.test(pathname)) {
        const commerce = await commerceAdmin(req, env, user);
        if (commerce) return commerce;
      }
      if (/^\/api\/v1\/(?:admin\/)?communications(?:\/|$)/.test(pathname))
        return await communications(req, env, user);
      if (/^\/api\/v1\/admin\/(?:overview(?:\.csv)?|crm|queue(?:\/[^/]+)?)$/.test(pathname))
        return await operations(req, env, user);
      if (pathname === '/api/v1/admin/contacts' || pathname === '/api/v1/support' || pathname.startsWith('/api/v1/support/'))
        return await support(req, env, user);
      if (pathname === '/api/v1/certificates' && req.method === 'GET' && user.role === 'student') {
        // Certificados de conclusão (modelo atual) e, se houver, os do modelo anterior, no mesmo histórico.
        const legacy = await (await certificateRoute(req, env.DB, user)).json();
        return json({ items: [...(await studentCertificates(env, user, req)).map(c => ({ ...c, kind: c.kind || 'conclusao', revoked_at: c.revokedAt ?? null })),
          ...(legacy.items ?? []).map(c => ({ ...c, kind: 'anterior' }))] });
      }
      if (pathname.startsWith('/api/v1/certificates/')) {
        const own = await certificatePdfRoute(req, env, user);
        if (own) return own;
      }
      if (pathname === '/api/v1/certificates' || pathname.startsWith('/api/v1/certificates/'))
        return await certificateRoute(req, env.DB, user);
      if (pathname.startsWith('/api/v1/admin/learning/')) return await academicAdmin(req, env.DB, user);
      const enrollment = pathname.match(/^\/api\/v1\/learning\/([a-zA-Z0-9_-]{1,100})$/)?.[1];
      if (enrollment) {
        if (user.role !== 'student') return json({ error: 'Acesso negado' }, 403);
        if (req.method === 'GET') {
          const progress = await learning(env.DB, user.id, enrollment);
          return progress ? json(progress) : json({ error: 'Plano indisponível' }, 404);
        }
        if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405);
        if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
          return json({ error: 'Formato inválido' }, 415);
        const raw = await readBody(req, 2048);
        if (!raw) return json({ error: 'Dados inválidos' }, 400);
        let input;
        try { input = JSON.parse(raw); } catch { return json({ error: 'Dados inválidos' }, 400); }
        const result = await grade(env.DB, user.id, enrollment, input);
        return result ? json(result, 201) : json({ error: 'Tentativa indisponível' }, 409);
      }
      if (pathname === '/api/v1/qa/checkout') return await qaCheckout(req, env, user);
      if (pathname === '/api/v1/pix/quote') return await checkoutQuote(req, env, user);
      if (pathname.startsWith('/api/v1/pix/orders')) return await checkoutOrder(req, env, user);
      const managed = await manage(req, env.DB, user);
      return managed || json({ error: 'Não encontrado' }, 404);
}

// Certificados de trilha na Administração (prioridade 17): lista, revogação com motivo e reemissão.
async function trailAdmin(req, env, user) {
  const db = env.DB, path = new URL(req.url).pathname;
  if (req.method === 'GET' && path === '/api/v1/admin/trail-certificates') {
    const { results } = await db.prepare(`SELECT t.id, t.code, t.trail_title AS trail, t.student_name AS name, u.email, t.hours, t.issued_at AS issuedAt,
      t.revoked_at AS revokedAt, t.revoke_reason AS reason, t.replaces FROM trail_certificates t JOIN users u ON u.id=t.user_id ORDER BY t.issued_at DESC LIMIT 200`).all();
    return json({ items: results });
  }
  const m = path.match(/^\/api\/v1\/admin\/trail-certificates\/([0-9a-f-]{36})\/(revogar|reemitir)$/);
  if (req.method === 'POST' && m) {
    let body = null;
    try { body = await req.json(); } catch { body = null; }
    const reason = typeof body?.reason === 'string' ? body.reason : '';
    const r = m[2] === 'revogar' ? await revokeTrail(db, user.id, m[1], reason) : await reissueTrail(db, env, new URL(req.url).origin, user.id, m[1], reason);
    return r.error ? json({ error: r.error }, 409) : json(r);
  }
  return json({ error: 'Não encontrado' }, 404);
}
