// Central de Relatórios e Exportações (gestão). Somente consulta: nada aqui paga, estorna, envia mensagem ou
// altera matrícula. O servidor confere a permissão da pessoa para o relatório, os registros e cada campo em TODA
// chamada (catálogo, prévia, linhas e registro da exportação), aplica os filtros e a ordenação antes de limitar
// e entrega as linhas em lotes com chave de desempate única. A planilha é montada no navegador a partir dessas
// respostas, então um download nunca traz mais do que a pessoa pode consultar.
import { TABLES, REPORTS, TEMPLATES, TZ_SECONDS } from './report-tables.mjs';
import { can } from './permissions.mjs';
import { readBody } from './json-body.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const fail = (error, status = 400, extra = {}) => json({ error, ...extra }, status);
const DAY = 86400;
const PAGE = 500;             // linhas por lote de exportação (cabe no processamento do plano gratuito)
const PREVIEW = 10;           // linhas da prévia
const MAX_IDS = 500;
const STALE = 2 * 3600;       // uma prévia vale por duas horas; depois, é preciso conferir de novo
const PRESETS = ['hoje', 'ontem', '7d', '30d', '90d', '365d', 'mes', 'mes_anterior', 'ano', 'tudo', 'intervalo'];
const PRESET_LABEL = { hoje: 'Hoje', ontem: 'Ontem', '7d': 'Últimos 7 dias', '30d': 'Últimos 30 dias', '90d': 'Últimos 90 dias', '365d': 'Últimos 365 dias',
  mes: 'Este mês', mes_anterior: 'Mês anterior', ano: 'Este ano', tudo: 'Todo o histórico disponível', intervalo: 'Intervalo personalizado' };
const SOURCE_RULE = { cursos: /^[a-z0-9-]{3,80}$/, cupons: /^[A-Za-z0-9_-]{2,40}$/, provedores: /^[A-Za-z0-9_.:-]{2,60}$/, ambientes: /^[a-z0-9_-]{2,30}$/ };

// ---------- Datas: America/Sao_Paulo, dias de calendário, fim exclusivo no início do dia seguinte ----------
const localDay = ts => new Date((ts - TZ_SECONDS) * 1000).toISOString().slice(0, 10);
const dayStart = day => Date.parse(day + 'T00:00:00Z') / 1000 + TZ_SECONDS;
const shift = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * DAY * 1000).toISOString().slice(0, 10);
const validDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
export function resolvePeriod(date, now) {
  const preset = date?.preset ?? 'tudo';
  if (!PRESETS.includes(preset)) return null;
  const today = localDay(now);
  let from = null, to = null;
  if (preset === 'hoje') from = to = today;
  else if (preset === 'ontem') from = to = shift(today, -1);
  else if (/^\d+d$/.test(preset)) { to = today; from = shift(today, 1 - Number(preset.slice(0, -1))); }
  else if (preset === 'mes') { from = today.slice(0, 8) + '01'; to = today; }
  else if (preset === 'mes_anterior') { to = shift(today.slice(0, 8) + '01', -1); from = to.slice(0, 8) + '01'; }
  else if (preset === 'ano') { from = today.slice(0, 4) + '-01-01'; to = today; }
  else if (preset === 'intervalo') {
    if (!validDay(date.from) || !validDay(date.to) || date.from > date.to) return null;
    from = date.from; to = date.to;
  }
  return { preset, label: PRESET_LABEL[preset], from, to, fromTs: from ? dayStart(from) : null, toTs: to ? dayStart(shift(to, 1)) : null };
}

// ---------- Permissões por relatório e por campo ----------
function access(user, def) {
  const p = user.profile;
  const finance = can(p, 'vendas', 'consultar');
  return { ok: def.resource ? can(p, def.resource, 'consultar') : !!p, finance, pii: can(p, 'alunos', 'consultar') };
}
const flags = col => col[4] || '';
function allowedColumns(def, acc) {
  return def.cols.filter(c => !(flags(c).includes('f') && !acc.finance) && !(flags(c).includes('x') && !acc.pii));
}
const describe = (def, acc) => ({
  title: def.title, sheet: def.sheet, report: def.report, purpose: def.purpose, unit: def.unit, noun: def.noun || ['linha', 'linhas'], reading: def.reading || null,
  columns: allowedColumns(def, acc).map(([key, label, type, group, f = '']) => ({ key, label, type, group, id: f.includes('k'), standard: (f.includes('d') || f.includes('k')) && !f.includes('x'), personal: f.includes('x'), action: f.includes('a') })),
  dates: Object.entries(def.dates).map(([key, [label]]) => ({ key, label })), dateDefault: def.dateDefault, nullDate: def.nullDate === true,
  filters: Object.entries(def.filters).filter(([, f]) => !(f.finance && !acc.finance)).map(([key, f]) => ({ key, label: f.label, help: f.help || null, common: !!f.common,
    kind: f.bool ? 'bool' : f.range ? 'range' : f.min ? 'min' : 'multi', unit: f.range === 'm' ? 'R$' : null, options: f.options || null, source: f.source || null })),
  grain: def.grain || null, search: def.search ? { codes: true, personal: acc.pii && def.search.pii.length > 0 } : null, grouped: !!def.group,
  criteria: def.criteria || [], missing: def.missing || []
});

