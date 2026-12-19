// Permissões da equipe (tela "Equipe e acessos"): cada perfil define, por recurso, as ações permitidas
// (consultar, criar, editar, publicar, excluir). A conferência é feita aqui, no servidor, para TODA rota da
// Administração — inclusive chamadas diretas à API. Rotas da Administração que não estão na tabela ficam
// negadas para perfis restritos (negação por padrão); o perfil Administrador passa para o tratamento da rota.
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

export const ACTIONS = ['consultar', 'criar', 'editar', 'publicar', 'excluir'];
export const RESOURCES = {
  alunos: { label: 'Alunos e matrículas', actions: ['consultar', 'criar', 'editar', 'excluir'] },
  cursos: { label: 'Cursos e trilhas', actions: ['consultar', 'criar', 'editar', 'publicar', 'excluir'] },
  aulas: { label: 'Aulas e materiais', actions: ['consultar', 'criar', 'editar', 'publicar', 'excluir'] },
  avaliacoes: { label: 'Avaliações', actions: ['consultar', 'criar', 'editar', 'publicar', 'excluir'] },
  certificados: { label: 'Certificados', actions: ['consultar', 'criar', 'editar'] },
  vendas: { label: 'Vendas e estornos', actions: ['consultar', 'criar', 'editar'] },
  atendimento: { label: 'Atendimento e comunicação', actions: ['consultar', 'criar', 'editar'] },
  equipe: { label: 'Equipe e acessos', actions: ['consultar', 'criar', 'editar', 'excluir'] }
};

