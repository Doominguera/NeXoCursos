// Central de Relatórios — definição das tabelas. Cada tabela declara a unidade da linha, a consulta de origem
// (sempre a partir das tabelas oficiais do sistema), as colunas com tipo e permissão, os filtros, as datas de
// referência, os indicadores (calculados no servidor sobre o conjunto completo filtrado) e os critérios.
// Nada aqui grava, cobra, estorna, envia mensagem ou altera matrícula: são somente consultas.
//
// Tipos de coluna: t texto · m dinheiro (centavos) · i inteiro · p proporção (0 a 1) · d data e hora (segundos)
//   · D data (AAAA-MM-DD) · h duração (segundos) · b sim/não.
// Marcas: k identificador (à esquerda) · d coluna do modelo "Detalhado" · x dado pessoal (nome, e-mail)
//   · f valor financeiro (exige "Vendas e estornos") · a rótulo que pede ação.

export const TZ_SECONDS = 10800; // America/Sao_Paulo: UTC−3 (sem horário de verão desde 2019)
const code = col => `'NX-' || upper(substr(replace(${col},'-',''),1,6))`;
const enrollmentCode = col => `'MT-' || upper(substr(replace(${col},'-',''),1,8))`;
const slugOf = v => `COALESCE((SELECT k0.slug FROM catalog_courses k0 WHERE k0.version_id=${v}), (SELECT t0.slug FROM learning_tracks t0 JOIN course_versions v0 ON v0.course_id=t0.course_id WHERE v0.id=${v} LIMIT 1), (SELECT i0.slug FROM order_items i0 WHERE i0.version_id=${v} LIMIT 1))`;
const QTD = `COALESCE(k.size, NULLIF((SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id),0), 1)`;
const modality = q => `CASE ${q} WHEN 1 THEN 'Individual' WHEN 2 THEN 'Combo Duplo' WHEN 3 THEN 'Combo Triplo' ELSE ${q} || ' cursos' END`;
const PAID = `(o.status='confirmed' AND r.order_id IS NOT NULL)`;
const EXPIRED = `EXISTS(SELECT 1 FROM audit_events a WHERE a.action='pix.expired' AND a.entity_id=o.id)`;
const REFUNDED = `COALESCE((SELECT SUM(f.amount_cents) FROM financial_refunds f WHERE f.order_id=o.id), 0)`;
const COMPOSITION = `COALESCE((SELECT group_concat(t, ' + ') FROM (SELECT cc.title AS t FROM order_items i JOIN catalog_courses cc ON cc.slug=i.slug WHERE i.order_id=o.id ORDER BY cc.slug)), (SELECT cc.title FROM catalog_courses cc WHERE cc.version_id=o.version_id), '')`;
const ORDER_JOINS = `FROM financial_orders o JOIN users u ON u.id=o.user_id LEFT JOIN account_credentials c ON c.user_id=o.user_id
  LEFT JOIN pix_checkouts p ON p.order_id=o.id LEFT JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider
  LEFT JOIN order_combos k ON k.order_id=o.id`;
// Item devolvido por inteiro: estorno do próprio item ou do pedido inteiro.
const ITEM_GONE = `(COALESCE((SELECT SUM(x.amount_cents) FROM refund_items x WHERE x.order_id=o.id AND x.position=i.position),0) >= i.paid_cents AND i.paid_cents > 0 OR ${REFUNDED} >= o.amount_cents AND o.amount_cents > 0)`;

// Pedidos: uma linha por pedido. Pedidos antigos, de um único curso e sem linha de item, contam um item.
const ORDERS = `SELECT y.*, (y.tabela - y.cobrado) AS desconto, MAX(0, y.tabela - y.cobrado - y.desc_combo - y.desc_cupom) AS desc_outros,
    (y.recebido - y.estornado) AS saldo, (y.itens_pagos - y.liberados - y.itens_estornados) AS pendentes,
    CASE WHEN y.estornado > 0 AND y.estornado >= y.recebido THEN 'Integral' WHEN y.estornado > 0 THEN 'Parcial' WHEN y.estorno_analise THEN 'Em análise' ELSE 'Nenhuma' END AS devolucao,
    CASE WHEN y.situacao='Pendente' THEN 'Pix ainda válido' WHEN y.itens_pagos - y.liberados - y.itens_estornados > 0 THEN 'Pagamento sem liberação' WHEN y.estorno_analise THEN 'Estorno em análise' ELSE '' END AS acao
  FROM (SELECT o.id AS id, o.reference AS pedido, o.user_id AS user_id, ${code('o.user_id')} AS aluno, o.user_id AS aluno_uid, u.email AS email, c.display_name AS nome,
    p.reserved_at AS criado_em, r.confirmed_at AS pago_em, CAST(p.expires_ms / 1000 AS INTEGER) AS vence_em,
    CASE WHEN o.provider LIKE 'pix%' THEN 'Pix' ELSE o.provider END AS metodo, o.provider AS provedor,
    ${QTD} AS qtd, ${modality(QTD)} AS modalidade, ${COMPOSITION} AS composicao,
    (SELECT x.code FROM coupon_redemptions x WHERE x.order_id=o.id LIMIT 1) AS cupom,
    COALESCE(k.list_cents, p.price_cents, o.amount_cents) AS tabela, COALESCE(k.combo_discount_cents, 0) AS desc_combo,
    COALESCE(k.coupon_discount_cents, (SELECT SUM(x.discount_cents) FROM coupon_redemptions x WHERE x.order_id=o.id), 0) AS desc_cupom,
    o.amount_cents AS cobrado, CASE WHEN ${PAID} THEN o.amount_cents ELSE 0 END AS recebido, ${REFUNDED} AS estornado,
    (SELECT MAX(f.created_at) FROM financial_refunds f WHERE f.order_id=o.id) AS estornado_em,
    CASE WHEN ${PAID} THEN 'Pago' WHEN o.status='confirmed' THEN 'Confirmado sem recibo' WHEN o.status='pending' THEN 'Pendente' WHEN ${EXPIRED} THEN 'Expirado' ELSE 'Cancelado' END AS situacao,
    EXISTS(SELECT 1 FROM refund_requests q WHERE q.order_id=o.id AND q.status='requested') AS estorno_analise,
    EXISTS(SELECT 1 FROM late_payments l WHERE l.order_id=o.id) AS tardio,
    CASE WHEN ${PAID} THEN ${QTD} ELSE 0 END AS itens_pagos,
    CASE WHEN NOT ${PAID} THEN 0 WHEN EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id)
      THEN (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id AND NOT ${ITEM_GONE} AND EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=o.user_id AND e.version_id=i.version_id))
      ELSE (${REFUNDED} < o.amount_cents AND EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=o.user_id AND e.version_id=o.version_id)) END AS liberados,
    CASE WHEN NOT ${PAID} THEN 0 WHEN EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id)
      THEN (SELECT COUNT(*) FROM order_items i WHERE i.order_id=o.id AND ${ITEM_GONE})
      ELSE (${REFUNDED} >= o.amount_cents AND o.amount_cents > 0) END AS itens_estornados
    ${ORDER_JOINS}) y`;

// Itens vendidos: uma linha por curso de pedido pago, com o rateio gravado na compra. O pedido antigo sem linha
// de item entra como um item único, com o valor do próprio pedido.
const ITEMS = `SELECT z.*, (z.recebido - z.estornado) AS saldo,
    CASE WHEN z.estornado >= z.recebido AND z.recebido > 0 THEN 'Estorno total' WHEN z.matricula IS NOT NULL THEN 'Liberada' ELSE 'Pendente' END AS acesso
  FROM (SELECT o.id || '-' || i.position AS id, o.id AS order_id, o.reference AS pedido, o.reference || '-' || i.position AS item, i.slug AS slug,
      COALESCE(cc.title, i.slug) AS curso, cv.version AS versao, cc.category AS area, ${QTD} AS qtd, ${modality(QTD)} AS modalidade, ${COMPOSITION} AS composicao,
      p.reserved_at AS criado_em, r.confirmed_at AS pago_em, i.list_cents AS tabela, i.discount_cents AS desconto, i.paid_cents AS recebido,
      MIN(i.paid_cents, COALESCE((SELECT SUM(x.amount_cents) FROM refund_items x WHERE x.order_id=o.id AND x.position=i.position), 0)
        + CASE WHEN NOT EXISTS(SELECT 1 FROM refund_items x WHERE x.order_id=o.id) AND ${REFUNDED} >= o.amount_cents THEN i.paid_cents ELSE 0 END) AS estornado,
      (SELECT ${enrollmentCode('e.id')} FROM enrollments e WHERE e.user_id=o.user_id AND e.version_id=i.version_id LIMIT 1) AS matricula,
      ${code('o.user_id')} AS aluno, o.user_id AS aluno_uid, o.provider AS provedor
    ${ORDER_JOINS} JOIN order_items i ON i.order_id=o.id LEFT JOIN catalog_courses cc ON cc.slug=i.slug LEFT JOIN course_versions cv ON cv.id=i.version_id
    WHERE ${PAID}
    UNION ALL
    SELECT o.id || '-1', o.id, o.reference, o.reference || '-1', cc.slug, COALESCE(cc.title, 'Curso sem cadastro no catálogo'), cv.version, cc.category, 1, 'Individual', COALESCE(cc.title, ''),
      p.reserved_at, r.confirmed_at, COALESCE(p.price_cents, o.amount_cents), COALESCE(p.price_cents, o.amount_cents) - o.amount_cents, o.amount_cents,
      MIN(o.amount_cents, ${REFUNDED}),
      (SELECT ${enrollmentCode('e.id')} FROM enrollments e WHERE e.user_id=o.user_id AND e.version_id=o.version_id LIMIT 1), ${code('o.user_id')}, o.user_id, o.provider
    ${ORDER_JOINS} LEFT JOIN catalog_courses cc ON cc.version_id=o.version_id LEFT JOIN course_versions cv ON cv.id=o.version_id
    WHERE ${PAID} AND NOT EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id)) z`;

const MODALITIES = ['Individual', 'Combo Duplo', 'Combo Triplo'];
const AREAS = ['Inteligência artificial', 'Carreira', 'Excel'];
const money = (key, label, sql, note) => ({ key, label, type: 'm', sql, note });
const count = (key, label, sql, note) => ({ key, label, type: 'i', sql, note });
const ratio = (key, label, num, den, note, type = 'p') => ({ key, label, type, num, den, note });

// Indicadores de vendas: os mesmos em pedidos, itens e combos, para a tela, a prévia e a planilha fecharem.
const SALES_KPIS = [
  count('pedidos', 'Pedidos distintos', 'COUNT(*)'),
  count('pagos', 'Pedidos pagos', "SUM(situacao='Pago')", 'Pedidos distintos com confirmação válida e recibo, incluindo os que tiveram estorno depois.'),
  count('itens', 'Itens vendidos', 'SUM(itens_pagos)'),
  money('recebido', 'Recebimentos', 'SUM(recebido)', 'Soma dos valores efetivamente confirmados. Pedido em aberto, cancelado ou expirado não gera recebimento.'),
  money('estornado', 'Devoluções', 'SUM(estornado)', 'Estornos efetivados.'),
  money('saldo', 'Saldo após estornos', 'SUM(recebido) - SUM(estornado)', 'Recebimentos menos devoluções efetivadas. Não é lucro.'),
  ratio('ticket', 'Ticket médio', 'SUM(recebido)', "SUM(situacao='Pago')", 'Recebimentos ÷ pedidos pagos distintos.', 'm'),
  ratio('conversao', 'Conversão Pix', "SUM(situacao='Pago' AND metodo='Pix')", "SUM(metodo='Pix')", 'Pedidos com reserva Pix e confirmação válida ÷ pedidos com reserva Pix da mesma seleção.'),
  ratio('combos', 'Participação dos combos', "SUM(situacao='Pago' AND qtd >= 2)", "SUM(situacao='Pago')", 'Pedidos duplos e triplos pagos ÷ pedidos pagos distintos.'),
  ratio('cursos_pedido', 'Cursos por pedido', 'SUM(itens_pagos)', "SUM(situacao='Pago')", 'Itens vendidos ÷ pedidos pagos distintos.', 'n'),
  count('expirados', 'Expirados', "SUM(situacao='Expirado')", 'Reservas com expiração comprovada.'),
  count('cancelados', 'Cancelados', "SUM(situacao='Cancelado')", 'Cancelamento sem expiração registrada.'),
  count('pendentes', 'Pendentes', "SUM(situacao='Pendente')"),
  count('acessos_pendentes', 'Itens pagos sem liberação', 'SUM(pendentes)', 'Itens pagos que ainda aguardam a matrícula.')
];

const courseFilter = col => ({ label: 'Curso', col, source: 'cursos', common: true });
const areaFilter = col => ({ label: 'Área', col, options: AREAS });