// ---------- Montagem da consulta ----------
const BYTES = new TextEncoder();
function likeOf(term) {
  let t = term.replace(/[\\%_]/g, m => '\\' + m);
  while (BYTES.encode('%' + t + '%').length > 50 && t.length) t = t.slice(0, -1);
  return '%' + t + '%';
}
class Invalid extends Error {}
const bad = message => { throw new Invalid(message); };

function conditions(def, input, ctx, acc) {
  const where = [], args = [], applied = [];
  // Período
  const ref = input.date?.ref ?? def.dateDefault;
  if (!def.dates[ref]) bad('Data de referência incompatível com este relatório.');
  const period = resolvePeriod(input.date, ctx.now);
  if (!period) bad('Período inválido. Confira as datas de início e de fim.');
  const col = def.dates[ref][1];
  const nulls = input.date?.nulls ?? 'excluir';
  if (!['excluir', 'incluir', 'somente'].includes(nulls)) bad('Opção de registros sem data inválida.');
  if (nulls !== 'excluir' && def.nullDate !== true) bad('Este relatório não tem registros sem data para a referência escolhida.');
  if (nulls === 'somente') where.push(`${col} IS NULL`);
  else if (period.fromTs !== null) {
    where.push(`((${col} >= ? AND ${col} < ?)${nulls === 'incluir' || def.nullDate === 'sempre' ? ` OR ${col} IS NULL` : ''})`);
    args.push(period.fromTs, period.toTs);
  } else if (nulls === 'excluir' && def.nullDate === true && period.preset !== 'tudo') where.push(`${col} IS NOT NULL`);
  // Corte: registros criados depois da prévia não entram no arquivo.
  if (def.born && !def.group) { where.push(`(${def.born} IS NULL OR ${def.born} <= ?)`); args.push(ctx.asOf); }
  // Filtros: valores no mesmo filtro usam OU; filtros diferentes usam E. Filtro desconhecido ou inválido é erro.
  const filters = input.filters ?? {};
  if (typeof filters !== 'object' || Array.isArray(filters)) bad('Filtros inválidos.');
  for (const [key, value] of Object.entries(filters)) {
    const f = def.filters[key];
    if (!f || (f.finance && !acc.finance)) bad('Filtro incompatível com este relatório: ' + String(key).slice(0, 40) + '.');
    if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) continue;
    if (f.bool) {
      if (typeof value !== 'boolean') bad('Filtro "' + f.label + '" aceita apenas sim ou não.');
      where.push(value ? `(${f.col})` : `NOT COALESCE((${f.col}), 0)`);
      applied.push({ key, label: f.label, text: value ? 'Sim' : 'Não' });
    } else if (f.range) {
      const scale = f.range === 'm' ? 100 : 1;
      const min = value.min ?? null, max = value.max ?? null;
      if (typeof value !== 'object' || [min, max].some(n => n !== null && (typeof n !== 'number' || !Number.isFinite(n))) || (min !== null && max !== null && min > max) || (min === null && max === null))
        bad('Faixa inválida em "' + f.label + '".');
      if (min !== null) { where.push(`(${f.col}) >= ?`); args.push(Math.round(min * scale)); }
      if (max !== null) { where.push(`(${f.col}) <= ?`); args.push(Math.round(max * scale)); }
      applied.push({ key, label: f.label, text: (min !== null ? 'de ' + min : '') + (max !== null ? ' até ' + max : '') });
    } else if (f.min) {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 100000) bad('Número inválido em "' + f.label + '".');
      where.push(`(${f.col}) >= ?`); args.push(value);
      applied.push({ key, label: f.label, text: String(value) });
    } else {
      const list = Array.isArray(value) ? value : [value];
      if (list.length > 60 || list.some(v => typeof v !== 'string' || !v || v.length > 120)) bad('Seleção inválida em "' + f.label + '".');
      if (f.options && list.some(v => !f.options.includes(v))) bad('Opção inexistente em "' + f.label + '".');
      if (f.source && SOURCE_RULE[f.source] && list.some(v => !SOURCE_RULE[f.source].test(v))) bad('Opção inválida em "' + f.label + '".');
      // A lista vai em um único valor (JSON): o banco publicado aceita até 100 valores por consulta.
      const marks = 'SELECT value FROM json_each(?)', packed = JSON.stringify(list);
      if (f.exists) { const parts = f.exists.split('@'); where.push(parts.join(marks)); for (let i = 1; i < parts.length; i++) args.push(packed); }
      else { where.push(`(${f.col}) IN (${marks})`); args.push(packed); }
      applied.push({ key, label: f.label, text: list.join(', '), values: list });
    }
  }
  // Busca por código (e por nome ou e-mail, quando a pessoa pode ver dados pessoais): ignora maiúsculas e espaços a mais.
  const search = typeof input.search === 'string' ? input.search.replace(/\s+/g, ' ').trim() : '';
  if (input.search !== undefined && input.search !== null && typeof input.search !== 'string') bad('Busca inválida.');
  if (search) {
    if (!def.search || search.length > 80) bad('Este relatório não aceita busca por texto.');
    const columns = [...def.search.codes, ...(acc.pii ? def.search.pii : [])];
    const variants = [...new Set([search, search.toLowerCase(), search.toUpperCase(), search.toLowerCase().replace(/(^|\s)\p{L}/gu, m => m.toUpperCase())])];
    where.push('(' + columns.flatMap(c => variants.map(() => `${c} LIKE ? ESCAPE '\\'`)).join(' OR ') + ')');
    for (const _ of columns) args.push(...variants.map(likeOf));
    applied.push({ key: 'busca', label: 'Busca', text: 'termo informado', personal: true });
  }
  // Somente registros selecionados ou somente a página da prévia.
  if (input.ids !== undefined && input.ids !== null) {
    if (!Array.isArray(input.ids) || !input.ids.length || input.ids.length > MAX_IDS || input.ids.some(v => typeof v !== 'string' || !v || v.length > 200))
      bad('Seleção de registros inválida ou vazia.');
    if (def.group) bad('Este relatório é agrupado e não aceita seleção de registros.');
    where.push(`CAST(${def.id} AS TEXT) IN (SELECT value FROM json_each(?))`); args.push(JSON.stringify(input.ids));
  }
  return { where: where.length ? where.join(' AND ') : '1', args, period, ref, refLabel: def.dates[ref][0], nulls, applied };
}