// [método, caminho, recurso, ação]. Recurso null: qualquer pessoa da equipe com perfil.
const A = '\\/api\\/v1\\/admin\\/';
const r = s => new RegExp('^' + A + s + '$');
const RULES = [
  ['GET', r('(?:me|dashboard(?:\\.csv)?|search)'), null, null],
  // Central de Relatórios: a rota é aberta a quem tem perfil; a permissão é conferida por relatório e por campo
  // em services/api/reports.mjs (quem não tem Vendas, como Editor de aulas ou Coordenação, não obtém faturamento nem por chamada direta).
  ['GET', r('reports'), null, null],
  ['POST', r('reports\\/(?:preview|rows|log|models(?:\\/[0-9a-f-]{36}\\/delete)?)'), null, null],
  // Alunos e matrículas
  ['GET', r('(?:students|people(?:\\.csv)?|enrollments|contacts)(?:\\/.*)?'), 'alunos', 'consultar'],
  ['POST', r('students'), 'alunos', 'criar'],
  ['POST', r('students\\/sessions'), 'alunos', 'editar'],
  ['POST', r('people\\/[0-9a-f-]{36}\\/enrollments'), 'alunos', 'criar'],
  ['POST', r('people\\/[0-9a-f-]{36}(?:\\/(?:resend|grant))?'), 'alunos', 'editar'],
  // Gestão completa do aluno (19/12/2026): incluir, bloquear e desbloquear; excluir a conta e remover um curso pedem "excluir".
  ['POST', r('people'), 'alunos', 'criar'],
  ['POST', r('people\\/[0-9a-f-]{36}\\/(?:bloquear|desbloquear)'), 'alunos', 'editar'],
  ['POST', r('people\\/[0-9a-f-]{36}\\/excluir'), 'alunos', 'excluir'],
  ['POST', r('enrollments\\/[0-9a-f-]{36}\\/remove'), 'alunos', 'excluir'],
  ['POST', r('enrollments\\/[0-9a-f-]{36}\\/(?:hold|release)'), 'alunos', 'editar'],
  ['POST', r('learning\\/credits'), 'alunos', 'editar'],
  // Cursos, catálogo, ofertas, imagens, combos, opiniões e trilhas
  ['GET', r('(?:catalog|offers|coupons|combos|course-images|reviews|courses|paths)(?:\\/.*)?'), 'cursos', 'consultar'],
  ['POST', r('catalog\\/[a-z0-9-]{3,80}\\/publish'), 'cursos', 'publicar'],
  ['POST', r('catalog\\/[a-z0-9-]{3,80}(?:\\/(?:discard|preview))?'), 'cursos', 'editar'],
  ['POST', r('courses'), 'cursos', 'criar'],
  ['POST', r('(?:offers|coupons|combos)(?:\\/.*)?'), 'cursos', 'editar'],
  ['POST', r('course-images\\/activate'), 'cursos', 'publicar'],
  ['POST', r('course-images'), 'cursos', 'editar'],
  ['POST', r('reviews\\/amostras'), 'cursos', 'criar'],
  // Prévia de avaliações criadas por IA (só homologação): importar e ligar ou desligar a prévia.
  ['POST', r('reviews\\/previa\\/(?:ativar|importar)'), 'cursos', 'editar'],
  ['POST', r('reviews\\/[0-9a-f-]{36}\\/moderar'), 'cursos', 'editar'],
  ['POST', r('reviews\\/[0-9a-f-]{36}\\/foto'), 'cursos', 'editar'],
  // Avaliações feitas em outra plataforma (19/12/2026): registrar, ocultar e voltar a mostrar.
  ['POST', r('reviews\\/importadas(?:\\/[0-9a-f-]{36}\\/(?:ocultar|mostrar))?'), 'cursos', 'editar'],
  ['POST', r('paths\\/[a-z0-9-]{3,80}\\/publish'), 'cursos', 'publicar'],
  ['POST', r('paths\\/[a-z0-9-]{3,80}\\/discard'), 'cursos', 'editar'],
  ['POST', r('paths\\/[a-z0-9-]{3,80}'), 'cursos', 'editar'],
  ['POST', r('paths'), 'cursos', 'criar'],
  // Aulas e materiais (editor de aula) e plano acadêmico anterior
  // O conteúdo do curso é lido tanto pelo Editor de aula quanto pelas Avaliações.
  ['GET', r('content(?:\\/.*)?'), ['aulas', 'avaliacoes'], 'consultar'],
  ['GET', r('learning\\/content'), 'aulas', 'consultar'],
  ['GET', r('(?:assessments|learning\\/settings)(?:\\/.*)?'), 'avaliacoes', 'consultar'],
  ['GET', r('learning\\/[a-z]+'), 'aulas', 'consultar'],
  ['POST', r('content\\/[a-z0-9-]{3,80}\\/lessons\\/publish'), 'aulas', 'publicar'],
  ['POST', r('content\\/[a-z0-9-]{3,80}\\/lessons(?:\\/discard)?'), 'aulas', 'editar'],
  ['POST', r('learning\\/plans'), 'aulas', 'criar'],
  // Avaliações (exercícios de fixação e avaliação final) e aproveitamento mínimo
  ['POST', r('content\\/[a-z0-9-]{3,80}\\/assessments\\/publish'), 'avaliacoes', 'publicar'],
  ['POST', r('content\\/[a-z0-9-]{3,80}\\/assessments(?:\\/discard)?'), 'avaliacoes', 'editar'],
  ['POST', r('learning\\/settings'), 'avaliacoes', 'editar'],
  // Biblioteca de materiais (prioridade 13): recurso "Aulas e materiais".
  ['GET', r('biblioteca(?:\\/[0-9a-f-]{36}\\/arquivo)?'), 'aulas', 'consultar'],
  ['POST', r('biblioteca'), 'aulas', 'criar'],
  ['POST', r('biblioteca\\/[0-9a-f-]{36}(?:\\/(?:substituir|revisao))?'), 'aulas', 'editar'],
  ['POST', r('biblioteca\\/[0-9a-f-]{36}\\/publicar'), 'aulas', 'publicar'],
  ['POST', r('biblioteca\\/[0-9a-f-]{36}\\/retirar'), 'aulas', 'excluir'],
  // WebBook dos cursos (19/12/2026): prévia com Aulas › consultar; validar ou pedir ajustes com Aulas › publicar.
  ['GET', r('webbook(?:\\/[a-z0-9-]{3,80})?'), 'aulas', 'consultar'],
  ['POST', r('webbook\\/[a-z0-9-]{3,80}'), 'aulas', 'publicar'],
  // NeXo Tutor (prioridade 12): ativação, limites e consumo na tela Aulas.
  ['GET', r('tutor'), 'aulas', 'consultar'],
  ['POST', r('tutor\\/[a-z0-9-]{3,80}'), 'aulas', 'editar'],
  // Pontos, níveis e conquistas (prioridade 14): regras na tela Avaliações.
  ['GET', r('evolution'), 'avaliacoes', 'consultar'],
  ['POST', r('evolution\\/settings'), 'avaliacoes', 'editar'],
  // Certificados
  ['GET', r('certificates(?:\\/.*)?'), 'certificados', 'consultar'],
  ['POST', r('certificates\\/issue'), 'certificados', 'criar'],
  ['POST', r('certificates\\/[0-9a-f-]{36}\\/(?:revoke|reissue)'), 'certificados', 'editar'],
  ['GET', r('trail-certificates'), 'certificados', 'consultar'],
  ['POST', r('trail-certificates\\/[0-9a-f-]{36}\\/(?:revogar|reemitir)'), 'certificados', 'editar'],
  // Vendas, pedidos, Pix e estornos
  ['GET', r('(?:orders(?:\\.csv)?|sales(?:\\.csv)?|funnel|finance(?:\\.csv)?|overview(?:\\.csv)?|pix\\/.*|refunds)(?:\\/.*)?'), 'vendas', 'consultar'],
  ['POST', r('orders\\/[0-9a-f-]{36}\\/refund'), 'vendas', 'criar'],
  // Carrinhos e lembretes (prioridade 09): consulta com Vendas; regras e rodada manual com Vendas › editar.
  ['GET', r('carrinhos'), 'vendas', 'consultar'],
  // Painel comercial (prioridade 20): dez indicadores com faturamento, só com Vendas.
  ['GET', r('comercial(?:\\.csv)?'), 'vendas', 'consultar'],
  ['POST', r('carrinhos\\/(?:configuracao|processar)'), 'vendas', 'editar'],
  ['POST', r('(?:orders\\/[0-9a-f-]{36}\\/receipt|refunds\\/[0-9a-f-]{36}\\/cancel|pix\\/.*)'), 'vendas', 'editar'],
  // Atendimento e comunicação
  ['GET', r('(?:support|crm|queue|communications)(?:\\/.*)?'), 'atendimento', 'consultar'],
  ['POST', r('(?:support|queue|communications)(?:\\/.*)?'), 'atendimento', 'editar'],
  // Assinaturas por setor (19/12/2026): montar a assinatura para a prévia e o Outlook é consulta; alterar ou confirmar
  // o remetente de um setor muda o que todos os e-mails mostram e exige Equipe › editar.
  // Avisos na Área do Aluno: consultar, publicar (criar) e retirar (editar).
  ['GET', r('avisos'), 'atendimento', 'consultar'],
  ['POST', r('avisos'), 'atendimento', 'criar'],
  ['POST', r('avisos\\/[0-9a-f-]{36}\\/retirar'), 'atendimento', 'editar'],
  ['POST', r('mail\\/assinatura'), 'atendimento', 'consultar'],
  ['POST', r('mail\\/remetentes\\/[a-z]{5,12}'), 'equipe', 'editar'],
  ['GET', r('mail(?:\\/.*)?'), 'atendimento', 'consultar'],
  ['POST', r('mail(?:\\/.*)?'), 'atendimento', 'editar'],
  // Equipe e acessos
  ['GET', r('(?:team|audit|settings)(?:\\/.*)?'), 'equipe', 'consultar'],
  ['POST', r('team\\/invites(?:\\/[0-9a-f-]{36}\\/cancel)?'), 'equipe', 'criar'],
  ['POST', r('team\\/members\\/[0-9a-f-]{36}\\/remove'), 'equipe', 'excluir'],
  ['POST', r('team\\/roles\\/[a-z0-9-]{3,40}\\/delete'), 'equipe', 'excluir'],
  ['POST', r('team\\/(?:roles|members)(?:\\/.*)?'), 'equipe', 'editar'],
  ['POST', r('settings'), 'equipe', 'editar']
];
// Rotas fora de /admin usadas pela equipe: chamados (resposta e encerramento) e certificados do modelo anterior.
const STAFF_SHARED = [
  ['GET', /^\/api\/v1\/support(?:\/.*)?$/, 'atendimento', 'consultar'],
  ['POST', /^\/api\/v1\/support(?:\/.*)?$/, 'atendimento', 'editar'],
  ['GET', /^\/api\/v1\/certificates(?:\/.*)?$/, 'certificados', 'consultar'],
  ['POST', /^\/api\/v1\/certificates(?:\/.*)?$/, 'certificados', 'criar']
];