export const TABLES = {
  // ---------- 01 | Visão geral ----------
  visao: {
    report: '01', noun: ['período', 'períodos'], title: 'Visão geral por período', sheet: 'Visão geral', resource: null, finance: true,
    purpose: 'Acompanhar cadastros, vendas, recebimentos, estornos, conclusões e certificados ao longo do tempo.',
    unit: 'Uma linha por dia, semana ou mês, conforme o agrupamento escolhido.',
    reading: 'Movimentações do período: cada recebimento, estorno, cadastro, conclusão e emissão entra na data em que aconteceu.',
    grain: { key: 'agrupamento', label: 'Agrupar por', options: [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']], default: 'dia' },
    // Uma linha por evento, com o período a que pertence. O filtro de datas é aplicado aos eventos ANTES do agrupamento:
    // um intervalo que termina no dia 7 não traz o resto do mês, mesmo agrupado por mês ou semana.
    sql: ctx => {
      const g = { dia: "date(ts - 10800, 'unixepoch')", semana: "date(ts - 10800, 'unixepoch', 'weekday 0', '-6 days')", mes: "strftime('%Y-%m', ts - 10800, 'unixepoch') || '-01'" }[ctx.grain];
      // O banco publicado (D1) aceita no máximo cinco SELECTs unidos por UNION no mesmo nível: os seis tipos de evento
      // ficam em dois grupos de três.
      return `SELECT ${g} AS bucket, ts, k, n, cents, extra, who FROM (SELECT * FROM (
        SELECT c.created_at AS ts, 'novos' AS k, 1 AS n, 0 AS cents, 0 AS extra, u.id AS who FROM users u JOIN account_credentials c ON c.user_id=u.id WHERE u.role='student'
        UNION ALL SELECT p.reserved_at, 'pedido', 1, 0, 0, o.user_id FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id
        UNION ALL SELECT r.confirmed_at, 'pago', ${QTD}, o.amount_cents, COALESCE(k.list_cents, p.price_cents, o.amount_cents) - o.amount_cents, o.user_id
          ${ORDER_JOINS} WHERE ${PAID})
        UNION ALL SELECT * FROM (SELECT f.created_at AS ts, 'estorno' AS k, 1 AS n, f.amount_cents AS cents, 0 AS extra, NULL AS who FROM financial_refunds f
        UNION ALL SELECT MIN(a.created_at), 'conclusao', 1, 0, 0, a.user_id FROM exam_attempts a WHERE a.passed=1 GROUP BY a.user_id, a.slug
        UNION ALL SELECT k.issued_at, 'certificado', 1, 0, 0, k.user_id FROM course_certificates k)
      ) WHERE ts IS NOT NULL AND ts <= ${Number(ctx.asOf) || 0}`;
    },
    group: { by: 'bucket', select: `bucket AS id, bucket AS periodo,
        SUM(k='novos') AS novos_alunos, COUNT(DISTINCT CASE WHEN k='pago' THEN who END) AS compradores, SUM(k='pedido') AS pedidos_criados, SUM(k='pago') AS pedidos_pagos,
        SUM(CASE WHEN k='pago' THEN n ELSE 0 END) AS itens_vendidos, SUM(CASE WHEN k='pago' THEN extra ELSE 0 END) AS descontos,
        SUM(CASE WHEN k='pago' THEN cents ELSE 0 END) AS recebido, SUM(CASE WHEN k='estorno' THEN cents ELSE 0 END) AS estornado,
        SUM(CASE WHEN k='pago' THEN cents WHEN k='estorno' THEN -cents ELSE 0 END) AS saldo,
        SUM(CASE WHEN k='pago' THEN n ELSE 0 END) AS matriculas, SUM(k='conclusao') AS conclusoes, SUM(k='certificado') AS certificados` },
    id: 'id', sort: ['periodo', 'ASC', "''"], dates: { movimento: ['Data de cada movimentação', 'ts'] }, dateDefault: 'movimento',
    cols: [['periodo', 'Período', 'D', 'Período', 'kd'], ['novos_alunos', 'Novos alunos', 'i', 'Alunos', 'd'], ['compradores', 'Alunos compradores distintos', 'i', 'Alunos', 'df'],
      ['pedidos_criados', 'Pedidos criados', 'i', 'Vendas', 'df'], ['pedidos_pagos', 'Pedidos pagos', 'i', 'Vendas', 'df'], ['itens_vendidos', 'Itens vendidos', 'i', 'Vendas', 'df'],
      ['descontos', 'Descontos', 'm', 'Valores', 'df'], ['recebido', 'Recebimentos', 'm', 'Valores', 'df'], ['estornado', 'Estornos', 'm', 'Valores', 'df'],
      ['saldo', 'Saldo após estornos', 'm', 'Valores', 'df'], ['matriculas', 'Matrículas por pagamento', 'i', 'Estudos', 'd'], ['conclusoes', 'Conclusões', 'i', 'Estudos', 'd'],
      ['certificados', 'Certificados emitidos', 'i', 'Estudos', 'd']],
    filters: {},
    groupIndicators: [money('recebido', 'Recebimentos', 'SUM(recebido)'), money('estornado', 'Estornos', 'SUM(estornado)'), money('saldo', 'Saldo após estornos', 'SUM(saldo)', 'Não é lucro.'),
      count('pagos', 'Pedidos pagos', 'SUM(pedidos_pagos)'), ratio('ticket', 'Ticket médio', 'SUM(recebido)', 'SUM(pedidos_pagos)', 'Recebimentos ÷ pedidos pagos.', 'm'),
      count('novos', 'Novos alunos', 'SUM(novos_alunos)'), count('conclusoes', 'Conclusões', 'SUM(conclusoes)'), count('certificados', 'Certificados emitidos', 'SUM(certificados)')],
    financeIndicators: ['recebido', 'estornado', 'saldo', 'pagos', 'ticket'], compare: true,
    criteria: ['Cada evento entra na data em que aconteceu (leitura "Movimentações do período"): um estorno de dezembro sobre uma venda de novembro aparece em dezembro.',
      'Matrículas por pagamento: itens de pedidos pagos, na data do pagamento. A base não guarda a data das liberações manuais.',
      'Conclusões: primeira tentativa aprovada na avaliação final de cada aluno em cada curso.',
      'A comparação usa o período imediatamente anterior, com a mesma duração.'],
    missing: ['Data de liberação das matrículas feitas pela gestão (a matrícula não guarda data própria).']
  },

  // ---------- 02 | Alunos ----------
  alunos: {
    report: '02', noun: ['aluno', 'alunos'], title: 'Alunos', sheet: 'Alunos', resource: 'alunos',
    purpose: 'Cadastro e situação de cada aluno: acesso, estudo, matrículas, certificados e compras.',
    unit: 'Uma linha por aluno. Um aluno com três cursos ocupa uma única linha.',
    sql: ctx => `SELECT s.*, CASE WHEN s.ultimo_acesso IS NULL THEN NULL ELSE CAST((${ctx.asOf} - s.ultimo_acesso) / 86400 AS INTEGER) END AS dias_sem_acesso,
        (s.total_pago - s.total_estornado) AS saldo, (s.matriculas - s.suspensas) AS ativas,
        CASE WHEN s.suspensas > 0 THEN 'Suspenso' WHEN s.verificado = 0 OR s.pendentes > 0 THEN 'Pendente' ELSE 'Ativo' END AS situacao
      FROM (SELECT u.id AS id, ${code('u.id')} AS codigo, c.display_name AS nome, u.email AS email, (c.email_verified_at IS NOT NULL) AS verificado, c.created_at AS cadastro,
        (SELECT MIN(x.created_at) FROM sessions x WHERE x.user_id=u.id) AS primeiro_acesso, (SELECT MAX(x.last_seen_at) FROM sessions x WHERE x.user_id=u.id) AS ultimo_acesso,
        (SELECT MAX(x.last_at) FROM study_days x WHERE x.user_id=u.id) AS ultimo_estudo, COALESCE((SELECT SUM(x.seconds) FROM study_days x WHERE x.user_id=u.id), 0) AS tempo_estudo,
        (SELECT COUNT(*) FROM enrollments e WHERE e.user_id=u.id) AS matriculas,
        (SELECT COUNT(*) FROM enrollments e JOIN enrollment_holds h ON h.enrollment_id=e.id WHERE e.user_id=u.id) AS suspensas,
        (SELECT COUNT(DISTINCT a.slug) FROM exam_attempts a WHERE a.user_id=u.id AND a.passed=1) AS concluidas,
        (SELECT COUNT(*) FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider JOIN order_items i ON i.order_id=o.id
           WHERE o.user_id=u.id AND o.status='confirmed' AND NOT ${ITEM_GONE} AND NOT EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=u.id AND e.version_id=i.version_id)) AS pendentes,
        (SELECT COUNT(*) FROM course_certificates k WHERE k.user_id=u.id AND k.revoked_at IS NULL) AS certificados,
        (SELECT COUNT(*) FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider WHERE o.user_id=u.id AND o.status='confirmed') AS compras,
        COALESCE((SELECT SUM(o.amount_cents) FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider WHERE o.user_id=u.id AND o.status='confirmed'), 0) AS total_pago,
        COALESCE((SELECT SUM(f.amount_cents) FROM financial_refunds f JOIN financial_orders o ON o.id=f.order_id WHERE o.user_id=u.id), 0) AS total_estornado
      FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.role='student') s`,
    id: 'id', born: 'cadastro', sort: ['cadastro', 'DESC', 0],
    dates: { cadastro: ['Cadastro', 'cadastro'], acesso: ['Último acesso', 'ultimo_acesso'], estudo: ['Última atividade de estudo', 'ultimo_estudo'] }, dateDefault: 'cadastro',
    search: { codes: ['codigo'], pii: ['nome', 'email'] },
    cols: [['codigo', 'Matrícula do aluno', 't', 'Identificação', 'kd'], ['nome', 'Nome', 't', 'Identificação', 'xd'], ['email', 'E-mail', 't', 'Identificação', 'xd'],
      ['situacao', 'Situação da conta', 't', 'Conta', 'd'], ['verificado', 'E-mail verificado', 'b', 'Conta', 'd'], ['cadastro', 'Cadastro', 'd', 'Conta', 'd'],
      ['primeiro_acesso', 'Primeiro acesso', 'd', 'Acesso', ''], ['ultimo_acesso', 'Último acesso', 'd', 'Acesso', 'd'], ['dias_sem_acesso', 'Dias desde o último acesso', 'i', 'Acesso', 'd'],
      ['ultimo_estudo', 'Última atividade de estudo', 'd', 'Estudos', 'd'], ['tempo_estudo', 'Tempo de estudo registrado', 'h', 'Estudos', ''],
      ['ativas', 'Matrículas ativas', 'i', 'Matrículas', 'd'], ['suspensas', 'Matrículas suspensas', 'i', 'Matrículas', 'd'], ['concluidas', 'Cursos concluídos', 'i', 'Matrículas', 'd'],
      ['pendentes', 'Pendentes de liberação', 'i', 'Matrículas', 'd'], ['certificados', 'Certificados vigentes', 'i', 'Matrículas', 'd'],
      ['compras', 'Compras confirmadas', 'i', 'Compras', 'df'], ['total_pago', 'Total pago', 'm', 'Compras', 'df'], ['total_estornado', 'Total estornado', 'm', 'Compras', 'f'],
      ['saldo', 'Saldo após estornos', 'm', 'Compras', 'df']],
    filters: {
      situacao: { label: 'Situação da conta', col: 'situacao', options: ['Ativo', 'Pendente', 'Suspenso'], common: true },
      verificado: { label: 'E-mail verificado', col: 'verificado', bool: true },
      curso: { label: 'Matriculado no curso', source: 'cursos', exists: `EXISTS(SELECT 1 FROM enrollments e JOIN catalog_courses k ON k.version_id=e.version_id WHERE e.user_id=base.id AND k.slug IN (@))`, common: true },
      matriculas: { label: 'Quantidade de matrículas', col: 'matriculas', range: 'i' },
      sem_acesso: { label: 'Nunca acessou', col: '(ultimo_acesso IS NULL)', bool: true },
      inativo_dias: { label: 'Sem acesso há pelo menos (dias)', col: 'dias_sem_acesso', min: true },
      comprou: { label: 'Tem compra confirmada', col: '(compras > 0)', bool: true, finance: true }
    },
    indicators: [count('alunos', 'Alunos', 'COUNT(*)'), count('ativos', 'Contas ativas', "SUM(situacao='Ativo')"), count('sem_acesso', 'Nunca acessaram', 'SUM(ultimo_acesso IS NULL)'),
      count('com_matricula', 'Com matrícula', 'SUM(matriculas > 0)'), count('compradores', 'Com compra confirmada', 'SUM(compras > 0)'),
      money('pago', 'Total pago', 'SUM(total_pago)'), money('saldo', 'Saldo após estornos', 'SUM(total_pago) - SUM(total_estornado)', 'Não é lucro.')],
    financeIndicators: ['compradores', 'pago', 'saldo'],
    criteria: ['Situação da conta: Suspenso quando há matrícula suspensa; Pendente quando o e-mail não foi verificado ou há curso pago aguardando liberação; nos demais casos, Ativo.',
      'Cursos concluídos: cursos com aprovação na avaliação final.', 'Acesso: sessões registradas na Área do Aluno. Estudo: dias com atividade registrada.',
      'Visão da situação atual: a base não guarda como a conta estava em datas passadas.']
  },

  // ---------- 03 | Matrículas e progresso ----------
  matriculas: {
    report: '03', noun: ['matrícula', 'matrículas'], title: 'Matrículas e progresso', sheet: 'Matrículas', resource: 'alunos',
    purpose: 'Situação de cada matrícula: origem, liberação, andamento das aulas, aprovação e certificado.',
    unit: 'Uma linha por matrícula (um aluno em um curso).',
    needsLessons: true,
    sql: ctx => `SELECT m.*, CASE WHEN m.ultima_atividade IS NULL THEN NULL ELSE CAST((${ctx.asOf} - m.ultima_atividade) / 86400 AS INTEGER) END AS dias_sem_estudar,
        CASE WHEN m.aulas_previstas > 0 THEN MIN(1.0, m.aulas_concluidas * 1.0 / m.aulas_previstas) ELSE NULL END AS progresso,
        CASE WHEN m.liberada_em IS NULL THEN NULL ELSE CAST((${ctx.asOf} - m.liberada_em) / 86400 AS INTEGER) END AS dias_desde_liberacao,
        CASE WHEN m.suspensa THEN 'Suspensa' WHEN m.concluida_em IS NOT NULL THEN 'Concluída' WHEN m.inicio IS NULL THEN 'Sem início' ELSE 'Em andamento' END AS estado,
        CASE WHEN m.cert_vigente THEN 'Vigente' WHEN m.cert_revogado THEN 'Revogado' WHEN m.concluida_em IS NOT NULL THEN 'Pendente' ELSE 'Não se aplica' END AS certificado,
        CASE WHEN m.concluida_em IS NOT NULL AND NOT m.cert_vigente THEN 'Certificado pendente' ELSE '' END AS acao
      FROM (SELECT n.*, NULLIF(n.atividade_bruta, 0) AS ultima_atividade FROM (SELECT e.id AS id, ${enrollmentCode('e.id')} AS matricula, ${code('e.user_id')} AS aluno, e.user_id AS aluno_uid, c.display_name AS nome, u.email AS email, sl.slug AS slug,
          COALESCE(k.title, sl.slug, 'Curso sem cadastro no catálogo') AS curso, k.category AS area, v.version AS versao, k.hours AS carga_horaria,
          CASE WHEN ord.qtd IS NULL THEN 'Liberação da gestão' ELSE ${modality('ord.qtd')} END AS modalidade, CASE WHEN ord.pedido IS NULL THEN 'Gestão' ELSE 'Compra' END AS origem,
          ord.pedido AS pedido, ord.pago_em AS liberada_em, EXISTS(SELECT 1 FROM enrollment_holds h WHERE h.enrollment_id=e.id) AS suspensa,
          (SELECT MIN(x.completed_at) FROM learning_lessons x WHERE x.user_id=e.user_id AND x.slug=sl.slug) AS inicio,
          MAX(COALESCE((SELECT MAX(x.completed_at) FROM learning_lessons x WHERE x.user_id=e.user_id AND x.slug=sl.slug), 0),
              COALESCE((SELECT MAX(x.updated_at) FROM learning_position x WHERE x.user_id=e.user_id AND x.slug=sl.slug), 0),
              COALESCE((SELECT MAX(x.created_at) FROM exam_attempts x WHERE x.user_id=e.user_id AND x.slug=sl.slug), 0)) AS atividade_bruta,
          (SELECT COUNT(*) FROM learning_lessons x WHERE x.user_id=e.user_id AND x.slug=sl.slug) AS aulas_concluidas,
          COALESCE((SELECT lt.total FROM lesson_totals lt WHERE lt.slug=sl.slug), 0) AS aulas_previstas,
          (SELECT COUNT(*) FROM exam_attempts x WHERE x.user_id=e.user_id AND x.slug=sl.slug) AS tentativas,
          (SELECT MAX(x.percent) FROM exam_attempts x WHERE x.user_id=e.user_id AND x.slug=sl.slug) / 10.0 AS melhor_nota,
          EXISTS(SELECT 1 FROM exam_attempts x WHERE x.user_id=e.user_id AND x.slug=sl.slug AND x.passed=1) AS aprovado,
          (SELECT MIN(x.created_at) FROM exam_attempts x WHERE x.user_id=e.user_id AND x.slug=sl.slug AND x.passed=1) AS concluida_em,
          EXISTS(SELECT 1 FROM course_certificates x WHERE x.user_id=e.user_id AND x.slug=sl.slug AND x.revoked_at IS NULL) AS cert_vigente,
          EXISTS(SELECT 1 FROM course_certificates x WHERE x.user_id=e.user_id AND x.slug=sl.slug AND x.revoked_at IS NOT NULL) AS cert_revogado
        FROM enrollments e JOIN users u ON u.id=e.user_id LEFT JOIN account_credentials c ON c.user_id=e.user_id LEFT JOIN course_versions v ON v.id=e.version_id
        LEFT JOIN (SELECT e2.id AS eid, ${slugOf('e2.version_id')} AS slug FROM enrollments e2) sl ON sl.eid=e.id
        LEFT JOIN catalog_courses k ON k.slug=sl.slug
        LEFT JOIN (SELECT o.user_id AS uid, COALESCE(i.version_id, o.version_id) AS vid, MIN(o.reference) AS pedido, MIN(r.confirmed_at) AS pago_em, MAX(${QTD}) AS qtd
            FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider LEFT JOIN order_combos k ON k.order_id=o.id
            LEFT JOIN order_items i ON i.order_id=o.id WHERE o.status='confirmed' GROUP BY 1, 2) ord ON ord.uid=e.user_id AND ord.vid=e.version_id) n) m`,
    id: 'id', sort: ['matricula', 'ASC', "''"],
    dates: { liberacao: ['Liberação por pagamento', 'liberada_em'], inicio: ['Início dos estudos', 'inicio'], atividade: ['Última atividade', 'ultima_atividade'], conclusao: ['Conclusão', 'concluida_em'] }, dateDefault: 'liberacao',
    nullDate: true, search: { codes: ['matricula', 'aluno', 'pedido'], pii: ['nome', 'email'] },
    cols: [['matricula', 'Código da matrícula', 't', 'Identificação', 'kd'], ['aluno', 'Matrícula do aluno', 't', 'Identificação', 'kd'], ['nome', 'Nome', 't', 'Identificação', 'xd'], ['email', 'E-mail', 't', 'Identificação', 'xd'],
      ['curso', 'Curso', 't', 'Curso', 'd'], ['area', 'Área', 't', 'Curso', 'd'], ['versao', 'Versão', 'i', 'Curso', ''], ['carga_horaria', 'Carga horária do curso (h)', 'i', 'Curso', 'd'],
      ['modalidade', 'Modalidade de aquisição', 't', 'Origem', 'd'], ['origem', 'Origem da liberação', 't', 'Origem', 'd'], ['pedido', 'Pedido relacionado', 't', 'Origem', ''],
      ['liberada_em', 'Liberada em', 'd', 'Origem', 'd'], ['dias_desde_liberacao', 'Dias desde a liberação', 'i', 'Origem', ''],
      ['estado', 'Estado da matrícula', 't', 'Andamento', 'd'], ['inicio', 'Início dos estudos', 'd', 'Andamento', 'd'], ['ultima_atividade', 'Última atividade', 'd', 'Andamento', 'd'],
      ['dias_sem_estudar', 'Dias sem estudar', 'i', 'Andamento', 'd'], ['aulas_concluidas', 'Aulas concluídas', 'i', 'Andamento', 'd'], ['aulas_previstas', 'Aulas previstas', 'i', 'Andamento', 'd'],
      ['progresso', 'Progresso', 'p', 'Andamento', 'd'], ['tentativas', 'Tentativas na avaliação final', 'i', 'Avaliação', ''], ['melhor_nota', 'Melhor nota (0 a 10)', 'n', 'Avaliação', ''],
      ['aprovado', 'Aprovado', 'b', 'Avaliação', 'd'], ['concluida_em', 'Concluída em', 'd', 'Avaliação', 'd'], ['certificado', 'Situação do certificado', 't', 'Avaliação', 'd'],
      ['acao', 'Ação sugerida', 't', 'Avaliação', 'a']],
    filters: {
      curso: courseFilter('slug'), area: areaFilter('area'),
      estado: { label: 'Estado da matrícula', col: 'estado', options: ['Sem início', 'Em andamento', 'Concluída', 'Suspensa'], common: true },
      origem: { label: 'Origem da liberação', col: 'origem', options: ['Compra', 'Gestão'] },
      progresso: { label: 'Progresso (%)', col: 'progresso * 100', range: 'i' },
      sem_estudar: { label: 'Sem estudar há pelo menos (dias)', col: 'dias_sem_estudar', min: true },
      liberada_ha: { label: 'Liberada há pelo menos (dias)', col: 'dias_desde_liberacao', min: true },
      certificado: { label: 'Situação do certificado', col: 'certificado', options: ['Vigente', 'Revogado', 'Pendente', 'Não se aplica'] }
    },
    indicators: [count('matriculas', 'Matrículas', 'COUNT(*)'), ratio('inicio', 'Taxa de início', 'SUM(inicio IS NOT NULL)', 'COUNT(*)', 'Matrículas com alguma aula concluída ÷ matrículas da seleção.'),
      ratio('conclusao', 'Taxa de conclusão', 'SUM(concluida_em IS NOT NULL)', 'COUNT(*)', 'Matrículas com aprovação na avaliação final ÷ matrículas da seleção.'),
      count('sem_inicio', 'Sem início', "SUM(estado='Sem início')"), count('andamento', 'Em andamento', "SUM(estado='Em andamento')"), count('concluidas', 'Concluídas', "SUM(estado='Concluída')"),
      ratio('dias_conclusao', 'Tempo médio de conclusão (dias)', 'SUM(CASE WHEN concluida_em IS NOT NULL AND liberada_em IS NOT NULL THEN (concluida_em - liberada_em) / 86400.0 END)',
        'SUM(concluida_em IS NOT NULL AND liberada_em IS NOT NULL)', 'Entre os concluintes com data de liberação conhecida.', 'n')],
    criteria: ['Progresso: aulas concluídas ÷ aulas previstas no conteúdo publicado do curso.',
      'Carga horária do curso é a prevista no catálogo; o tempo observado de estudo é registrado por aluno e por dia e aparece no relatório de Alunos.',
      'Liberada em: data do pagamento do pedido relacionado. Matrículas liberadas pela gestão ficam com a data em branco.',
      'Conclusão: primeira aprovação na avaliação final. Estado e certificado mostram a situação atual.'],
    missing: ['Tempo de estudo por matrícula (o registro é por aluno e por dia).', 'Data das liberações manuais.', 'Ciclos de estudo: o modelo atual registra as tentativas da avaliação final, sem ciclos.']
  },

  // ---------- 04 | Vendas e pedidos ----------
  pedidos: {
    report: '04', noun: ['pedido', 'pedidos'], title: 'Vendas e pedidos', sheet: 'Pedidos', resource: 'vendas',
    purpose: 'Cada pedido com valores, descontos, pagamento, estorno e liberação dos cursos.',
    unit: 'Uma linha por pedido. Um pedido com três cursos conta uma vez.',
    reading: 'Pedidos criados no período: pagamentos e estornos desses pedidos até o horário de corte.',
    sql: () => ORDERS, id: 'id', born: 'criado_em', sort: ['criado_em', 'DESC', 0],
    dates: { criacao: ['Criação do pedido', 'criado_em'], pagamento: ['Pagamento', 'pago_em'], vencimento: ['Vencimento do Pix', 'vence_em'], estorno: ['Estorno efetivado', 'estornado_em'] }, dateDefault: 'criacao',
    search: { codes: ['pedido', 'aluno'], pii: ['nome', 'email'] },
    cols: [['pedido', 'Pedido', 't', 'Identificação', 'kd'], ['criado_em', 'Criado em', 'd', 'Datas', 'd'], ['aluno', 'Matrícula do aluno', 't', 'Identificação', 'd'], ['nome', 'Nome', 't', 'Identificação', 'xd'], ['email', 'E-mail', 't', 'Identificação', 'xd'],
      ['modalidade', 'Modalidade', 't', 'Composição', 'd'], ['qtd', 'Cursos', 'i', 'Composição', 'd'], ['composicao', 'Composição', 't', 'Composição', ''], ['cupom', 'Cupom', 't', 'Composição', ''],
      ['situacao', 'Situação do pagamento', 't', 'Pagamento', 'd'], ['pago_em', 'Pago em', 'd', 'Datas', 'd'], ['metodo', 'Forma de pagamento', 't', 'Pagamento', ''], ['provedor', 'Provedor', 't', 'Pagamento', ''],
      ['tabela', 'Preço-base', 'm', 'Valores', 'd'], ['desconto', 'Desconto', 'm', 'Valores', 'd'], ['desc_combo', 'Desconto de combo', 'm', 'Valores', ''], ['desc_cupom', 'Desconto de cupom', 'm', 'Valores', ''],
      ['desc_outros', 'Demais descontos', 'm', 'Valores', ''], ['cobrado', 'Cobrado', 'm', 'Valores', 'd'], ['recebido', 'Recebido', 'm', 'Valores', 'd'], ['estornado', 'Estornado', 'm', 'Valores', 'd'],
      ['saldo', 'Saldo', 'm', 'Valores', 'd'], ['devolucao', 'Devolução', 't', 'Pagamento', 'd'], ['itens_pagos', 'Itens pagos', 'i', 'Liberação', 'd'], ['liberados', 'Liberados', 'i', 'Liberação', 'd'],
      ['pendentes', 'Pendentes', 'i', 'Liberação', 'd'], ['vence_em', 'Vencimento', 'd', 'Datas', 'd'], ['estornado_em', 'Estornado em', 'd', 'Datas', 'd'], ['tardio', 'Pagamento tardio', 'b', 'Pagamento', ''],
      ['acao', 'Ação sugerida', 't', 'Liberação', 'a']],
    filters: {
      situacao: { label: 'Situação do pagamento', col: 'situacao', options: ['Pago', 'Pendente', 'Expirado', 'Cancelado', 'Confirmado sem recibo'], common: true },
      modalidade: { label: 'Modalidade', col: 'modalidade', options: MODALITIES, common: true },
      curso: { label: 'Pedidos que contêm o curso', source: 'cursos', common: true,
        exists: `(EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=base.id AND i.slug IN (@)) OR EXISTS(SELECT 1 FROM financial_orders o JOIN catalog_courses k ON k.version_id=o.version_id WHERE o.id=base.id AND k.slug IN (@) AND NOT EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id)))`,
        help: 'Conta cada pedido uma única vez, pelo valor completo do pedido. Para somar só a parcela do curso, use a tabela de Itens.' },
      devolucao: { label: 'Devolução', col: 'devolucao', options: ['Nenhuma', 'Parcial', 'Integral', 'Em análise'] },
      cupom: { label: 'Cupom', col: 'cupom', source: 'cupons' }, metodo: { label: 'Forma de pagamento', col: 'metodo', options: ['Pix'] }, provedor: { label: 'Provedor', col: 'provedor', source: 'provedores' },
      valor: { label: 'Valor cobrado (R$)', col: 'cobrado', range: 'm' }, acesso_pendente: { label: 'Com acesso pendente', col: '(pendentes > 0)', bool: true },
      tardio: { label: 'Pagamento tardio', col: 'tardio', bool: true }
    },
    indicators: SALES_KPIS,
    breakdowns: [{ key: 'modalidade', title: 'Vendas por modalidade', by: 'modalidade', label: 'Modalidade', order: 'MIN(qtd)',
      measures: [['pedidos', 'Pedidos', 'i', 'COUNT(*)'], ['pagos', 'Pagos', 'i', "SUM(situacao='Pago')"], ['itens', 'Itens vendidos', 'i', 'SUM(itens_pagos)'], ['recebido', 'Recebido', 'm', 'SUM(recebido)'],
        ['estornado', 'Devolvido', 'm', 'SUM(estornado)'], ['saldo', 'Saldo', 'm', 'SUM(recebido) - SUM(estornado)']] },
    { key: 'situacao', title: 'Situação dos pedidos', by: 'situacao', label: 'Situação Pix', order: 'COUNT(*) DESC', share: 'pedidos',
      measures: [['pedidos', 'Quantidade', 'i', 'COUNT(*)']] }],
    criteria: ['Pedido pago: confirmação válida com recibo. Um pedido pago e depois estornado continua contando como pago; o estorno aparece nas colunas próprias.',
      'Expirado: cancelado com expiração registrada pelo provedor. Cancelado: cancelamento sem expiração registrada.',
      'Preço-base: preço individual usado na compra, antes dos descontos. Desconto = preço-base menos o valor cobrado.',
      'Itens pagos, Liberados e Pendentes contam os cursos do pedido pago. Item com devolução integral não entra em Liberados nem em Pendentes.',
      'Valores calculados em centavos, com o rateio gravado na compra.'],
    missing: ['Taxas do provedor de pagamento (não há registro de taxas na base).']
  },

  // ---------- 05 | Itens vendidos e desempenho por curso ----------
  itens: {
    report: '05', identity: true, noun: ['item vendido', 'itens vendidos'], title: 'Itens vendidos', sheet: 'Itens', resource: 'vendas',
    purpose: 'A parcela de cada curso dentro dos pedidos pagos, com o rateio gravado na compra.',
    unit: 'Uma linha por curso vendido (item de pedido pago).',
    reading: 'Itens de pedidos pagos. Ao filtrar um curso, a soma traz só a parcela daquele curso.',
    sql: () => ITEMS, id: 'id', born: 'pago_em', sort: ['pago_em', 'DESC', 0],
    dates: { pagamento: ['Pagamento', 'pago_em'], criacao: ['Criação do pedido', 'criado_em'] }, dateDefault: 'pagamento',
    search: { codes: ['pedido', 'item', 'aluno', 'matricula'], pii: ['nome', 'email'] },
    cols: [['pedido', 'Pedido', 't', 'Identificação', 'kd'], ['item', 'Item', 't', 'Identificação', 'kd'], ['area', 'Área', 't', 'Curso', 'd'], ['curso', 'Curso', 't', 'Curso', 'd'], ['slug', 'Código do curso', 't', 'Curso', ''],
      ['versao', 'Versão', 'i', 'Curso', ''], ['modalidade', 'Modalidade', 't', 'Composição', 'd'], ['composicao', 'Combinação', 't', 'Composição', ''], ['pago_em', 'Pago em', 'd', 'Datas', 'd'],
      ['tabela', 'Preço-base', 'm', 'Valores', 'd'], ['desconto', 'Desconto', 'm', 'Valores', 'd'], ['recebido', 'Recebido', 'm', 'Valores', 'd'], ['estornado', 'Estornado', 'm', 'Valores', 'd'],
      ['saldo', 'Saldo', 'm', 'Valores', 'd'], ['acesso', 'Acesso', 't', 'Liberação', 'da'], ['matricula', 'Matrícula vinculada', 't', 'Liberação', ''], ['aluno', 'Matrícula do aluno', 't', 'Identificação', 'd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd']],
    filters: {
      curso: { ...courseFilter('slug'), label: 'Somente os itens do curso', help: 'Soma apenas a parcela do curso dentro de cada pedido.' }, area: areaFilter('area'),
      modalidade: { label: 'Modalidade', col: 'modalidade', options: MODALITIES, common: true },
      acesso: { label: 'Acesso', col: 'acesso', options: ['Liberada', 'Pendente', 'Estorno total'], common: true }, provedor: { label: 'Provedor', col: 'provedor', source: 'provedores' }
    },
    indicators: [count('itens', 'Itens vendidos', 'COUNT(*)'), count('pedidos', 'Pedidos distintos', 'COUNT(DISTINCT order_id)'), money('recebido', 'Receita atribuída', 'SUM(recebido)'),
      money('estornado', 'Estornos dos itens', 'SUM(estornado)'), money('saldo', 'Saldo dos itens', 'SUM(recebido) - SUM(estornado)', 'Não é lucro.'),
      count('pendentes', 'Itens pagos sem liberação', "SUM(acesso='Pendente')"), count('estorno_total', 'Itens com estorno integral', "SUM(acesso='Estorno total')")],
    criteria: ['Recebido por curso: preço-base do item menos o desconto atribuído na compra. A soma dos itens fecha com o valor do pedido.',
      'Pedido antigo de um único curso, sem linha de item, entra como um item com o valor do pedido.',
      'Estorno do item: valor devolvido atribuído ao item. Devolução integral do pedido sem atribuição por item é repartida pelo valor pago de cada item.']
  },
  cursos: {
    report: '05', noun: ['curso', 'cursos'], title: 'Desempenho por curso', sheet: 'Por curso', resource: 'vendas',
    purpose: 'Vendas, receita atribuída e posição de cada curso, com matrículas, conclusão e avaliações publicadas.',
    unit: 'Uma linha por curso do catálogo.',
    sql: () => `SELECT k.slug AS slug, k.title AS curso, k.category AS area, k.level AS nivel, i.pago_em AS pago_em, i.criado_em AS criado_em, i.qtd AS qtd, i.recebido AS recebido,
        i.estornado AS estornado, i.id AS item_id, i.acesso AS acesso FROM catalog_courses k LEFT JOIN (${ITEMS}) i ON i.slug=k.slug`,
    group: { by: 'slug', keepEmpty: true, select: `slug AS id, slug, MIN(curso) AS curso, MIN(area) AS area, MIN(nivel) AS nivel, COUNT(item_id) AS itens,
        COALESCE(SUM(qtd = 1), 0) AS individuais, COALESCE(SUM(qtd >= 2), 0) AS em_combos, COALESCE(SUM(recebido), 0) AS receita, COALESCE(SUM(estornado), 0) AS estornos,
        COALESCE(SUM(recebido), 0) - COALESCE(SUM(estornado), 0) AS saldo`,
      outer: `g.*, CASE WHEN SUM(g.receita) OVER () > 0 THEN g.receita * 1.0 / SUM(g.receita) OVER () ELSE NULL END AS participacao, RANK() OVER (ORDER BY g.receita DESC) AS posicao,
        (SELECT COUNT(*) FROM enrollments e JOIN catalog_courses k ON k.version_id=e.version_id WHERE k.slug=g.slug) AS matriculas,
        (SELECT COUNT(DISTINCT a.user_id) FROM exam_attempts a WHERE a.slug=g.slug AND a.passed=1) AS concluintes,
        (SELECT COUNT(*) FROM course_reviews v WHERE v.slug=g.slug AND v.status='approved') AS avaliacoes,
        (SELECT ROUND(AVG(v.rating), 2) FROM course_reviews v WHERE v.slug=g.slug AND v.status='approved') AS nota_media` },
    id: 'id', sort: ['posicao', 'ASC', 0], dates: { pagamento: ['Pagamento', 'pago_em'], criacao: ['Criação do pedido', 'criado_em'] }, dateDefault: 'pagamento', nullDate: 'sempre',
    cols: [['posicao', 'Posição', 'i', 'Ranking', 'kd'], ['curso', 'Curso', 't', 'Curso', 'kd'], ['area', 'Área', 't', 'Curso', 'd'], ['nivel', 'Nível', 't', 'Curso', ''], ['itens', 'Itens vendidos', 'i', 'Vendas', 'd'],
      ['individuais', 'Vendas individuais', 'i', 'Vendas', 'd'], ['em_combos', 'Participações em combos', 'i', 'Vendas', 'd'], ['receita', 'Receita atribuída', 'm', 'Vendas', 'd'],
      ['estornos', 'Estornos', 'm', 'Vendas', 'd'], ['saldo', 'Saldo', 'm', 'Vendas', 'd'], ['participacao', 'Participação na receita', 'p', 'Vendas', 'd'],
      ['matriculas', 'Matrículas (situação atual)', 'i', 'Estudos', 'd'], ['concluintes', 'Concluintes (situação atual)', 'i', 'Estudos', 'd'],
      ['avaliacoes', 'Avaliações publicadas', 'i', 'Avaliações', 'd'], ['nota_media', 'Nota média das avaliações', 'n', 'Avaliações', 'd']],
    filters: { curso: courseFilter('slug'), area: areaFilter('area'), modalidade: { label: 'Modalidade', col: `CASE qtd WHEN 1 THEN 'Individual' WHEN 2 THEN 'Combo Duplo' WHEN 3 THEN 'Combo Triplo' END`, options: MODALITIES } },
    groupIndicators: [count('cursos', 'Cursos', 'COUNT(*)'), count('itens', 'Itens vendidos', 'SUM(itens)'), money('receita', 'Receita atribuída', 'SUM(receita)'), money('saldo', 'Saldo', 'SUM(saldo)', 'Não é lucro.')],
    criteria: ['Receita atribuída: soma da parcela do curso nos pedidos pagos do período. Participação = receita do curso ÷ receita de todos os cursos da seleção.',
      'Matrículas, concluintes e avaliações mostram a situação atual, sem o filtro de período. Taxa de conclusão = concluintes ÷ matrículas do curso.',
      'A posição considera todos os cursos do catálogo: o ranking da tela pode ser curto, a exportação traz os demais.']
  },

  // ---------- 06 | Pix e recuperação ----------
  pix: {
    report: '06', identity: true, noun: ['cobrança Pix', 'cobranças Pix'], title: 'Cobranças Pix', sheet: 'Pix', resource: 'vendas',
    purpose: 'Cada cobrança Pix, do pedido de reserva ao pagamento, à expiração ou ao cancelamento.',
    unit: 'Uma linha por cobrança Pix (uma por pedido).',
    sql: ctx => `SELECT x.*, CASE WHEN x.situacao='Pendente' AND x.vence_em > ${ctx.asOf} THEN 'Pix ainda válido' WHEN x.situacao='Pendente' THEN 'Vencido aguardando conciliação'
          WHEN x.tardio AND x.analise='Em análise' THEN 'Pagamento tardio em análise' ELSE '' END AS acao
      FROM (SELECT o.id AS id, o.reference AS cobranca, o.reference AS pedido, ${code('o.user_id')} AS aluno, o.user_id AS aluno_uid, ${COMPOSITION} AS composicao, ${modality(QTD)} AS modalidade,
        p.reserved_at AS reservado_em, CAST(p.issued_ms / 1000 AS INTEGER) AS emitido_em, CAST(p.expires_ms / 1000 AS INTEGER) AS vence_em, r.confirmed_at AS confirmado_em,
        o.amount_cents AS reservado, CASE WHEN ${PAID} THEN o.amount_cents ELSE 0 END AS recebido, o.provider AS provedor,
        CASE WHEN ${PAID} THEN 'Pago' WHEN o.status='pending' THEN 'Pendente' WHEN ${EXPIRED} THEN 'Expirado' ELSE 'Cancelado' END AS situacao,
        CASE WHEN ${PAID} THEN (r.confirmed_at - p.reserved_at) / 60.0 ELSE NULL END AS minutos,
        (o.status='cancelled' AND ${EXPIRED}) AS expirou, (o.status='cancelled' AND NOT ${EXPIRED}) AS cancelou,
        EXISTS(SELECT 1 FROM late_payments l WHERE l.order_id=o.id) AS tardio,
        CASE WHEN NOT EXISTS(SELECT 1 FROM late_payments l WHERE l.order_id=o.id) THEN '' WHEN (SELECT l.resolution FROM late_payments l WHERE l.order_id=o.id) IS NULL THEN 'Em análise'
          ELSE (SELECT CASE l.resolution WHEN 'estorno' THEN 'Devolução decidida' WHEN 'matricula' THEN 'Matrícula decidida' ELSE 'Outra decisão' END FROM late_payments l WHERE l.order_id=o.id) END AS analise,
        (o.status='cancelled' AND EXISTS(SELECT 1 FROM financial_orders o2 JOIN financial_receipts r2 ON r2.order_id=o2.id AND r2.provider=o2.provider JOIN pix_checkouts p2 ON p2.order_id=o2.id
          WHERE o2.user_id=o.user_id AND o2.status='confirmed' AND p2.reserved_at >= p.reserved_at AND o2.id<>o.id
            AND (o2.version_id=o.version_id OR EXISTS(SELECT 1 FROM order_items a JOIN order_items b ON b.version_id=a.version_id WHERE a.order_id=o.id AND b.order_id=o2.id)))) AS nova_compra
        ${ORDER_JOINS} WHERE p.order_id IS NOT NULL) x`,
    id: 'id', born: 'reservado_em', sort: ['vence_em', 'ASC', 0],
    dates: { reserva: ['Reserva (criação)', 'reservado_em'], vencimento: ['Vencimento', 'vence_em'], confirmacao: ['Confirmação', 'confirmado_em'] }, dateDefault: 'reserva',
    search: { codes: ['cobranca', 'aluno'], pii: ['nome', 'email'] },
    cols: [['cobranca', 'Cobrança', 't', 'Identificação', 'kd'], ['aluno', 'Matrícula do aluno', 't', 'Identificação', 'd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd'], ['modalidade', 'Modalidade', 't', 'Composição', 'd'], ['composicao', 'Curso ou composição', 't', 'Composição', 'd'],
      ['reservado_em', 'Reservado em', 'd', 'Datas', 'd'], ['emitido_em', 'Emitido em', 'd', 'Datas', ''], ['vence_em', 'Vencimento', 'd', 'Datas', 'd'], ['confirmado_em', 'Confirmado em', 'd', 'Datas', 'd'],
      ['reservado', 'Valor reservado', 'm', 'Valores', 'd'], ['recebido', 'Valor recebido', 'm', 'Valores', 'd'], ['provedor', 'Provedor', 't', 'Pagamento', ''], ['situacao', 'Situação', 't', 'Pagamento', 'd'],
      ['minutos', 'Minutos até o pagamento', 'n', 'Pagamento', 'd'], ['expirou', 'Expiração confirmada', 'b', 'Pagamento', 'd'], ['cancelou', 'Cancelamento manual', 'b', 'Pagamento', 'd'],
      ['tardio', 'Pagamento tardio', 'b', 'Pagamento', 'd'], ['analise', 'Situação da análise', 't', 'Pagamento', ''], ['nova_compra', 'Nova compra válida', 'b', 'Recuperação', 'd'], ['acao', 'Ação sugerida', 't', 'Recuperação', 'a']],
    filters: {
      situacao: { label: 'Situação', col: 'situacao', options: ['Pago', 'Pendente', 'Expirado', 'Cancelado'], common: true },
      valido: { label: 'Ainda válido (sem confirmação)', col: `(situacao='Pendente' AND acao='Pix ainda válido')`, bool: true },
      minutos: { label: 'Minutos até o pagamento', col: 'minutos', range: 'i' }, tardio: { label: 'Pagamento tardio', col: 'tardio', bool: true },
      nova_compra: { label: 'Com nova compra válida', col: 'nova_compra', bool: true }, modalidade: { label: 'Modalidade', col: 'modalidade', options: MODALITIES }
    },
    indicators: [count('cobrancas', 'Cobranças Pix', 'COUNT(*)'), ratio('conversao', 'Conversão Pix', "SUM(situacao='Pago')", 'COUNT(*)', 'Reservas com confirmação válida ÷ reservas Pix da seleção.'),
      ratio('expiracao', 'Taxa de expiração', 'SUM(expirou)', 'COUNT(*)', 'Reservas com expiração comprovada ÷ reservas Pix. Cancelamento manual fica separado.'),
      count('cancelamentos', 'Cancelamentos manuais', 'SUM(cancelou)'), ratio('tempo', 'Tempo médio para pagar (min)', 'SUM(minutos)', "SUM(situacao='Pago')", 'Entre as cobranças pagas.', 'n'),
      count('validos', 'Pix ainda válidos', "SUM(acao='Pix ainda válido')"), money('recebido', 'Recebido', 'SUM(recebido)')],
    criteria: ['Conversão Pix = cobranças pagas ÷ cobranças da mesma seleção. Se a seleção já estiver restrita a pagas, a taxa vale 100% por construção.',
      'Nova compra válida: depois de uma cobrança cancelada ou expirada, existe outro pedido pago do mesmo aluno com pelo menos um dos mesmos cursos. Isso não comprova que uma mensagem causou a venda.',
      'O arquivo não traz o conteúdo do QR Code nem o Pix Copia e Cola.']
  },
  recuperacao: {
    report: '06', identity: true, noun: ['Pix expirado', 'Pix expirados'], title: 'Pix expirados por aluno e curso', sheet: 'Recuperação', resource: 'vendas',
    purpose: 'Última expiração de cada aluno em cada curso, com a situação de nova compra, matrícula e contato.',
    unit: 'Uma linha por par aluno e curso (versão), contando a última expiração.',
    sql: () => `SELECT x.user_id || ':' || x.version_id AS id, ${code('x.user_id')} AS aluno, x.user_id AS aluno_uid, COALESCE(k.title, 'Curso sem cadastro no catálogo') AS curso, k.slug AS slug, CAST(x.expired_ms / 1000 AS INTEGER) AS expirou_em,
        x.recovered AS recuperado, EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=x.user_id AND e.version_id=x.version_id) AS matriculado,
        COALESCE((SELECT c.blocked FROM comm_contacts c WHERE c.user_id=x.user_id), 0) AS bloqueado,
        CASE WHEN x.recovered OR EXISTS(SELECT 1 FROM enrollments e WHERE e.user_id=x.user_id AND e.version_id=x.version_id) THEN 'Sem ação: já comprou ou está matriculado'
          WHEN COALESCE((SELECT c.blocked FROM comm_contacts c WHERE c.user_id=x.user_id), 0) THEN 'Contato bloqueado' ELSE 'Elegível para contato' END AS contato
      FROM crm_expirations x LEFT JOIN catalog_courses k ON k.version_id=x.version_id`,
    id: 'id', sort: ['expirou_em', 'DESC', 0], dates: { expiracao: ['Última expiração', 'expirou_em'] }, dateDefault: 'expiracao', search: { codes: ['aluno'], pii: ['nome', 'email'] },
    cols: [['aluno', 'Matrícula do aluno', 't', 'Identificação', 'kd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd'], ['curso', 'Curso', 't', 'Curso', 'kd'], ['expirou_em', 'Última expiração', 'd', 'Datas', 'd'], ['recuperado', 'Nova compra confirmada', 'b', 'Recuperação', 'd'],
      ['matriculado', 'Matrícula no curso', 'b', 'Recuperação', 'd'], ['bloqueado', 'Contato bloqueado', 'b', 'Contato', 'd'], ['contato', 'Elegibilidade de contato', 't', 'Contato', 'da']],
    filters: { curso: courseFilter('slug'), recuperado: { label: 'Nova compra confirmada', col: 'recuperado', bool: true, common: true }, matriculado: { label: 'Matrícula no curso', col: 'matriculado', bool: true },
      contato: { label: 'Elegibilidade de contato', col: 'contato', options: ['Elegível para contato', 'Contato bloqueado', 'Sem ação: já comprou ou está matriculado'], common: true } },
    indicators: [count('pares', 'Pares aluno e curso', 'COUNT(*)'), count('recuperados', 'Com nova compra', 'SUM(recuperado)'), count('elegiveis', 'Elegíveis para contato', "SUM(contato='Elegível para contato')"),
      ratio('recuperacao', 'Taxa de recuperação', 'SUM(recuperado)', 'COUNT(*)', 'Pares com nova compra confirmada ÷ pares com expiração.')],
    criteria: ['Cada par aluno e curso conta uma vez, pela última expiração. A nova compra precisa ser do mesmo curso.', 'A elegibilidade respeita o bloqueio de contato registrado; o relatório não dispara mensagens.']
  },

  // ---------- 07 | Conciliação financeira e estornos ----------
  movimentos: {
    report: '07', noun: ['movimentação', 'movimentações'], title: 'Movimentações financeiras', sheet: 'Movimentações', resource: 'vendas',
    purpose: 'Recebimentos e estornos efetivados, cada um na própria data, para o fechamento financeiro.',
    unit: 'Uma linha por evento financeiro: um recebimento ou um estorno.',
    reading: 'Movimentações do período: cada recebimento e cada devolução entram na data própria. Um estorno de dezembro sobre uma venda de novembro fica em dezembro.',
    sql: () => `SELECT e.*, CASE WHEN e.divergencia <> '' THEN 'Divergente' ELSE 'Conciliado' END AS conciliacao FROM (
        SELECT 'R-' || o.id AS id, 'REC-' || o.reference AS evento, o.reference AS pedido, 'Recebimento' AS tipo, r.confirmed_at AS efetivado_em, date(r.confirmed_at - 10800, 'unixepoch') AS dia,
          CASE WHEN o.provider LIKE 'pix%' THEN 'Pix' ELSE o.provider END AS metodo, o.provider AS provedor, ${modality(QTD)} AS modalidade, o.amount_cents AS entrada, 0 AS devolucao, o.amount_cents AS movimento,
          CASE WHEN EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id) AND (SELECT SUM(i.paid_cents) FROM order_items i WHERE i.order_id=o.id) <> o.amount_cents THEN 'Itens não fecham com o pedido' ELSE '' END AS divergencia
        ${ORDER_JOINS} WHERE ${PAID}
        UNION ALL
        SELECT 'E-' || f.id, 'EST-' || o.reference || '-' || substr(f.id, 1, 4), o.reference, CASE WHEN ${REFUNDED} >= o.amount_cents THEN 'Estorno integral' ELSE 'Estorno parcial' END, f.created_at,
          date(f.created_at - 10800, 'unixepoch'), CASE WHEN o.provider LIKE 'pix%' THEN 'Pix' ELSE o.provider END, o.provider, ${modality(QTD)}, 0, f.amount_cents, -f.amount_cents,
          CASE WHEN ${REFUNDED} > o.amount_cents THEN 'Devolução maior que o recebido' WHEN r.order_id IS NULL THEN 'Estorno sem recebimento' ELSE '' END
        FROM financial_refunds f JOIN financial_orders o ON o.id=f.order_id LEFT JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider LEFT JOIN order_combos k ON k.order_id=o.id) e`,
    id: 'id', born: 'efetivado_em', sort: ['efetivado_em', 'ASC', 0], dates: { movimento: ['Data do movimento', 'efetivado_em'] }, dateDefault: 'movimento', search: { codes: ['pedido', 'evento'], pii: [] },
    cols: [['evento', 'Evento', 't', 'Identificação', 'kd'], ['pedido', 'Pedido', 't', 'Identificação', 'kd'], ['tipo', 'Tipo de movimento', 't', 'Movimento', 'd'], ['efetivado_em', 'Efetivado em', 'd', 'Movimento', 'd'],
      ['dia', 'Dia', 'D', 'Movimento', ''], ['metodo', 'Forma de pagamento', 't', 'Movimento', 'd'], ['provedor', 'Provedor', 't', 'Movimento', 'd'], ['modalidade', 'Modalidade', 't', 'Movimento', 'd'],
      ['entrada', 'Entrada', 'm', 'Valores', 'd'], ['devolucao', 'Devolução', 'm', 'Valores', 'd'], ['movimento', 'Movimento com sinal', 'm', 'Valores', 'd'],
      ['conciliacao', 'Situação da conciliação', 't', 'Conciliação', 'd'], ['divergencia', 'Divergência identificada', 't', 'Conciliação', 'da']],
    filters: { tipo: { label: 'Tipo de movimento', col: 'tipo', options: ['Recebimento', 'Estorno parcial', 'Estorno integral'], common: true }, provedor: { label: 'Provedor', col: 'provedor', source: 'provedores', common: true },
      conciliacao: { label: 'Situação da conciliação', col: 'conciliacao', options: ['Conciliado', 'Divergente'] }, valor: { label: 'Valor do movimento (R$)', col: 'ABS(movimento)', range: 'm' },
      modalidade: { label: 'Modalidade', col: 'modalidade', options: MODALITIES } },
    indicators: [money('recebido', 'Total recebido', 'SUM(entrada)'), money('devolvido', 'Devoluções', 'SUM(devolucao)'), money('saldo', 'Saldo após estornos', 'SUM(movimento)', 'Recebimentos menos devoluções efetivadas. Não é lucro.'),
      count('parciais', 'Devoluções parciais', "SUM(tipo='Estorno parcial')"), count('integrais', 'Devoluções integrais', "SUM(tipo='Estorno integral')"),
      count('divergentes', 'Pedidos com divergência', "COUNT(DISTINCT CASE WHEN conciliacao='Divergente' THEN pedido END)")],
    breakdowns: [{ key: 'dia', title: 'Por dia e provedor', by: `dia || ' · ' || provedor`, label: 'Dia e provedor', order: 'MIN(efetivado_em)',
      measures: [['entradas', 'Recebido', 'm', 'SUM(entrada)'], ['devolucoes', 'Devolvido', 'm', 'SUM(devolucao)'], ['saldo', 'Saldo', 'm', 'SUM(movimento)']] }],
    criteria: ['Cada movimento entra na data em que foi efetivado. Solicitações de estorno em análise ficam na tabela de pendências e não abatem o saldo.',
      'Divergência: itens que não fecham com o valor do pedido, devolução maior que o recebido ou estorno sem recebimento registrado.'],
    missing: ['Taxas do provedor (não há registro de taxas na base).']
  },
  estornos_pendentes: {
    report: '07', identity: true, noun: ['solicitação de estorno', 'solicitações de estorno'], title: 'Solicitações de estorno em análise', sheet: 'Estornos em análise', resource: 'vendas',
    purpose: 'Pedidos de estorno ainda não efetivados. Não abatem o saldo.',
    unit: 'Uma linha por solicitação de estorno em análise.',
    sql: ctx => `SELECT q.id AS id, o.reference AS pedido, ${code('o.user_id')} AS aluno, o.user_id AS aluno_uid, q.created_at AS solicitado_em, CAST((${ctx.asOf} - q.created_at) / 86400 AS INTEGER) AS dias, o.amount_cents AS valor_pedido,
        'Estorno em análise' AS acao FROM refund_requests q JOIN financial_orders o ON o.id=q.order_id WHERE q.status='requested'`,
    id: 'id', born: 'solicitado_em', sort: ['solicitado_em', 'ASC', 0], dates: { solicitacao: ['Solicitação', 'solicitado_em'] }, dateDefault: 'solicitacao', search: { codes: ['pedido', 'aluno'], pii: ['nome', 'email'] },
    cols: [['pedido', 'Pedido', 't', 'Identificação', 'kd'], ['aluno', 'Matrícula do aluno', 't', 'Identificação', 'd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd'], ['solicitado_em', 'Solicitado em', 'd', 'Datas', 'd'], ['dias', 'Dias em análise', 'i', 'Datas', 'd'],
      ['valor_pedido', 'Valor do pedido', 'm', 'Valores', 'd'], ['acao', 'Ação sugerida', 't', 'Valores', 'da']],
    filters: {}, indicators: [count('solicitacoes', 'Solicitações em análise', 'COUNT(*)'), money('valor', 'Valor dos pedidos', 'SUM(valor_pedido)', 'Valor dos pedidos em análise; não é devolução efetivada.')],
    criteria: ['Só entram solicitações ainda sem decisão. O texto do motivo não é exportado.']
  },

  // ---------- 08 | Combos e cupons ----------
  ...Object.fromEntries([
    ['combos_modalidade', 'Vendas por modalidade', 'Modalidades', 'modalidade', 'Modalidade', 'Uma linha por modalidade (Individual, Combo Duplo ou Combo Triplo).', 'MIN(qtd)'],
    ['combos_composicao', 'Vendas por combinação de cursos', 'Combinações', 'composicao', 'Combinação de cursos', 'Uma linha por combinação de cursos, em qualquer ordem.', null],
    ['combos_cupom', 'Vendas por cupom', 'Cupons', 'cupom', 'Cupom', 'Uma linha por cupom usado em pedidos pagos.', null]
  ].map(([key, title, sheet, by, label, unit]) => [key, {
    report: '08', title, sheet, resource: 'vendas', unit,
    noun: { combos_modalidade: ['modalidade', 'modalidades'], combos_composicao: ['combinação', 'combinações'], combos_cupom: ['cupom', 'cupons'] }[key],
    purpose: 'Pedidos pagos agrupados, com cursos vendidos, descontos, recebimentos, devoluções, saldo, ticket e participação.',
    reading: 'Pedidos pagos, com os valores registrados na compra, mesmo que o catálogo tenha mudado depois.',
    sql: () => `SELECT * FROM (${ORDERS}) WHERE situacao='Pago'${by === 'cupom' ? ' AND cupom IS NOT NULL' : ''}`,
    group: { by, select: `${by} AS id, ${by} AS grupo, COUNT(*) AS pedidos, SUM(qtd) AS cursos, SUM(qtd) * 1.0 / COUNT(*) AS media_cursos, SUM(tabela) AS tabela, SUM(desc_combo) AS economia_combo,
        SUM(desc_cupom) AS desc_cupom, SUM(recebido) AS recebido, SUM(estornado) AS estornado, SUM(recebido) - SUM(estornado) AS saldo, SUM(recebido) * 1.0 / COUNT(*) AS ticket`,
      outer: `g.*, g.pedidos * 1.0 / SUM(g.pedidos) OVER () AS participacao` },
    id: 'id', sort: ['recebido', 'DESC', 0], dates: { pagamento: ['Pagamento', 'pago_em'], criacao: ['Criação do pedido', 'criado_em'] }, dateDefault: 'pagamento',
    cols: [['grupo', label, 't', 'Grupo', 'kd'], ['pedidos', 'Pedidos pagos', 'i', 'Vendas', 'd'], ['cursos', 'Cursos vendidos', 'i', 'Vendas', 'd'], ['media_cursos', 'Cursos por pedido', 'n', 'Vendas', 'd'],
      ['tabela', 'Preço antes dos descontos', 'm', 'Valores', 'd'], ['economia_combo', 'Economia de combo', 'm', 'Valores', 'd'], ['desc_cupom', 'Desconto de cupom', 'm', 'Valores', 'd'],
      ['recebido', 'Recebimentos', 'm', 'Valores', 'd'], ['estornado', 'Devoluções', 'm', 'Valores', 'd'], ['saldo', 'Saldo', 'm', 'Valores', 'd'], ['ticket', 'Ticket médio', 'm', 'Valores', 'd'],
      ['participacao', 'Participação nas vendas', 'p', 'Vendas', 'd']],
    filters: { modalidade: { label: 'Modalidade', col: 'modalidade', options: MODALITIES, common: true },
      curso: { label: 'Pedidos que contêm o curso', source: 'cursos', common: true, exists: `EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=base.id AND i.slug IN (@))` },
      cupom: { label: 'Cupom', col: 'cupom', source: 'cupons' } },
    groupIndicators: [count('grupos', 'Grupos', 'COUNT(*)'), count('pedidos', 'Pedidos pagos', 'SUM(pedidos)'), count('cursos', 'Cursos vendidos', 'SUM(cursos)'), money('recebido', 'Recebimentos', 'SUM(recebido)'),
      money('saldo', 'Saldo após estornos', 'SUM(saldo)', 'Não é lucro.'), ratio('ticket', 'Ticket médio', 'SUM(recebido)', 'SUM(pedidos)', 'Recebimentos ÷ pedidos pagos.', 'm')],
    criteria: ['Só pedidos pagos entram nos grupos. A mesma combinação de cursos conta junto, em qualquer ordem.', 'Participação = pedidos pagos do grupo ÷ pedidos pagos da seleção.',
      'Economia de combo e desconto de cupom são os registrados na compra; nenhum desconto é deduzido duas vezes.']
  }])),

  // ---------- 09 | Avaliações acadêmicas ----------
  tentativas: {
    report: '09', identity: true, noun: ['tentativa', 'tentativas'], title: 'Avaliações acadêmicas', sheet: 'Tentativas', resource: 'avaliacoes',
    purpose: 'Cada tentativa de avaliação, com nota, mínimo exigido na data e resultado.',
    unit: 'Uma linha por tentativa. Três tentativas do mesmo aluno são três linhas, não três alunos.',
    sql: () => `SELECT a.id AS id, a.user_id || ':' || a.slug AS par, ${code('a.user_id')} AS aluno, a.user_id AS aluno_uid,
        (SELECT ${enrollmentCode('e.id')} FROM enrollments e JOIN catalog_courses k ON k.version_id=e.version_id WHERE e.user_id=a.user_id AND k.slug=a.slug LIMIT 1) AS matricula,
        a.slug AS slug, COALESCE((SELECT k.title FROM catalog_courses k WHERE k.slug=a.slug), a.slug) AS curso, a.content_version AS versao, 'Avaliação final' AS tipo,
        ROW_NUMBER() OVER (PARTITION BY a.user_id, a.slug ORDER BY a.created_at, a.id) AS numero, a.created_at AS data, json_array_length(a.answers_json) AS questoes, a.correct AS acertos,
        a.percent / 10.0 AS nota, '0 a 10' AS escala, a.pass_percent / 10.0 AS nota_minima, a.passed AS aprovado,
        (ROW_NUMBER() OVER (PARTITION BY a.user_id, a.slug ORDER BY a.created_at, a.id) > 1) AS recuperacao
      FROM exam_attempts a`,
    id: 'id', born: 'data', sort: ['data', 'DESC', 0], dates: { data: ['Data da tentativa', 'data'] }, dateDefault: 'data', search: { codes: ['aluno', 'matricula'], pii: ['nome', 'email'] },
    cols: [['aluno', 'Matrícula do aluno', 't', 'Identificação', 'kd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd'], ['matricula', 'Matrícula', 't', 'Identificação', 'd'], ['curso', 'Curso', 't', 'Curso', 'd'], ['versao', 'Versão do conteúdo', 'i', 'Curso', 'd'],
      ['tipo', 'Tipo de avaliação', 't', 'Tentativa', 'd'], ['numero', 'Tentativa nº', 'i', 'Tentativa', 'd'], ['data', 'Data', 'd', 'Tentativa', 'd'], ['questoes', 'Questões', 'i', 'Resultado', 'd'],
      ['acertos', 'Acertos', 'i', 'Resultado', 'd'], ['nota', 'Nota', 'n', 'Resultado', 'd'], ['escala', 'Escala', 't', 'Resultado', ''], ['nota_minima', 'Nota mínima na tentativa', 'n', 'Resultado', 'd'],
      ['aprovado', 'Aprovado', 'b', 'Resultado', 'd'], ['recuperacao', 'Nova tentativa', 'b', 'Resultado', 'd']],
    filters: { curso: courseFilter('slug'), aprovado: { label: 'Aprovado', col: 'aprovado', bool: true, common: true }, numero: { label: 'Tentativa nº', col: 'numero', range: 'i' },
      recuperacao: { label: 'Nova tentativa', col: 'recuperacao', bool: true }, nota: { label: 'Nota (0 a 10)', col: 'nota', range: 'i' } },
    indicators: [count('tentativas', 'Tentativas', 'COUNT(*)'), count('pares', 'Alunos em cursos (pares distintos)', 'COUNT(DISTINCT par)'), ratio('media', 'Nota média', 'SUM(nota)', 'COUNT(*)', 'Média das notas das tentativas da seleção.', 'n'),
      ratio('primeira', 'Aprovação na primeira tentativa', 'COUNT(DISTINCT CASE WHEN numero = 1 AND aprovado THEN par END)', 'COUNT(DISTINCT CASE WHEN numero = 1 THEN par END)', 'Pares aprovados na 1ª tentativa ÷ pares com 1ª tentativa na seleção.'),
      ratio('aprovacao', 'Aprovação por matrícula', 'COUNT(DISTINCT CASE WHEN aprovado THEN par END)', 'COUNT(DISTINCT par)', 'Pares com alguma aprovação ÷ pares com tentativa.'),
      ratio('ate_aprovar', 'Tentativas médias até aprovar', 'SUM(CASE WHEN aprovado THEN numero END)', 'SUM(aprovado)', 'Número da tentativa aprovada, em média.', 'n')],
    criteria: ['Nota mínima: a vigente no momento da tentativa (guardada com a tentativa). Gabaritos e respostas individuais não são exportados.',
      'As taxas contam cada aluno em cada curso uma única vez.'],
    missing: ['Ciclos de estudo: o modelo atual registra tentativas da avaliação final (até três a cada 24 horas), sem ciclos.']
  },

  // ---------- 10 | Certificados ----------
  cert_fila: {
    report: '10', identity: true, noun: ['certificado pendente', 'certificados pendentes'], title: 'Fila de emissão de certificados', sheet: 'Fila de emissão', resource: 'certificados',
    purpose: 'Alunos aprovados que ainda não têm certificado vigente, com o que falta para emitir.',
    unit: 'Uma linha por aluno aprovado em um curso, sem certificado vigente.',
    needsLessons: true,
    sql: ctx => `SELECT q.*, CASE WHEN q.pendencia='' THEN 'Apto' ELSE 'Com requisitos em aberto' END AS elegibilidade, CAST((${ctx.asOf} - q.aprovado_em) / 86400 AS INTEGER) AS dias,
        CASE WHEN q.pendencia='' THEN 'Certificado pendente' ELSE '' END AS acao
      FROM (SELECT a.user_id || ':' || a.slug AS id, ${code('a.user_id')} AS aluno, a.user_id AS aluno_uid, a.slug AS slug, COALESCE(k.title, a.slug) AS curso, k.hours AS carga_horaria, MIN(a.created_at) AS aprovado_em,
        MAX(a.percent) / 10.0 AS nota,
        TRIM(CASE WHEN (SELECT COUNT(*) FROM learning_lessons x WHERE x.user_id=a.user_id AND x.slug=a.slug) < COALESCE((SELECT lt.total FROM lesson_totals lt WHERE lt.slug=a.slug), 0) THEN 'Carga incompleta. ' ELSE '' END ||
          CASE WHEN c.display_name IS NULL OR instr(trim(c.display_name), ' ') = 0 OR p.cpf IS NULL THEN 'Dados do aluno. ' ELSE '' END) AS pendencia
        FROM exam_attempts a LEFT JOIN catalog_courses k ON k.slug=a.slug LEFT JOIN account_credentials c ON c.user_id=a.user_id LEFT JOIN student_profiles p ON p.user_id=a.user_id
        WHERE a.passed=1 AND NOT EXISTS(SELECT 1 FROM course_certificates x WHERE x.user_id=a.user_id AND x.slug=a.slug AND x.revoked_at IS NULL) GROUP BY a.user_id, a.slug) q`,
    id: 'id', born: 'aprovado_em', sort: ['aprovado_em', 'ASC', 0], dates: { aprovacao: ['Aprovação (conclusão)', 'aprovado_em'] }, dateDefault: 'aprovacao', search: { codes: ['aluno'], pii: ['nome', 'email'] },
    cols: [['aluno', 'Matrícula do aluno', 't', 'Identificação', 'kd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd'], ['curso', 'Curso', 't', 'Curso', 'kd'], ['carga_horaria', 'Carga horária (h)', 'i', 'Curso', 'd'], ['aprovado_em', 'Aprovado em', 'd', 'Conclusão', 'd'],
      ['nota', 'Nota', 'n', 'Conclusão', 'd'], ['elegibilidade', 'Elegibilidade', 't', 'Emissão', 'd'], ['pendencia', 'Pendência', 't', 'Emissão', 'd'], ['dias', 'Dias desde a aprovação', 'i', 'Emissão', 'd'],
      ['acao', 'Ação sugerida', 't', 'Emissão', 'da']],
    filters: { curso: courseFilter('slug'), elegibilidade: { label: 'Elegibilidade', col: 'elegibilidade', options: ['Apto', 'Com requisitos em aberto'], common: true } },
    indicators: [count('fila', 'Na fila', 'COUNT(*)'), count('aptos', 'Aptos aguardando emissão', "SUM(elegibilidade='Apto')"), count('abertos', 'Com requisitos em aberto', "SUM(elegibilidade<>'Apto')")],
    criteria: ['Apto: aprovado na avaliação final, com todas as aulas concluídas e nome completo e CPF informados.', 'O CPF não é exportado.']
  },
  cert_hist: {
    report: '10', identity: true, noun: ['certificado', 'certificados'], title: 'Histórico de certificados', sheet: 'Certificados', resource: 'certificados',
    purpose: 'Cada certificado emitido, com situação, revogação e reemissão vinculada.',
    unit: 'Uma linha por documento emitido. Uma reemissão aumenta o histórico sem aumentar as matrículas certificadas.',
    sql: () => `SELECT k.id AS id, k.code AS codigo, ${code('k.user_id')} AS aluno, k.user_id AS aluno_uid, k.slug AS slug, k.course_title AS curso, k.hours AS carga_horaria, k.completed_at AS concluido_em, k.issued_at AS emitido_em,
        CASE WHEN k.revoked_at IS NULL THEN 'Vigente' ELSE 'Revogado' END AS situacao, k.revoked_at AS revogado_em, (SELECT x.code FROM course_certificates x WHERE x.id=k.replaces) AS reemissao_de,
        (k.replaces IS NOT NULL) AS reemissao, CAST((k.issued_at - k.completed_at) / 86400.0 AS REAL) AS dias_ate_emissao, k.user_id || ':' || k.slug AS par FROM course_certificates k`,
    id: 'id', born: 'emitido_em', sort: ['emitido_em', 'DESC', 0], dates: { emissao: ['Emissão', 'emitido_em'], conclusao: ['Conclusão', 'concluido_em'], revogacao: ['Revogação', 'revogado_em'] }, dateDefault: 'emissao',
    search: { codes: ['codigo', 'aluno'], pii: ['nome', 'email'] },
    cols: [['codigo', 'Código do certificado', 't', 'Identificação', 'kd'], ['aluno', 'Matrícula do aluno', 't', 'Identificação', 'd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd'], ['curso', 'Curso', 't', 'Curso', 'd'], ['carga_horaria', 'Carga horária (h)', 'i', 'Curso', 'd'],
      ['concluido_em', 'Conclusão', 'd', 'Datas', 'd'], ['emitido_em', 'Emissão', 'd', 'Datas', 'd'], ['dias_ate_emissao', 'Dias entre conclusão e emissão', 'n', 'Datas', 'd'], ['situacao', 'Situação', 't', 'Situação', 'd'],
      ['revogado_em', 'Revogado em', 'd', 'Situação', 'd'], ['reemissao', 'É reemissão', 'b', 'Situação', 'd'], ['reemissao_de', 'Reemissão do certificado', 't', 'Situação', 'd']],
    filters: { curso: courseFilter('slug'), situacao: { label: 'Situação', col: 'situacao', options: ['Vigente', 'Revogado'], common: true }, reemissao: { label: 'É reemissão', col: 'reemissao', bool: true } },
    indicators: [count('documentos', 'Documentos emitidos', 'COUNT(*)'), count('vigentes', 'Vigentes', "SUM(situacao='Vigente')"), count('revogados', 'Revogados', "SUM(situacao='Revogado')"),
      count('certificadas', 'Matrículas certificadas', 'COUNT(DISTINCT par)', 'Alunos em cursos distintos; a reemissão não aumenta este número.'),
      ratio('prazo', 'Tempo médio entre conclusão e emissão (dias)', 'SUM(dias_ate_emissao)', 'COUNT(*)', 'Média dos documentos da seleção.', 'n')],
    criteria: ['Situação e revogação mostram o estado atual do documento. O arquivo PDF e o CPF não são exportados.']
  },

  // ---------- 11 | Funil de inscrição ----------
  funil: {
    report: '11', noun: ['linha do funil', 'linhas do funil'], title: 'Funil de inscrição', sheet: 'Funil', resource: 'vendas',
    purpose: 'Contagens diárias de visualizações, cliques de inscrição, carrinho e checkout por curso.',
    unit: 'Uma linha por data, ambiente e curso, no nível dos eventos coletados.',
    sql: () => `SELECT f.day || ':' || f.env || ':' || f.slug AS id, f.day AS dia, CAST(strftime('%s', f.day) AS INTEGER) + 10800 AS ts, f.env AS ambiente, f.slug AS slug, COALESCE(k.title, f.slug) AS curso, k.category AS area,
        SUM(CASE WHEN f.event='view' THEN f.n ELSE 0 END) AS visualizacoes, SUM(CASE WHEN f.event='enroll_click' THEN f.n ELSE 0 END) AS cliques,
        SUM(CASE WHEN f.event='cart_add' THEN f.n ELSE 0 END) AS carrinho, SUM(CASE WHEN f.event='cart_remove' THEN f.n ELSE 0 END) AS retiradas,
        SUM(CASE WHEN f.event='checkout_view' THEN f.n ELSE 0 END) AS checkouts, SUM(CASE WHEN f.event='combo_view' THEN f.n ELSE 0 END) AS combos
      FROM funnel_daily f LEFT JOIN catalog_courses k ON k.slug=f.slug GROUP BY f.day, f.env, f.slug`,
    id: 'id', sort: ['dia', 'DESC', "''"], dates: { dia: ['Data do evento', 'ts'] }, dateDefault: 'dia',
    cols: [['dia', 'Data', 'D', 'Identificação', 'kd'], ['ambiente', 'Ambiente', 't', 'Identificação', 'kd'], ['curso', 'Curso', 't', 'Curso', 'kd'], ['area', 'Área', 't', 'Curso', 'd'],
      ['visualizacoes', 'Visualizações', 'i', 'Etapas', 'd'], ['cliques', 'Cliques em Comprar', 'i', 'Etapas', 'd'], ['carrinho', 'Inclusões no carrinho', 'i', 'Etapas', 'd'],
      ['retiradas', 'Retiradas do carrinho', 'i', 'Etapas', 'd'], ['checkouts', 'Aberturas de checkout', 'i', 'Etapas', 'd'], ['combos', 'Visualizações de combo', 'i', 'Etapas', '']],
    filters: { curso: courseFilter('slug'), area: areaFilter('area'), ambiente: { label: 'Ambiente', col: 'ambiente', source: 'ambientes' } },
    indicators: [count('views', 'Visualizações', 'SUM(visualizacoes)'), count('cliques', 'Cliques em Comprar', 'SUM(cliques)'),
      ratio('clique', 'Cliques por visualização', 'SUM(cliques)', 'SUM(visualizacoes)', 'Cliques em Comprar ÷ visualizações da página do curso.'),
      ratio('checkout', 'Checkouts por clique', 'SUM(checkouts)', 'SUM(cliques)', 'Aberturas de checkout ÷ cliques em Comprar.')],
    criteria: ['Os eventos são contagens agregadas por dia, ambiente e curso: não identificam visitantes únicos e não formam trajetórias individuais.',
      'Reservas, pagamentos e expirações por curso estão nos relatórios de Pix e de Itens vendidos, que usam os pedidos reais.', 'Os ambientes ficam separados na coluna Ambiente.'],
    missing: ['Visitantes únicos e trajetórias individuais (a coleta é agregada, sem identificador).', 'Reservas, pagamentos, expirações, matrículas e uso de cupom como eventos do funil (não são coletados nessa contagem).']
  },

  // ---------- 12 | CRM e comunicação ----------
  crm_contatos: {
    report: '12', noun: ['contato', 'contatos'], title: 'CRM: contatos', sheet: 'Contatos', resource: 'atendimento',
    purpose: 'Situação de relacionamento de cada contato: interesse, cliques, leitura, resposta, compra, bloqueio e preferência.',
    unit: 'Uma linha por contato (aluno cadastrado).',
    sql: () => `SELECT s.user_id AS id, ${code('s.user_id')} AS contato, s.registered_at AS cadastro,
        CASE WHEN s.completed > 0 THEN 'Concluinte' WHEN s.enrollments > 0 THEN 'Aluno matriculado' WHEN s.purchases > 0 THEN 'Comprador' WHEN s.abandoned THEN 'Pix expirado sem nova compra'
          WHEN s.interested THEN 'Interesse sem compra' ELSE 'Cadastro' END AS etapa,
        s.interested AS interesse, (SELECT k.title FROM course_interest i JOIN catalog_courses k ON k.version_id=i.version_id WHERE i.user_id=s.user_id ORDER BY i.clicked_at DESC LIMIT 1) AS curso_interesse,
        (SELECT k.slug FROM course_interest i JOIN catalog_courses k ON k.version_id=i.version_id WHERE i.user_id=s.user_id ORDER BY i.clicked_at DESC LIMIT 1) AS slug,
        (SELECT MAX(i.clicked_at) FROM course_interest i WHERE i.user_id=s.user_id) AS ultimo_clique, s.clicks AS cliques, s.read_any AS leitura, s.replied AS respondeu, s.last_study AS ultima_interacao,
        (SELECT MAX(r.confirmed_at) FROM financial_orders o JOIN financial_receipts r ON r.order_id=o.id AND r.provider=o.provider WHERE o.user_id=s.user_id AND o.status='confirmed') AS ultima_compra,
        s.purchases AS compras, s.blocked AS bloqueado, s.invalid_address AS endereco_invalido,
        CASE WHEN s.support=1 AND s.learning=1 THEN 'Atendimento e estudos' WHEN s.support=1 THEN 'Só atendimento' WHEN s.learning=1 THEN 'Só estudos' ELSE 'Sem avisos' END AS preferencia,
        CASE WHEN s.blocked THEN 'Bloqueado' WHEN s.invalid_address THEN 'Endereço inválido' ELSE 'Elegível' END AS elegibilidade
      FROM crm_students s`,
    id: 'id', born: 'cadastro', sort: ['cadastro', 'DESC', 0], dates: { cadastro: ['Cadastro', 'cadastro'], clique: ['Último clique', 'ultimo_clique'], compra: ['Última compra', 'ultima_compra'] }, dateDefault: 'cadastro',
    nullDate: true, search: { codes: ['contato'], pii: [] },
    cols: [['contato', 'Código do contato', 't', 'Identificação', 'kd'], ['etapa', 'Etapa de relacionamento', 't', 'Relacionamento', 'd'], ['interesse', 'Interesse registrado sem compra', 'b', 'Relacionamento', 'd'],
      ['curso_interesse', 'Curso de interesse', 't', 'Relacionamento', 'd'], ['ultimo_clique', 'Último clique', 'd', 'Interações', 'd'], ['cliques', 'Cliques', 'i', 'Interações', ''],
      ['leitura', 'Leu alguma mensagem', 'b', 'Interações', 'd'], ['respondeu', 'Respondeu', 'b', 'Interações', 'd'], ['ultima_interacao', 'Última atividade de estudo', 'd', 'Interações', ''],
      ['ultima_compra', 'Última compra', 'd', 'Compras', 'd'], ['compras', 'Compras confirmadas', 'i', 'Compras', ''], ['cadastro', 'Cadastro', 'd', 'Relacionamento', ''],
      ['bloqueado', 'Bloqueio de contato', 'b', 'Contato', 'd'], ['endereco_invalido', 'Endereço inválido', 'b', 'Contato', 'd'], ['preferencia', 'Preferência de comunicação', 't', 'Contato', 'd'],
      ['elegibilidade', 'Elegibilidade', 't', 'Contato', 'da']],
    filters: { etapa: { label: 'Etapa de relacionamento', col: 'etapa', options: ['Cadastro', 'Interesse sem compra', 'Pix expirado sem nova compra', 'Comprador', 'Aluno matriculado', 'Concluinte'], common: true },
      curso: { ...courseFilter('slug'), label: 'Curso de interesse' }, interesse: { label: 'Interesse sem compra', col: 'interesse', bool: true, common: true }, comprou: { label: 'Tem compra', col: '(compras > 0)', bool: true },
      clicou: { label: 'Clicou em algum curso', col: '(cliques > 0)', bool: true }, respondeu: { label: 'Respondeu', col: 'respondeu', bool: true }, bloqueado: { label: 'Bloqueio de contato', col: 'bloqueado', bool: true },
      elegibilidade: { label: 'Elegibilidade', col: 'elegibilidade', options: ['Elegível', 'Bloqueado', 'Endereço inválido'] } },
    indicators: [count('contatos', 'Contatos distintos', 'COUNT(*)'), count('interesse', 'Interesse sem compra', 'SUM(interesse)'), count('cliques', 'Cliques', 'SUM(cliques)'), count('respostas', 'Responderam', 'SUM(respondeu)'),
      count('bloqueados', 'Bloqueados', 'SUM(bloqueado)'), count('invalidos', 'Endereço inválido', 'SUM(endereco_invalido)'), count('elegiveis', 'Elegíveis', "SUM(elegibilidade='Elegível')")],
    criteria: ['Interesse sem compra: o contato clicou em um curso e ainda não comprou nem está matriculado nessa versão.', 'Bloqueio e preferência ficam em colunas separadas. Contato bloqueado ou com endereço inválido nunca aparece como elegível.',
      'O arquivo não traz textos de mensagens nem serve como lista de disparo.'],
    missing: ['Entrega de e-mail por contato: a base separa simulação de envio e não registra confirmação de entrega pelo provedor para todos os casos.']
  },
  crm_conversas: {
    report: '12', noun: ['registro de comunicação', 'registros de comunicação'], title: 'CRM: conversas e avisos', sheet: 'Conversas', resource: 'atendimento',
    purpose: 'Eventos de comunicação por contato e tipo, separando envio, lembrete, resposta e bloqueio.',
    unit: 'Uma linha por contato e tipo de evento de comunicação.',
    sql: () => `SELECT e.user_id || ':' || e.kind AS id, ${code('e.user_id')} AS contato,
        CASE e.kind WHEN 'sent' THEN 'Mensagem sobre curso' WHEN 'reminder' THEN 'Lembrete' WHEN 'reply' THEN 'Resposta do contato' WHEN 'answer' THEN 'Resposta da equipe'
          WHEN 'support' THEN 'Preferência de atendimento' WHEN 'learning' THEN 'Preferência de estudos' WHEN 'block' THEN 'Bloqueio' WHEN 'allow' THEN 'Liberação de contato' ELSE e.kind END AS tipo,
        COUNT(*) AS eventos, MIN(e.created_at) AS primeiro, MAX(e.created_at) AS ultimo, SUM(e.recovery) AS recuperacao, MAX(e.invalid_address) AS endereco_invalido
      FROM comm_events e GROUP BY e.user_id, e.kind`,
    id: 'id', sort: ['ultimo', 'DESC', 0], dates: { ultimo: ['Último evento', 'ultimo'], primeiro: ['Primeiro evento', 'primeiro'] }, dateDefault: 'ultimo', search: { codes: ['contato'], pii: [] },
    cols: [['contato', 'Código do contato', 't', 'Identificação', 'kd'], ['tipo', 'Tipo de evento', 't', 'Evento', 'kd'], ['eventos', 'Eventos', 'i', 'Evento', 'd'], ['primeiro', 'Primeiro evento', 'd', 'Datas', 'd'],
      ['ultimo', 'Último evento', 'd', 'Datas', 'd'], ['recuperacao', 'Mensagens de recuperação', 'i', 'Evento', 'd'], ['endereco_invalido', 'Endereço inválido', 'b', 'Evento', 'd']],
    filters: { tipo: { label: 'Tipo de evento', col: 'tipo', options: ['Mensagem sobre curso', 'Lembrete', 'Resposta do contato', 'Resposta da equipe', 'Bloqueio', 'Liberação de contato', 'Preferência de atendimento', 'Preferência de estudos'], common: true } },
    indicators: [count('contatos', 'Contatos distintos', 'COUNT(DISTINCT contato)'), count('eventos', 'Eventos', 'SUM(eventos)'), count('respostas', 'Respostas de contatos', "SUM(CASE WHEN tipo='Resposta do contato' THEN eventos ELSE 0 END)"),
      count('bloqueios', 'Bloqueios', "SUM(CASE WHEN tipo='Bloqueio' THEN eventos ELSE 0 END)")],
    criteria: ['Os eventos registram o que a plataforma gravou. Uma simulação interna de envio não comprova entrega de e-mail.', 'Textos de mensagens não são exportados.']
  },

  // ---------- 13 | Atendimento ----------
  chamados: {
    report: '13', identity: true, noun: ['chamado', 'chamados'], title: 'Atendimento', sheet: 'Chamados', resource: 'atendimento',
    purpose: 'Cada protocolo com categoria, prioridade, responsável, prazos, espera e situação.',
    unit: 'Uma linha por protocolo.',
    sql: ctx => `SELECT t.*, CASE WHEN t.status_bruto='waiting_staff' AND t.inicio_espera IS NOT NULL THEN (${ctx.asOf} - t.inicio_espera) ELSE NULL END AS espera,
        (t.status_bruto='waiting_staff' AND t.prazo IS NOT NULL AND t.prazo <= ${ctx.asOf}) AS vencido,
        CASE WHEN t.status_bruto='waiting_staff' AND t.prazo IS NOT NULL AND t.prazo <= ${ctx.asOf} THEN 'Chamado vencido' ELSE '' END AS acao
      FROM (SELECT q.id AS id, COALESCE(q.protocol, 'AT-' || upper(substr(replace(q.id,'-',''),1,8))) AS protocolo, ${code('q.owner')} AS aluno, q.owner AS aluno_uid, COALESCE(q.category, 'Sem categoria') AS categoria,
        CASE COALESCE(m.priority, CASE WHEN q.high=1 THEN 'alta' ELSE 'normal' END) WHEN 'alta' THEN 'Alta' WHEN 'baixa' THEN 'Baixa' ELSE 'Normal' END AS prioridade,
        COALESCE((SELECT c.display_name FROM account_credentials c WHERE c.user_id=m.assignee_id), 'Sem responsável') AS responsavel,
        q.opened AS aberto_em, q.responded AS primeira_resposta, q.updated AS ultima_interacao, q.since AS inicio_espera, q.due_at AS prazo, q.status AS status_bruto,
        CASE q.status WHEN 'waiting_staff' THEN 'Aguardando a equipe' WHEN 'answered' THEN 'Respondido' WHEN 'closed' THEN 'Encerrado' ELSE q.status END AS situacao,
        m.resolved_at AS resolvido_em, CASE WHEN q.responded IS NOT NULL THEN q.responded - q.opened ELSE NULL END AS tempo_primeira, CASE WHEN m.resolved_at IS NOT NULL THEN m.resolved_at - q.opened ELSE NULL END AS tempo_resolucao,
        (q.status='closed' AND q.responded IS NULL) AS encerrado_sem_resposta,
        (SELECT o.reference FROM financial_orders o WHERE o.id=m.order_id) AS pedido, CASE WHEN m.enrollment_id IS NULL THEN NULL ELSE ${enrollmentCode('m.enrollment_id')} END AS matricula
      FROM service_cases q LEFT JOIN support_meta m ON m.ticket_id=q.id) t`,
    id: 'id', born: 'aberto_em', sort: ['aberto_em', 'DESC', 0], dates: { abertura: ['Abertura do chamado', 'aberto_em'], interacao: ['Última interação', 'ultima_interacao'], resolucao: ['Resolução', 'resolvido_em'] }, dateDefault: 'abertura',
    search: { codes: ['protocolo', 'aluno', 'pedido'], pii: ['nome', 'email'] },
    cols: [['protocolo', 'Protocolo', 't', 'Identificação', 'kd'], ['aluno', 'Matrícula do aluno', 't', 'Identificação', 'd'], ['nome', 'Nome do aluno', 't', 'Identificação', 'xd'], ['email', 'E-mail do aluno', 't', 'Identificação', 'xd'], ['categoria', 'Categoria', 't', 'Classificação', 'd'], ['prioridade', 'Prioridade', 't', 'Classificação', 'd'],
      ['responsavel', 'Responsável', 't', 'Classificação', 'd'], ['aberto_em', 'Abertura', 'd', 'Datas', 'd'], ['primeira_resposta', 'Primeira resposta', 'd', 'Datas', 'd'], ['ultima_interacao', 'Última interação', 'd', 'Datas', 'd'],
      ['inicio_espera', 'Início da espera atual', 'd', 'Datas', ''], ['prazo', 'Prazo', 'd', 'Datas', 'd'], ['espera', 'Tempo de espera', 'h', 'Tempos', 'd'], ['situacao', 'Situação', 't', 'Situação', 'd'],
      ['vencido', 'Fora do prazo', 'b', 'Situação', 'd'], ['resolvido_em', 'Resolvido em', 'd', 'Datas', 'd'], ['tempo_primeira', 'Tempo até a primeira resposta', 'h', 'Tempos', 'd'],
      ['tempo_resolucao', 'Tempo até a resolução', 'h', 'Tempos', 'd'], ['encerrado_sem_resposta', 'Encerrado sem resposta', 'b', 'Situação', ''], ['pedido', 'Pedido relacionado', 't', 'Referências', ''],
      ['matricula', 'Matrícula relacionada', 't', 'Referências', ''], ['acao', 'Ação sugerida', 't', 'Situação', 'a']],
    filters: { situacao: { label: 'Situação', col: 'situacao', options: ['Aguardando a equipe', 'Respondido', 'Encerrado'], common: true }, prioridade: { label: 'Prioridade', col: 'prioridade', options: ['Alta', 'Normal', 'Baixa'], common: true },
      categoria: { label: 'Categoria', col: 'categoria', source: 'categorias' }, responsavel: { label: 'Responsável', col: 'responsavel', source: 'responsaveis' }, vencido: { label: 'Fora do prazo', col: 'vencido', bool: true, common: true } },
    indicators: [count('chamados', 'Chamados', 'COUNT(*)'), count('abertos', 'Em espera', "SUM(situacao='Aguardando a equipe')"), count('vencidos', 'Fora do prazo', 'SUM(vencido)'),
      count('resolvidos', 'Resolvidos com resposta', 'SUM(resolvido_em IS NOT NULL AND primeira_resposta IS NOT NULL)'), count('sem_resposta', 'Encerrados sem resposta', 'SUM(encerrado_sem_resposta)'),
      ratio('tempo_primeira', 'Tempo médio de primeira resposta', 'SUM(tempo_primeira)', 'SUM(tempo_primeira IS NOT NULL)', 'Entre os chamados respondidos.', 'h'),
      ratio('tempo_resolucao', 'Tempo médio de resolução', 'SUM(tempo_resolucao)', 'SUM(tempo_resolucao IS NOT NULL)', 'Entre os chamados resolvidos.', 'h')],
    criteria: ['Fora do prazo: chamado aguardando a equipe, com prazo definido e já vencido no horário de corte.', 'Tempos em horas e minutos, sem limite de 24 horas. Mensagens, anexos e notas internas não são exportados.'],
    missing: ['Reabertura: a base não marca reabertura como evento próprio.']
  },

  // ---------- 14 | Avaliações dos alunos sobre os cursos ----------
  opinioes: {
    report: '14', noun: ['avaliação', 'avaliações'], title: 'Avaliações dos alunos sobre os cursos', sheet: 'Avaliações dos cursos', resource: 'cursos',
    purpose: 'Cada avaliação enviada por aluno matriculado, com nota em estrelas, moderação e publicação.',
    unit: 'Uma linha por avaliação enviada por aluno matriculado.',
    sql: () => `SELECT v.id AS id, 'AV-' || upper(substr(replace(v.id,'-',''),1,8)) AS codigo, v.slug AS slug, COALESCE(k.title, v.slug) AS curso, (SELECT cv.version FROM enrollments e JOIN course_versions cv ON cv.id=e.version_id WHERE e.id=v.enrollment_id) AS versao,
        v.created_at AS enviado_em, v.rating AS estrelas, CASE v.status WHEN 'approved' THEN 'Aprovada' WHEN 'pending' THEN 'Em moderação' WHEN 'rejected' THEN 'Recusada' ELSE v.status END AS moderacao,
        (v.status='approved' AND v.consent=1) AS publicada, (v.comment IS NOT NULL AND length(trim(v.comment)) > 0) AS com_relato FROM course_reviews v LEFT JOIN catalog_courses k ON k.slug=v.slug`,
    id: 'id', born: 'enviado_em', sort: ['enviado_em', 'DESC', 0], dates: { envio: ['Data de envio', 'enviado_em'] }, dateDefault: 'envio', search: { codes: ['codigo'], pii: [] },
    cols: [['codigo', 'Código da avaliação', 't', 'Identificação', 'kd'], ['curso', 'Curso', 't', 'Curso', 'd'], ['versao', 'Versão', 'i', 'Curso', 'd'], ['enviado_em', 'Enviada em', 'd', 'Avaliação', 'd'],
      ['estrelas', 'Estrelas', 'i', 'Avaliação', 'd'], ['com_relato', 'Com relato', 'b', 'Avaliação', 'd'], ['moderacao', 'Situação da moderação', 't', 'Publicação', 'd'], ['publicada', 'Publicada', 'b', 'Publicação', 'd']],
    filters: { curso: courseFilter('slug'), estrelas: { label: 'Estrelas', col: 'estrelas', options: [5, 4, 3, 2, 1].map(String) }, moderacao: { label: 'Situação da moderação', col: 'moderacao', options: ['Aprovada', 'Em moderação', 'Recusada'], common: true },
      publicada: { label: 'Publicada', col: 'publicada', bool: true, common: true } },
    indicators: [count('enviadas', 'Avaliações enviadas', 'COUNT(*)'), count('publicadas', 'Publicadas', 'SUM(publicada)'),
      ratio('media', 'Média das publicadas', 'SUM(CASE WHEN publicada THEN estrelas END)', 'SUM(publicada)', 'Média ponderada pela quantidade de avaliações publicadas.', 'n'),
      ...[5, 4, 3, 2, 1].map(n => count('e' + n, n + (n === 1 ? ' estrela' : ' estrelas') + ' (publicadas)', `SUM(publicada AND estrelas = ${n})`))],
    criteria: ['Só entram avaliações autênticas, enviadas por alunos matriculados. Amostras e dados de demonstração ficam fora.', 'A média usa apenas as avaliações publicadas. Esta visão é separada das notas das provas.',
      'Nome de exibição e texto do relato não são exportados.']
  }
};

export const REPORTS = [
  ['01', 'Visão geral', ['visao']], ['02', 'Alunos', ['alunos']], ['03', 'Matrículas e progresso', ['matriculas']], ['04', 'Vendas e pedidos', ['pedidos']],
  ['05', 'Itens vendidos e desempenho por curso', ['itens', 'cursos']], ['06', 'Pix e recuperação', ['pix', 'recuperacao']], ['07', 'Conciliação financeira e estornos', ['movimentos', 'estornos_pendentes']],
  ['08', 'Combos e cupons', ['combos_modalidade', 'combos_composicao', 'combos_cupom']], ['09', 'Avaliações acadêmicas', ['tentativas']], ['10', 'Certificados', ['cert_fila', 'cert_hist']],
  ['11', 'Funil de inscrição', ['funil']], ['12', 'CRM e comunicação', ['crm_contatos', 'crm_conversas']], ['13', 'Atendimento', ['chamados']], ['14', 'Avaliações dos alunos sobre os cursos', ['opinioes']]
].map(([id, title, tables]) => ({ id, title, tables }));

// Modelos prontos para a rotina: abrem com os filtros preenchidos, permitem edição e mostram a prévia antes do download.
export const TEMPLATES = [
  // Relatório geral (pedido de 19/12/2026): todos os indicadores um embaixo do outro no Resumo e as abas principais, com nome,
  // matrícula e e-mail dos alunos para quem pode ver dados pessoais.
  { id: 'relatorio-geral', title: 'Relatório geral', text: 'Todos os indicadores, um embaixo do outro, e as abas de alunos, matrículas, pedidos, cursos, avaliações, certificados e atendimento, com nome, matrícula e e-mail dos alunos.',
    tables: ['visao', 'alunos', 'matriculas', 'pedidos', 'cursos', 'tentativas', 'cert_hist', 'chamados'], date: { preset: 'tudo' }, filters: {}, identify: true, partial: true },
  { id: 'fechamento-mes-anterior', title: 'Fechamento do mês anterior', text: 'Recebimentos e estornos efetivados nas respectivas datas, por dia e provedor.', tables: ['movimentos', 'estornos_pendentes'], date: { ref: 'movimento', preset: 'mes_anterior' }, filters: {} },
  { id: 'pix-pendentes', title: 'Pix pendentes', text: 'Cobranças emitidas, ainda válidas e sem confirmação, pela ordem do vencimento.', tables: ['pix'], date: { ref: 'reserva', preset: 'tudo' }, filters: { valido: true } },
  { id: 'pix-expirados-sem-nova-compra', title: 'Pix expirados sem nova compra', text: 'Última expiração por aluno e curso, sem nova confirmação nem matrícula, com a elegibilidade de contato separada.', tables: ['recuperacao'], date: { ref: 'expiracao', preset: 'tudo' }, filters: { recuperado: false, matriculado: false } },
  { id: 'pagamentos-sem-acesso', title: 'Pagamentos sem acesso', text: 'Itens pagos que ainda deveriam gerar matrícula. Devoluções e análises ficam em colunas próprias.', tables: ['itens'], date: { ref: 'pagamento', preset: 'tudo' }, filters: { acesso: ['Pendente'] } },
  { id: 'combos-vendidos', title: 'Combos vendidos', text: 'Pedidos confirmados por modalidade, composição, descontos, receita e ticket médio.', tables: ['combos_modalidade', 'combos_composicao'], date: { ref: 'pagamento', preset: '30d' }, filters: {} },
  { id: 'alunos-sem-inicio', title: 'Alunos sem início', text: 'Matrículas liberadas sem atividade registrada, com mínimo de dias desde a liberação.', tables: ['matriculas'], date: { ref: 'liberacao', preset: 'tudo', nulls: 'incluir' }, filters: { estado: ['Sem início'], liberada_ha: 7 } },
  { id: 'alunos-inativos', title: 'Alunos inativos', text: 'Matrículas em andamento com a última atividade há 7, 15, 30 dias ou outro número. Quem nunca começou fica em "Alunos sem início".', tables: ['matriculas'], date: { ref: 'liberacao', preset: 'tudo', nulls: 'incluir' }, filters: { estado: ['Em andamento'], sem_estudar: 15 } },
  { id: 'proximos-da-conclusao', title: 'Próximos da conclusão', text: 'Progresso a partir de 80% e abaixo de 100%, sem conclusão registrada.', tables: ['matriculas'], date: { ref: 'liberacao', preset: 'tudo', nulls: 'incluir' }, filters: { estado: ['Em andamento'], progresso: { min: 80, max: 99 } } },
  { id: 'certificados-pendentes', title: 'Certificados pendentes', text: 'Alunos aprovados sem certificado vigente, separando quem ainda tem requisitos em aberto.', tables: ['cert_fila'], date: { ref: 'aprovacao', preset: 'tudo' }, filters: {} },
  { id: 'chamados-fora-do-prazo', title: 'Chamados fora do prazo', text: 'Espera aberta, prazo definido e vencido, por prioridade e responsável.', tables: ['chamados'], date: { ref: 'abertura', preset: 'tudo' }, filters: { vencido: true } },
  { id: 'interesse-sem-compra', title: 'Interesse sem compra', text: 'Contatos que clicaram e ainda não compraram a versão de interesse, com preferência e bloqueio em campos distintos.', tables: ['crm_contatos'], date: { ref: 'cadastro', preset: 'tudo', nulls: 'incluir' }, filters: { interesse: true } },
  { id: 'desempenho-por-curso', title: 'Desempenho por curso', text: 'Itens vendidos, receita atribuída, matrículas, conclusão e avaliações publicadas, com a base de cada taxa.', tables: ['cursos'], date: { ref: 'pagamento', preset: '90d' }, filters: {} }
];