// Total de aulas de cada curso (base do percentual de progresso), com a mesma regra do conteúdo vigente: a revisão
// publicada pela Administração ou, sem ela, o conteúdo do código. A contagem das revisões publicadas é feita pelo
// banco em uma única consulta, sem ler o texto dos cursos (o plano gratuito limita consultas e processamento).
async function lessonTotals(env) {
  const { contentFor, COURSES } = await import('../education/content/index.mjs');
  const count = course => course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const slugs = (await env.DB.prepare('SELECT slug FROM catalog_courses ORDER BY slug').all()).results.map(r => r.slug);
  let stored = [];
  try {
    stored = (await env.DB.prepare(`SELECT c.slug, COALESCE((SELECT SUM(json_array_length(m.value, '$.lessons')) FROM json_each(c.json, '$.modules') m), 0) AS total
      FROM course_content c WHERE c.status='published'`).all()).results;
  } catch { stored = []; }
  const published = new Map(stored.map(r => [r.slug, r.total]));
  return slugs.map(slug => {
    const code = contentFor(slug, env);
    if (code?.testOnly) return [slug, count(code)];
    if (!code && Object.hasOwn(COURSES, slug)) return [slug, 0];
    return [slug, published.has(slug) ? published.get(slug) : code ? count(code) : 0];
  });
}