export function parsePermissions(text) {
  let data;
  try { data = JSON.parse(text); } catch { return { full: false, map: {} }; }
  if (data?.['*'] === true) return { full: true, map: Object.fromEntries(Object.entries(RESOURCES).map(([k, v]) => [k, [...v.actions]])) };
  const map = {};
  for (const [key, def] of Object.entries(RESOURCES)) {
    const list = Array.isArray(data?.[key]) ? data[key].filter(a => def.actions.includes(a)) : [];
    if (list.length) map[key] = [...new Set(list)];
  }
  return { full: false, map };
}

export async function staffProfile(db, userId) {
  let row = null;
  try { row = await db.prepare(`SELECT r.id, r.name, r.permissions FROM team_members m JOIN team_roles r ON r.id=m.role_id WHERE m.user_id=?`).bind(userId).first(); }
  catch { row = null; }
  if (!row) return null;
  const { full, map } = parsePermissions(row.permissions);
  return { roleId: row.id, roleName: row.name, full, permissions: map };
}
export const can = (profile, resource, action) => !!profile && (profile.full || !!profile.permissions[resource]?.includes(action));

function rule(method, pathname, table) {
  const m = method === 'HEAD' ? 'GET' : method;
  return table.find(([verb, re]) => verb === m && re.test(pathname));
}