async function prepare(env, def, input, ctx, acc) {
  const grain = def.grain ? (input.grain ?? def.grain.default) : null;
  if (def.grain && !def.grain.options.some(([k]) => k === grain)) bad('Agrupamento inválido.');
  const c = conditions(def, input, ctx, acc);
  const withs = [], withArgs = [];
  if (def.needsLessons) {
    const totals = await lessonTotals(env);
    // Um único valor (JSON) com os pares curso e total de aulas: sem lista de VALUES nem um valor por curso.
    withs.push(`lesson_totals(slug, total) AS (SELECT json_extract(j.value, '$[0]'), json_extract(j.value, '$[1]') FROM json_each(?) j)`);
    withArgs.push(JSON.stringify(totals));
  }
  // Relatórios com o código do aluno (aluno_uid): nome e e-mail da conta entram pela identidade, sem repetir a junção em cada consulta.
  const sql = def.sql({ ...ctx, grain });
  withs.push(def.identity
    ? `base AS (SELECT b0.*, idn.display_name AS nome, idn.email AS email FROM (${sql}) b0
        LEFT JOIN (SELECT u.id AS uid, u.email AS email, c.display_name AS display_name FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id) idn ON idn.uid=b0.aluno_uid)`
    : `base AS (${sql})`);
  const rows = def.group
    ? `SELECT ${def.group.outer || 'g.*'} FROM (SELECT ${def.group.select} FROM base WHERE ${c.where} GROUP BY ${def.group.by}) g`
    : `SELECT * FROM base WHERE ${c.where}`;
  return { ...c, grain, head: 'WITH ' + withs.join(', ') + ' ', rows, bind: [...withArgs, ...c.args] };
}

// Colunas pedidas: só as que a pessoa pode ver; dados pessoais exigem seleção explícita ("identify").
function pickColumns(def, input, acc) {
  const allowed = allowedColumns(def, acc);
  let cols;
  if (Array.isArray(input.columns) && input.columns.length) {
    if (input.columns.length > 80 || input.columns.some(k => typeof k !== 'string')) bad('Colunas inválidas.');
    cols = input.columns.map(k => allowed.find(c => c[0] === k) || bad('Coluna indisponível para o seu perfil ou inexistente: ' + String(k).slice(0, 40) + '.'));
    if (new Set(input.columns).size !== input.columns.length) bad('Coluna repetida na seleção.');
  // Padrão: as colunas de rotina; nome e e-mail entram no padrão só com "Incluir nome e e-mail dos alunos" marcada.
  } else cols = allowed.filter(c => /[dk]/.test(flags(c)) && (input.identify === true || !flags(c).includes('x')));
  if (cols.some(c => flags(c).includes('x')) && input.identify !== true) bad('Nome e e-mail só entram com a opção "Incluir nome e e-mail dos alunos" marcada.');
  return cols;
}
const maskEmail = v => typeof v === 'string' && v.includes('@') ? v[0] + '***' + v.slice(v.indexOf('@')) : v;
const maskName = v => { if (typeof v !== 'string' || !v.trim()) return v; const p = v.trim().split(/\s+/); return p[0] + (p.length > 1 ? ' ' + p.at(-1)[0] + '.' : ''); };
function shape(cols, row, mask) {
  return cols.map(([key, , , , f = '']) => {
    const v = row[key] ?? null;
    return mask && f.includes('x') ? (key === 'email' ? maskEmail(v) : maskName(v)) : v;
  });
}

async function indicators(db, def, q, acc) {
  const list = (def.group ? def.groupIndicators : def.indicators) || [];
  const visible = list.filter(i => acc.finance || !(def.financeIndicators || []).includes(i.key) || def.resource === 'vendas');
  if (!visible.length) return [];
  const parts = visible.flatMap(i => i.den ? [`${i.num} AS n_${i.key}`, `${i.den} AS d_${i.key}`] : [`${i.sql} AS v_${i.key}`]);
  const row = await db.prepare(`${q.head}SELECT ${parts.join(', ')} FROM (${q.rows})`).bind(...q.bind).first() || {};
  return visible.map(i => {
    if (!i.den) return { key: i.key, label: i.label, type: i.type, value: row['v_' + i.key] ?? 0, note: i.note || null };
    const n = row['n_' + i.key] ?? 0, d = row['d_' + i.key] ?? 0;
    // Sem denominador não há taxa: o valor fica "n.d.", com o motivo.
    // Valores em dinheiro ficam em centavos inteiros (meio centavo arredonda para cima).
    return { key: i.key, label: i.label, type: i.type, value: d ? (i.type === 'm' ? Math.round(n / d + 1e-9) : n / d) : null, numerator: n, denominator: d,
      note: (i.note || '') + (d ? '' : ' Sem base para o cálculo nesta seleção (denominador zero).') };
  });
}
async function breakdowns(db, def, q) {
  const out = [];
  for (const b of def.breakdowns || []) {
    const { results } = await db.prepare(`${q.head}SELECT ${b.by} AS grupo, ${b.measures.map(m => `${m[3]} AS ${m[0]}`).join(', ')} FROM (${q.rows}) GROUP BY 1 ORDER BY ${b.order || '1'} LIMIT 400`).bind(...q.bind).all();
    out.push({ key: b.key, title: b.title, label: b.label, share: b.share || null, measures: b.measures.map(([key, label, type]) => ({ key, label, type })),
      rows: results.map(r => [r.grupo, ...b.measures.map(m => r[m[0]] ?? 0)]) });
  }
  return out;
}
function sortOf(def, input, cols) {
  if (input.order && typeof input.order === 'object') {
    const c = def.cols.find(x => x[0] === input.order.by);
    if (!c || !['asc', 'desc'].includes(input.order.dir) || !cols.some(x => x[0] === c[0])) bad('Ordenação inválida.');
    return [c[0], input.order.dir.toUpperCase(), c[2] === 't' || c[2] === 'D' ? "''" : 0];
  }
  return def.sort;
}

// Leitura do pedido: tabela existente, permitida para a pessoa, e corte dentro da validade.
async function parse(req, env, user) {
  let body;
  try { body = JSON.parse(await readBody(req, 16384) ?? ''); } catch { return { error: fail('Dados inválidos.') }; }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: fail('Dados inválidos.') };
  const def = Object.hasOwn(TABLES, body.table) ? TABLES[body.table] : null;
  if (!def) return { error: fail('Relatório inexistente.', 404) };
  const acc = access(user, def);
  if (!acc.ok) return { error: fail('O seu perfil não tem acesso a este relatório.', 403) };
  const now = Math.floor(Date.now() / 1000);
  let asOf = now;
  if (body.asOf !== undefined && body.asOf !== null) {
    if (!Number.isInteger(body.asOf) || body.asOf > now + 5) return { error: fail('Horário de corte inválido.') };
    if (now - body.asOf > STALE) return { error: fail('A prévia perdeu a validade. Confira de novo antes de baixar.', 409, { expired: true }) };
    asOf = body.asOf;
  }
  return { body, def, acc, ctx: { now, asOf } };
}

async function preview(req, env, user) {
  const p = await parse(req, env, user);
  if (p.error) return p.error;
  const { body, def, acc, ctx } = p;
  try {
    const cols = pickColumns(def, body, acc);
    const q = await prepare(env, def, body, ctx, acc);
    const total = (await env.DB.prepare(`${q.head}SELECT COUNT(*) AS n FROM (${q.rows})`).bind(...q.bind).first()).n;
    const sort = sortOf(def, body, cols);
    const page = Number.isInteger(body.page) && body.page >= 0 && body.page < 100000 ? body.page : 0;
    const { results } = await env.DB.prepare(`${q.head}SELECT * FROM (${q.rows}) ORDER BY COALESCE(${sort[0]}, ${sort[2]}) ${sort[1]}, ${def.id} LIMIT ? OFFSET ?`)
      .bind(...q.bind, PREVIEW, page * PREVIEW).all();
    const result = { table: body.table, title: def.title, sheet: def.sheet, unit: def.unit, reading: def.reading || null, total, page, pageSize: PREVIEW,
      columns: cols.map(([key, label, type, , f = '']) => ({ key, label, type, id: f.includes('k'), action: f.includes('a') })),
      rows: results.map(r => shape(cols, r, body.mask === true)), ids: def.group ? null : results.map(r => String(r[def.id])),
      indicators: await indicators(env.DB, def, q, acc), breakdowns: await breakdowns(env.DB, def, q),
      period: { ref: q.ref, refLabel: q.refLabel, preset: q.period.preset, label: q.period.label, from: q.period.from, to: q.period.to, nulls: q.nulls },
      grain: q.grain, asOf: ctx.asOf, applied: q.applied, current: !def.born, criteria: def.criteria || [], missing: def.missing || [],
      limits: { batch: PAGE, ids: MAX_IDS } };
    // Comparação com o período anterior de mesma duração (Visão geral).
    if (def.compare && q.period.fromTs !== null) {
      const days = Math.round((q.period.toTs - q.period.fromTs) / DAY);
      const before = { ...body, date: { ...body.date, preset: 'intervalo', from: shift(q.period.from, -days), to: shift(q.period.from, -1) } };
      const prev = await indicators(env.DB, def, await prepare(env, def, before, ctx, acc), acc);
      result.comparison = { from: before.date.from, to: before.date.to, indicators: result.indicators.map((now, i) => {
        const was = prev[i]?.value ?? null, cur = now.value;
        const both = was !== null && cur !== null;
        return { key: now.key, label: now.label, type: now.type, current: cur, previous: was, difference: both ? cur - was : null,
          change: both && was !== 0 ? (cur - was) / Math.abs(was) : null, points: now.type === 'p' && both ? (cur - was) * 100 : null };
      }) };
    }
    return json(result);
  } catch (error) {
    if (error instanceof Invalid) return fail(error.message, 400);
    throw error;
  }
}