// Retorna uma resposta 403 quando a pessoa não pode usar a rota; null quando pode seguir.
export async function guard(req, env, user) {
  const { pathname } = new URL(req.url);
  const admin = pathname.startsWith('/api/v1/admin/');
  const shared = !admin && user?.role === 'admin' && STAFF_SHARED.some(([, re]) => re.test(pathname));
  if (!admin && !shared) return null;
  if (user?.role !== 'admin') return admin ? json({ error: 'Acesso negado' }, 403) : null;
  const profile = await staffProfile(env.DB, user.id);
  user.profile = profile;
  if (!profile) return json({ error: 'Sua conta da equipe ainda não tem um perfil de acesso. Peça a um administrador.' }, 403);
  const found = rule(req.method, pathname, admin ? RULES : STAFF_SHARED);
  if (!found) return profile.full ? null : json({ error: 'Acesso negado para o seu perfil' }, 403);
  const [, , resource, action] = found;
  if (!resource) { user.permission = null; return null; }
  const allowed = (Array.isArray(resource) ? resource : [resource]).find(x => can(profile, x, action));
  if (allowed) { user.permission = [allowed, action]; return null; }
  return json({ error: 'Acesso negado para o seu perfil' }, 403);
}

// Registro de toda alteração feita pela equipe (autor, data, ação e recurso), além dos registros próprios de cada rota.
export async function auditStaff(env, user, req, status) {
  if (user?.role !== 'admin' || req.method !== 'POST' || status >= 400 || !user.permission) return;
  const { pathname } = new URL(req.url);
  const [resource, action] = user.permission;
  try {
    await env.DB.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id,detail) VALUES (?,?,?,?,?)')
      .bind(crypto.randomUUID(), user.id, 'admin.' + resource + '.' + action, pathname.slice(0, 200), JSON.stringify({ status })).run();
  } catch { /* a operação já foi concluída; a falha do registro técnico não desfaz nada */ }
}