// Linhas em lotes, com filtros e ordenação aplicados antes do limite e chave de desempate única.
async function rows(req, env, user) {
  const p = await parse(req, env, user);
  if (p.error) return p.error;
  const { body, def, acc, ctx } = p;
  if (body.asOf === undefined || body.asOf === null) return fail('Informe o horário de corte da prévia.');
  try {
    const cols = pickColumns(def, body, acc);
    const q = await prepare(env, def, body, ctx, acc);
    const sort = sortOf(def, body, cols);
    const key = `COALESCE(${sort[0]}, ${sort[2]})`;
    let after = '', cursorArgs = [];
    if (body.cursor !== undefined && body.cursor !== null) {
      if (!Array.isArray(body.cursor) || body.cursor.length !== 2 || !['string', 'number'].includes(typeof body.cursor[0]) || typeof body.cursor[1] !== 'string') return fail('Posição de leitura inválida.');
      after = ` WHERE (${key} ${sort[1] === 'DESC' ? '<' : '>'} ? OR (${key} = ? AND CAST(${def.id} AS TEXT) > ?))`;
      cursorArgs = [body.cursor[0], body.cursor[0], body.cursor[1]];
    }
    const size = Number.isInteger(body.limit) && body.limit >= 1 && body.limit <= PAGE ? body.limit : PAGE;
    const { results } = await env.DB.prepare(`${q.head}SELECT *, ${key} AS sort__ FROM (${q.rows})${after} ORDER BY ${key} ${sort[1]}, CAST(${def.id} AS TEXT) LIMIT ?`)
      .bind(...q.bind, ...cursorArgs, size + 1).all();
    const more = results.length > size, list = more ? results.slice(0, size) : results, last = list.at(-1);
    return json({ table: body.table, rows: list.map(r => shape(cols, r, body.mask === true)), next: more ? [last.sort__, String(last[def.id])] : null, asOf: ctx.asOf });
  } catch (error) {
    if (error instanceof Invalid) return fail(error.message, 400);
    throw error;
  }
}

// ---------- Catálogo: o que a pessoa pode exportar, opções dos filtros, modelos salvos e usos recentes ----------
async function sources(db) {
  const [courses, coupons, providers, envs, categories, assignees] = await Promise.all([
    db.prepare('SELECT slug, title FROM catalog_courses ORDER BY sort_order, title').all(),
    db.prepare('SELECT DISTINCT code FROM coupon_redemptions ORDER BY code LIMIT 200').all(),
    db.prepare('SELECT DISTINCT provider FROM financial_orders ORDER BY provider LIMIT 50').all(),
    db.prepare('SELECT DISTINCT env FROM funnel_daily ORDER BY env LIMIT 20').all(),
    db.prepare("SELECT DISTINCT COALESCE(category, 'Sem categoria') AS c FROM service_cases ORDER BY 1 LIMIT 100").all(),
    db.prepare(`SELECT DISTINCT COALESCE((SELECT c.display_name FROM account_credentials c WHERE c.user_id=m.assignee_id), 'Sem responsável') AS n FROM support_meta m ORDER BY 1 LIMIT 100`).all()]);
  return { cursos: courses.results.map(r => [r.slug, r.title]), cupons: coupons.results.map(r => [r.code, r.code]), provedores: providers.results.map(r => [r.provider, r.provider]),
    ambientes: envs.results.map(r => [r.env, r.env]), categorias: categories.results.map(r => [r.c, r.c]), responsaveis: [...new Set(['Sem responsável', ...assignees.results.map(r => r.n)])].map(n => [n, n]) };
}
// Modelo salvo: só a configuração permitida, sem termos de busca, seleção de registros nem dados pessoais.
function cleanConfig(config, user) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return null;
  const tables = Array.isArray(config.tables) ? config.tables.filter(t => Object.hasOwn(TABLES, t)) : [];
  if (!tables.length || tables.length > 8) return null;
  const out = { tables, mode: ['resumo', 'detalhado', 'personalizado'].includes(config.mode) ? config.mode : 'detalhado', format: config.format === 'csv' ? 'csv' : 'xlsx',
    dataOnly: config.dataOnly === true, date: {}, filters: {}, columns: {} };
  if (config.date && typeof config.date === 'object') {
    if (PRESETS.includes(config.date.preset)) out.date.preset = config.date.preset;
    if (typeof config.date.ref === 'string' && config.date.ref.length <= 30) out.date.ref = config.date.ref;
    if (config.date.preset === 'intervalo' && validDay(config.date.from) && validDay(config.date.to)) { out.date.from = config.date.from; out.date.to = config.date.to; }
    if (['excluir', 'incluir', 'somente'].includes(config.date.nulls)) out.date.nulls = config.date.nulls;
  }
  if (config.filters && typeof config.filters === 'object') {
    for (const [k, v] of Object.entries(config.filters).slice(0, 30)) {
      if (!tables.some(t => TABLES[t].filters[k])) continue;
      if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out.filters[k] = v;
      else if (Array.isArray(v) && v.length <= 60 && v.every(x => typeof x === 'string' && x.length <= 120)) out.filters[k] = v;
      else if (v && typeof v === 'object' && !Array.isArray(v)) out.filters[k] = { min: typeof v.min === 'number' ? v.min : null, max: typeof v.max === 'number' ? v.max : null };
    }
  }
  if (config.columns && typeof config.columns === 'object') {
    for (const t of tables) {
      const list = config.columns[t];
      // Nome e e-mail não ficam gravados no modelo: a inclusão de dados pessoais é escolhida a cada exportação.
      if (Array.isArray(list)) out.columns[t] = list.filter(k => TABLES[t].cols.some(c => c[0] === k && !flags(c).includes('x'))).slice(0, 80);
    }
  }
  if (typeof config.grain === 'string' && ['dia', 'semana', 'mes'].includes(config.grain)) out.grain = config.grain;
  return out;
}
async function catalog(env, user) {
  const db = env.DB;
  const tables = {};
  for (const [key, def] of Object.entries(TABLES)) { const acc = access(user, def); if (acc.ok) tables[key] = describe(def, acc); }
  const [models, recent] = await Promise.all([
    db.prepare('SELECT id, name, config, updated_at AS updatedAt FROM report_models WHERE user_id=? ORDER BY lower(name) LIMIT 50').bind(user.id).all(),
    db.prepare("SELECT entity_id AS tables, detail, unixepoch(created_at) AS at FROM audit_events WHERE actor_id=? AND action='report.export.ok' ORDER BY rowid DESC LIMIT 6").bind(user.id).all()]);
  return json({
    reports: REPORTS.map(r => ({ ...r, tables: r.tables.filter(t => tables[t]) })).filter(r => r.tables.length),
    tables, sources: await sources(db),
    // O Relatório geral leva as abas que o perfil pode ver; os demais modelos aparecem só com todas as abas liberadas.
    templates: TEMPLATES.map(t => t.partial ? { ...t, tables: t.tables.filter(x => tables[x]) } : t).filter(t => t.tables.length && t.tables.every(x => tables[x])),
    // Modelos salvos: os acessos são conferidos de novo ao carregar; tabelas sem permissão saem do modelo.
    models: models.results.map(m => { let config = null; try { config = cleanConfig(JSON.parse(m.config), user); } catch { config = null; }
      if (config) config.tables = config.tables.filter(t => tables[t]);
      return { id: m.id, name: m.name, updatedAt: m.updatedAt, config, available: !!config && config.tables.length > 0 }; }),
    recent: recent.results.map(r => { let d = {}; try { d = JSON.parse(r.detail) || {}; } catch { d = {}; }
      return { at: r.at, tables: String(r.tables).split(',').filter(t => tables[t]), format: d.format || 'xlsx', rows: d.rows ?? null }; }).filter(r => r.tables.length),
    presets: PRESETS.map(k => [k, PRESET_LABEL[k]]), timezone: 'America/Sao_Paulo', now: Math.floor(Date.now() / 1000),
    limits: { batch: PAGE, preview: PREVIEW, ids: MAX_IDS, part: 50000 }
  });
}

async function saveModel(req, env, user) {
  let body;
  try { body = JSON.parse(await readBody(req, 8192) ?? ''); } catch { return fail('Dados inválidos.'); }
  const name = typeof body?.name === 'string' ? body.name.replace(/\s+/g, ' ').trim() : '';
  if (name.length < 3 || name.length > 60) return fail('Dê um nome ao modelo, com 3 a 60 caracteres.');
  const config = cleanConfig(body.config, user);
  if (!config) return fail('Configuração do modelo inválida.');
  for (const t of config.tables) if (!access(user, TABLES[t]).ok) return fail('O seu perfil não tem acesso a um dos relatórios do modelo.', 403);
  const db = env.DB;
  const count = (await db.prepare('SELECT COUNT(*) AS n FROM report_models WHERE user_id=?').bind(user.id).first()).n;
  const existing = await db.prepare('SELECT id FROM report_models WHERE user_id=? AND lower(name)=lower(?)').bind(user.id, name).first();
  if (!existing && count >= 50) return fail('Limite de 50 modelos por pessoa. Exclua um modelo antes de salvar outro.', 409);
  const id = existing?.id || crypto.randomUUID();
  await db.prepare(`INSERT INTO report_models(id,user_id,name,config) VALUES (?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET config=excluded.config, name=excluded.name, updated_at=unixepoch()`).bind(id, user.id, name, JSON.stringify(config)).run();
  return json({ ok: true, id, name, config }, existing ? 200 : 201);
}
async function deleteModel(env, user, id) {
  const r = await env.DB.prepare('DELETE FROM report_models WHERE id=? AND user_id=?').bind(id, user.id).run();
  return r.meta.changes ? json({ ok: true }) : fail('Modelo inexistente.', 404);
}

// Registro da exportação: quem, quando, quais relatórios e campos, filtros sem dados pessoais, volume e resultado.
// O conteúdo das linhas nunca é registrado.
async function logExport(req, env, user) {
  let body;
  try { body = JSON.parse(await readBody(req, 8192) ?? ''); } catch { return fail('Dados inválidos.'); }
  if (!body || typeof body !== 'object' || !Array.isArray(body.tables) || !body.tables.length || body.tables.length > 8) return fail('Dados inválidos.');
  if (!['ok', 'falha', 'cancelada'].includes(body.result)) return fail('Resultado inválido.');
  const entries = [];
  for (const t of body.tables) {
    const def = t && typeof t === 'object' && Object.hasOwn(TABLES, t.table) ? TABLES[t.table] : null;
    if (!def) return fail('Relatório inexistente.', 404);
    if (!access(user, def).ok) return fail('O seu perfil não tem acesso a este relatório.', 403);
    entries.push({ table: t.table, rows: Number.isInteger(t.rows) && t.rows >= 0 ? t.rows : null,
      columns: Array.isArray(t.columns) ? t.columns.filter(k => def.cols.some(c => c[0] === k)).slice(0, 80) : [] });
  }
  const filters = {};
  if (body.filters && typeof body.filters === 'object' && !Array.isArray(body.filters))
    for (const [k, v] of Object.entries(body.filters).slice(0, 30)) if (/^[a-z_]{2,30}$/.test(k) && k !== 'busca') filters[k] = Array.isArray(v) ? v.slice(0, 20).map(x => String(x).slice(0, 60)) : typeof v === 'object' && v ? { min: v.min ?? null, max: v.max ?? null } : v;
  const detail = { format: body.format === 'csv' ? 'csv' : 'xlsx', mode: ['resumo', 'detalhado', 'personalizado'].includes(body.mode) ? body.mode : 'detalhado', tables: entries,
    rows: entries.reduce((s, e) => s + (e.rows || 0), 0), parts: Number.isInteger(body.parts) && body.parts > 0 && body.parts < 1000 ? body.parts : 1,
    scope: ['todos', 'selecionados', 'pagina'].includes(body.scope) ? body.scope : 'todos', personal: body.identify === true, masked: body.mask === true, search: body.search === true,
    period: body.period && typeof body.period === 'object' ? { ref: String(body.period.ref ?? '').slice(0, 30), preset: String(body.period.preset ?? '').slice(0, 20),
      from: validDay(body.period.from) ? body.period.from : null, to: validDay(body.period.to) ? body.period.to : null } : null, filters };
  await env.DB.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id,detail) VALUES (?,?,?,?,?)')
    .bind(crypto.randomUUID(), user.id, 'report.export.' + body.result, entries.map(e => e.table).join(',').slice(0, 200), JSON.stringify(detail).slice(0, 4000)).run();
  return json({ ok: true });
}

export async function reportsAdmin(req, env, user) {
  if (user.role !== 'admin' || !user.profile) return fail('Acesso negado', 403);
  const path = new URL(req.url).pathname.slice('/api/v1/admin/reports'.length);
  if (req.method === 'GET' && path === '') return catalog(env, user);
  if (req.method === 'POST') {
    if (path === '/preview') return preview(req, env, user);
    if (path === '/rows') return rows(req, env, user);
    if (path === '/log') return logExport(req, env, user);
    if (path === '/models') return saveModel(req, env, user);
    const remove = path.match(/^\/models\/([0-9a-f-]{36})\/delete$/)?.[1];
    if (remove) return deleteModel(env, user, remove);
  }
  return fail('Não encontrado', 404);
}
