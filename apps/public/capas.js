// Capas próprias dos cursos: uma cena vetorial por curso, ligada ao conteúdo e ao benefício.
// Desenhos originais da NeXo, sem imagens, ícones ou modelos de terceiros. viewBox 320x180 (16:9).
// Cada área tem o seu ambiente: IA em azul-petróleo escuro, Carreira em areia clara, Excel em verde.
// Sem <defs>, gradientes ou ids: várias capas convivem na mesma página sem conflito de identificadores.
(() => {
  const NAVY = '#143b63', INK = '#0f2b4a', WHITE = '#ffffff';
  const IA = { bg: '#0b3442', mid: '#12566a', deep: '#0f5566', glow: '#3fd0e0', soft: '#c6f0f5', paper: '#f4fbfc' };
  const CAR = { bg: '#f7ecd8', mid: '#efd8ad', amber: '#d9951a', deep: '#b87a0c', line: '#c9d6e3', contour: '#ecdcbc' };
  const XL = { bg: '#e4f3ea', mid: '#c6e7d3', green: '#1f8a5b', deep: '#146b45', grid: '#dbe7e0', dark: '#0e3b2c', darkMid: '#155a41' };
  const MONO = 'font-family="Consolas, \'Courier New\', monospace"';
  const SANS = 'font-family="\'Source Sans 3\', \'Segoe UI\', sans-serif"';

  const frame = (bg, body) => `<svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" class="cover"><rect width="320" height="180" fill="${bg}"/>${body}</svg>`;
  // Grade de pontos desenhada com tracejado (sem <pattern>, que exigiria id).
  const dots = (color, opacity) => `<path d="M8 20H320M8 50H320M8 80H320M8 110H320M8 140H320M8 170H320" stroke="${color}" stroke-opacity="${opacity}" stroke-width="2" stroke-linecap="round" stroke-dasharray="0 30"/>`;
  // Painel com sombra suave deslocada.
  const card = (x, y, w, h, r, fill, extra = '') => `<rect x="${x + 3}" y="${y + 5}" width="${w}" height="${h}" rx="${r}" fill="${INK}" opacity=".16"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
  const bar = (x, y, w, h, fill, opacity = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
  const spark = (cx, cy, r, fill) => { const k = r * .14; return `<path d="M${cx} ${cy - r}C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy}C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r}C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy}C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z" fill="${fill}"/>`; };
  const check = (cx, cy, r, fill, stroke = WHITE) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/><path d="M${cx - r * .45} ${cy}l${r * .32} ${r * .34} ${r * .6}-${r * .66}" fill="none" stroke="${stroke}" stroke-width="${Math.max(1.6, r * .3)}" stroke-linecap="round" stroke-linejoin="round"/>`;

  const ia = body => frame(IA.bg, dots(IA.soft, .18) + body);
  const car = body => frame(CAR.bg, body);
  const xl = body => frame(XL.bg, dots(XL.green, .14) + body);

  window.NEXO_COVERS = Object.freeze({
    // IA do Zero: notebook com uma conversa; uma resposta conferida e outra sinalizada para revisão.
    'ia-do-zero-na-pratica': ia(`<circle cx="270" cy="20" r="96" fill="${IA.mid}" opacity=".6"/>
      <rect x="52" y="22" width="196" height="122" rx="10" fill="#08242f"/><rect x="60" y="30" width="180" height="106" rx="4" fill="${IA.paper}"/>
      <path d="M34 146H266L254 158H46Z" fill="#9cc4cd"/><rect x="132" y="146" width="36" height="4" rx="2" fill="#7aa9b4"/>
      <rect x="146" y="40" width="82" height="22" rx="9" fill="${IA.soft}"/>${bar(156, 48, 52, 5, INK, .55)}
      <rect x="70" y="68" width="128" height="42" rx="9" fill="${IA.deep}"/>
      ${bar(80, 77, 84, 5, IA.paper, .92)}${check(180, 79.5, 6, IA.glow, IA.deep)}
      ${bar(80, 88, 66, 5, IA.paper, .7)}
      ${bar(80, 99, 74, 5, IA.paper, .55)}<path d="M174 105l6.5-11.5 6.5 11.5Z" fill="#e7a92b"/><rect x="179.6" y="97" width="1.8" height="4.4" rx=".9" fill="${INK}"/><circle cx="180.5" cy="103" r="1" fill="${INK}"/>
      <rect x="70" y="117" width="160" height="13" rx="6.5" fill="${WHITE}" stroke="#bcd9df"/>${bar(80, 122, 64, 3, INK, .3)}<circle cx="222" cy="123.5" r="4.6" fill="${IA.glow}"/>
      ${spark(278, 100, 17, IA.glow)}${spark(296, 66, 7, IA.paper)}${spark(28, 52, 6, IA.soft)}`),

    // Automações sem código: planilha e formulário disparam um fluxo que envia o e-mail sozinho.
    'automacoes-sem-codigo': ia(`<circle cx="40" cy="178" r="96" fill="${IA.mid}" opacity=".55"/>
      <g fill="none" stroke="${IA.soft}" stroke-opacity=".75" stroke-width="2.5" stroke-linecap="round"><path d="M94 54C118 54 118 84 130 88"/><path d="M94 126C118 126 118 96 130 92"/><path d="M194 90H222"/><path d="M215 84l7 6-7 6"/></g>
      ${card(28, 30, 66, 48, 10, IA.paper)}<rect x="38" y="40" width="46" height="28" rx="3" fill="#e2f3ea" stroke="${XL.green}" stroke-width="2"/><path d="M38 49.5H84M38 58.5H84M53.3 40V68M68.6 40V68" stroke="${XL.green}" stroke-width="1.4"/>
      ${card(28, 102, 66, 48, 10, IA.paper)}${bar(38, 111, 46, 7, '#cfe5ea')}${bar(38, 123, 46, 7, '#cfe5ea')}<rect x="38" y="135" width="8" height="8" rx="2" fill="#18a9be"/>${bar(51, 137.5, 26, 3, INK, .4)}
      <circle cx="162" cy="90" r="36" fill="${IA.glow}" opacity=".18"/><circle cx="162" cy="90" r="26" fill="${IA.glow}"/><path d="M166 72L151 94H161L157 108L173 85H163Z" fill="${IA.bg}"/>
      ${spark(194, 58, 8, IA.paper)}
      ${card(228, 62, 64, 56, 10, IA.paper)}<rect x="242" y="76" width="36" height="27" rx="3" fill="none" stroke="${INK}" stroke-width="2.4"/><path d="M242 78L260 92L278 78" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      ${check(290, 62, 11, '#2fa36b')}`),

    // Assistente de trabalho: janela com os documentos de referência, a resposta citando a fonte e as regras ligadas.
    'assistente-de-trabalho': ia(`<circle cx="36" cy="10" r="90" fill="${IA.mid}" opacity=".55"/>
      ${card(34, 22, 252, 138, 12, IA.paper)}<path d="M46 22H274A12 12 0 0 1 286 34V42H34V34A12 12 0 0 1 46 22Z" fill="#d4edf2"/>
      <circle cx="49" cy="32" r="3" fill="#8fb9c2"/><circle cx="59" cy="32" r="3" fill="#8fb9c2"/><circle cx="69" cy="32" r="3" fill="#8fb9c2"/>
      <path d="M34 42H104V160H46A12 12 0 0 1 34 148Z" fill="#e3f4f7"/>
      ${[0, 1, 2].map(i => `<rect x="43" y="${52 + i * 27}" width="52" height="20" rx="4" fill="${WHITE}" stroke="#bfdde3"/><path d="M49 ${56 + i * 27}h6l3 3v9h-9Z" fill="${i === 0 ? '#18a9be' : '#9cc4cd'}"/>${bar(62, 59 + i * 27, 26, 3, INK, .45)}${bar(62, 65 + i * 27, 18, 3, INK, .25)}`).join('')}
      <circle cx="124" cy="62" r="11" fill="${IA.deep}"/>${spark(124, 62, 6.5, IA.glow)}
      <rect x="142" y="50" width="130" height="52" rx="9" fill="${IA.deep}"/>${bar(152, 60, 104, 5, IA.paper, .92)}${bar(152, 70, 84, 5, IA.paper, .65)}
      <rect x="152" y="81" width="58" height="13" rx="6.5" fill="${IA.glow}"/><path d="M158 84h4.5l2 2v5.5H158Z" fill="${IA.bg}"/>${bar(169, 86, 34, 3, IA.bg, .65)}
      <rect x="116" y="112" width="156" height="38" rx="8" fill="${WHITE}" stroke="#cfe6ea"/>
      <rect x="126" y="119" width="20" height="11" rx="5.5" fill="#18a9be"/><circle cx="140.5" cy="124.5" r="3.8" fill="${WHITE}"/>${bar(154, 123, 80, 4, INK, .4)}
      <rect x="126" y="134" width="20" height="11" rx="5.5" fill="#18a9be"/><circle cx="140.5" cy="139.5" r="3.8" fill="${WHITE}"/>${bar(154, 138, 60, 4, INK, .4)}`),

    // Transição de carreira: mapa com rota do ponto de partida à meta e o plano de 90 dias em andamento.
    'rota-de-transicao-de-carreira': car(`<g fill="none" stroke="${CAR.contour}" stroke-width="3"><path d="M-10 156C60 124 120 166 200 134S300 104 340 122"/><path d="M-10 112C50 82 130 124 210 92S300 62 340 82"/><path d="M-10 62C70 40 140 72 220 42S300 20 340 30"/></g>
      <path d="M52 140C92 140 100 102 140 102S192 72 220 72S250 50 262 46" fill="none" stroke="${NAVY}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 8"/>
      <circle cx="52" cy="140" r="11" fill="${NAVY}"/><circle cx="52" cy="140" r="4" fill="${CAR.bg}"/>
      <circle cx="140" cy="102" r="7.5" fill="${WHITE}" stroke="${CAR.amber}" stroke-width="3.5"/><circle cx="220" cy="72" r="7.5" fill="${WHITE}" stroke="${CAR.amber}" stroke-width="3.5"/>
      <path d="M262 50V14" stroke="${NAVY}" stroke-width="3.5" stroke-linecap="round"/><path d="M264 15H294L285 24L294 33H264Z" fill="${CAR.amber}"/><circle cx="262" cy="50" r="5" fill="${NAVY}"/>
      ${card(228, 104, 70, 58, 8, WHITE)}<path d="M236 104H290A8 8 0 0 1 298 112V118H228V112A8 8 0 0 1 236 104Z" fill="${NAVY}"/>
      <rect x="243" y="99" width="4" height="10" rx="2" fill="${CAR.amber}"/><rect x="279" y="99" width="4" height="10" rx="2" fill="${CAR.amber}"/>
      ${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<rect x="${236 + c * 15}" y="${124 + r * 12}" width="10" height="8" rx="2" fill="${r * 4 + c < 6 ? CAR.amber : '#e9eef4'}"/>`).join('')).join('')}
      <g transform="translate(86 26)"><rect x="-2" y="18" width="4" height="40" rx="2" fill="${NAVY}" opacity=".8"/><path d="M-26 6H18L26 13L18 20H-26Z" fill="${NAVY}"/><path d="M26 26H-18L-26 33L-18 40H26Z" fill="${CAR.deep}"/></g>`),

    // Currículo, perfil e entrevista com IA: currículo revisado, perfil profissional e a conversa da entrevista.
    'curriculo-linkedin-entrevistas-ia': car(`<circle cx="52" cy="168" r="92" fill="${CAR.mid}" opacity=".65"/>
      <g transform="rotate(-4 110 92)">${card(56, 20, 106, 142, 6, WHITE)}
      <circle cx="78" cy="44" r="11" fill="#dbe4ee"/><circle cx="78" cy="41" r="4.5" fill="${NAVY}" opacity=".7"/><path d="M70.5 52a7.5 6 0 0 1 15 0Z" fill="${NAVY}" opacity=".7"/>
      ${bar(96, 36, 54, 7, NAVY)}${bar(96, 48, 36, 4, CAR.amber)}
      ${bar(68, 66, 86, 4, CAR.line)}${bar(68, 75, 74, 4, CAR.line)}${bar(68, 84, 80, 4, CAR.line)}
      ${bar(68, 98, 30, 5, NAVY, .8)}
      ${[60, 44, 70].map((w, i) => bar(68, 110 + i * 11, 82, 5, '#efe6d6') + bar(68, 110 + i * 11, w, 5, CAR.amber)).join('')}</g>
      ${spark(172, 28, 11, CAR.amber)}${spark(186, 46, 5, NAVY)}
      ${card(152, 88, 98, 72, 8, WHITE)}<path d="M160 88H242A8 8 0 0 1 250 96V108H152V96A8 8 0 0 1 160 88Z" fill="${NAVY}"/>
      <circle cx="172" cy="110" r="12" fill="${WHITE}"/><circle cx="172" cy="110" r="9" fill="#e8c27a"/>${bar(164, 127, 58, 5, NAVY)}${bar(164, 136, 40, 4, CAR.line)}<rect x="164" y="145" width="42" height="9" rx="4.5" fill="${CAR.amber}"/>
      <rect x="204" y="24" width="82" height="28" rx="14" fill="${NAVY}"/><path d="M220 50l-6 11 15-9Z" fill="${NAVY}"/>
      <circle cx="232" cy="38" r="3" fill="${WHITE}"/><circle cx="245" cy="38" r="3" fill="${WHITE}" opacity=".75"/><circle cx="258" cy="38" r="3" fill="${WHITE}" opacity=".5"/>
      <rect x="236" y="58" width="62" height="22" rx="11" fill="${CAR.amber}"/><path d="M286 78l6 9-13-6Z" fill="${CAR.amber}"/>${bar(247, 67, 38, 4, WHITE)}`),

    // Promoção e comunicação executiva: apresentação de resultados e a escada até o próximo cargo.
    'promocao-e-comunicacao-executiva': car(`<circle cx="292" cy="26" r="84" fill="${CAR.mid}" opacity=".6"/>
      <g stroke="${NAVY}" stroke-width="4" stroke-linecap="round"><path d="M82 126L66 162"/><path d="M140 126L156 162"/><path d="M111 126V152"/></g>
      ${card(32, 24, 158, 104, 8, WHITE)}${bar(48, 36, 62, 6, NAVY)}${bar(48, 46, 40, 4, CAR.line)}
      <path d="M48 112H176" stroke="${CAR.line}" stroke-width="2"/>
      <rect x="56" y="88" width="18" height="24" rx="3" fill="${NAVY}" opacity=".55"/><rect x="82" y="76" width="18" height="36" rx="3" fill="${NAVY}" opacity=".7"/><rect x="108" y="64" width="18" height="48" rx="3" fill="${NAVY}" opacity=".85"/><rect x="134" y="48" width="18" height="64" rx="3" fill="${CAR.amber}"/>
      <path d="M60 80L92 66L118 56L150 38" fill="none" stroke="${CAR.deep}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 6"/><path d="M144 34l9 2-3 8" fill="none" stroke="${CAR.deep}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M200 162V130H228V106H256V82H292V162Z" fill="${NAVY}"/>
      <rect x="200" y="130" width="28" height="4" fill="${CAR.amber}"/><rect x="228" y="106" width="28" height="4" fill="${CAR.amber}"/><rect x="256" y="82" width="36" height="4" fill="${CAR.amber}"/>
      <path d="M274 48l3.8 7.8 8.6 1.2-6.2 6 1.5 8.5-7.7-4-7.7 4 1.5-8.5-6.2-6 8.6-1.2Z" fill="${CAR.amber}"/>
      <rect x="204" y="22" width="52" height="24" rx="12" fill="${WHITE}"/><path d="M216 44l-4 9 12-8Z" fill="${WHITE}"/>${bar(214, 31, 32, 4, NAVY, .7)}${bar(214, 38, 20, 3, CAR.line)}`),

    // De CLT a prestador: do crachá ao contrato e à nota de serviço, com o valor do trabalho em foco.
    'de-clt-a-prestador-de-servicos': car(`<circle cx="40" cy="20" r="80" fill="${CAR.mid}" opacity=".6"/>
      <path d="M70 6L82 40M106 6L94 40" stroke="${NAVY}" stroke-width="4" stroke-linecap="round"/>
      ${card(56, 44, 64, 88, 8, WHITE)}<rect x="80" y="38" width="16" height="10" rx="3" fill="#7d8fa3"/>
      <rect x="70" y="58" width="36" height="32" rx="4" fill="#dbe4ee"/><circle cx="88" cy="70" r="7" fill="${NAVY}" opacity=".6"/><path d="M78 90a10 8 0 0 1 20 0Z" fill="${NAVY}" opacity=".6"/>
      ${bar(68, 98, 40, 5, NAVY)}${bar(72, 108, 32, 4, CAR.line)}<rect x="68" y="118" width="40" height="6" rx="1.5" fill="${CAR.amber}" opacity=".75"/>
      <path d="M130 90C150 70 170 70 188 84" fill="none" stroke="${CAR.amber}" stroke-width="3.5" stroke-linecap="round"/><path d="M180 77l9 8-11 4" fill="none" stroke="${CAR.amber}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${card(196, 22, 94, 128, 6, WHITE)}${bar(208, 34, 46, 6, NAVY)}${bar(208, 48, 70, 4, CAR.line)}${bar(208, 57, 60, 4, CAR.line)}${bar(208, 66, 66, 4, CAR.line)}
      <rect x="206" y="78" width="74" height="30" rx="3" fill="${CAR.bg}"/>${bar(212, 84, 36, 4, NAVY, .6)}${bar(260, 84, 14, 4, NAVY, .6)}${bar(212, 96, 30, 4, NAVY, .6)}${bar(260, 96, 14, 4, NAVY, .6)}
      ${bar(236, 116, 42, 6, CAR.amber)}
      <path d="M210 136c6-9 10 7 16-2s8-7 12 2 6 4 10-2" fill="none" stroke="${NAVY}" stroke-width="2" stroke-linecap="round"/><path d="M208 142H264" stroke="${CAR.line}" stroke-width="1.5"/>
      <circle cx="286" cy="148" r="17" fill="${CAR.amber}"/><circle cx="286" cy="148" r="12.5" fill="none" stroke="${WHITE}" stroke-opacity=".6" stroke-width="1.5"/><text x="286" y="152.5" text-anchor="middle" font-size="12" font-weight="700" fill="${WHITE}" ${SANS}>R$</text>`),

    // Excel Básico: planilha organizada, barra de fórmulas com SOMA e o total conferido.
    'excel-basico': xl(`<circle cx="282" cy="166" r="92" fill="${XL.mid}" opacity=".75"/>
      ${card(28, 18, 264, 144, 10, WHITE)}<path d="M38 18H282A10 10 0 0 1 292 28V36H28V28A10 10 0 0 1 38 18Z" fill="${XL.green}"/>
      <rect x="38" y="24" width="12" height="7" rx="2" fill="${WHITE}" opacity=".85"/>${bar(56, 26, 40, 3, WHITE, .6)}
      <rect x="38" y="42" width="244" height="15" rx="3" fill="#f3f7f5" stroke="${XL.grid}"/><text x="46" y="53" font-size="9" font-style="italic" fill="#56695f" ${SANS}>fx</text><path d="M60 44V55" stroke="${XL.grid}"/>
      <text x="66" y="53" font-size="9" fill="${INK}" ${MONO}>=SOMA(B2:B6)</text>
      <rect x="38" y="62" width="244" height="12" fill="#eef5f1"/>
      ${['A', 'B', 'C', 'D'].map((l, i) => `<text x="${82 + i * 56}" y="71" text-anchor="middle" font-size="8" fill="#56695f" ${SANS}>${l}</text>`).join('')}
      <g stroke="${XL.grid}" stroke-width="1"><path d="M54 62V152M110 62V152M166 62V152M222 62V152"/><path d="M38 74H282M38 87H282M38 100H282M38 113H282M38 126H282M38 139H282M38 152H282"/></g>
      ${[1, 2, 3, 4, 5, 6].map(n => `<text x="46" y="${84 + (n - 1) * 13}" text-anchor="middle" font-size="7.5" fill="#7a8c83" ${SANS}>${n}</text>`).join('')}
      ${[36, 30, 40, 28, 34].map((w, i) => bar(60, 79 + i * 13, w, 4, '#9fb5ab')).join('')}
      ${[22, 18, 26, 20, 24].map((w, i) => bar(160 - w, 79 + i * 13, w, 4, INK, .55)).join('')}
      ${[0, 1, 2, 3, 4].map(i => `<circle cx="178" cy="${81 + i * 13}" r="3" fill="${i === 3 ? '#e0a526' : XL.green}"/>${bar(186, 79 + i * 13, 28, 4, '#c3d3cb')}`).join('')}
      ${bar(60, 144, 26, 4, XL.green)}<rect x="110" y="139" width="56" height="13" fill="${XL.bg}" stroke="${XL.green}" stroke-width="2"/>${bar(130, 143.5, 30, 4, XL.deep)}<rect x="163" y="149" width="6" height="6" fill="${XL.green}" stroke="${WHITE}"/>
      <path d="M232 132L246 118L256 126L272 104" fill="none" stroke="${XL.green}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`),

    // Excel Intermediário: duas tabelas cruzadas por PROCX, resumo em barras e gráfico de rosca.
    'excel-intermediario': xl(`<circle cx="36" cy="176" r="88" fill="${XL.mid}" opacity=".75"/>
      ${card(22, 30, 112, 98, 8, WHITE)}<path d="M30 30H126A8 8 0 0 1 134 38V46H22V38A8 8 0 0 1 30 30Z" fill="${XL.green}"/>
      <path d="M112 35h12l-4.5 5v4l-3 1.5v-5.5Z" fill="${WHITE}"/>${bar(30, 37, 34, 3, WHITE, .7)}
      ${[0, 1, 2, 3, 4].map(i => `<rect x="30" y="${52 + i * 14}" width="28" height="9" rx="2" fill="${XL.bg}"/>${bar(66, 54.5 + i * 14, [48, 40, 52, 36, 44][i], 4, '#9fb5ab')}`).join('')}
      <rect x="26" y="77" width="104" height="15" rx="3" fill="none" stroke="${NAVY}" stroke-width="2.2"/>
      ${card(186, 20, 112, 72, 8, WHITE)}<path d="M194 20H290A8 8 0 0 1 298 28V36H186V28A8 8 0 0 1 194 20Z" fill="${XL.deep}"/>${bar(194, 27, 40, 3, WHITE, .7)}
      ${[0, 1, 2].map(i => `<rect x="194" y="${42 + i * 15}" width="30" height="9" rx="2" fill="${XL.bg}"/>${bar(232, 44.5 + i * 15, 52, 4, i === 1 ? XL.green : '#c3d3cb')}`).join('')}
      <rect x="190" y="54" width="104" height="15" rx="3" fill="none" stroke="${NAVY}" stroke-width="2.2"/>
      <path d="M130 84C158 84 160 62 188 62" fill="none" stroke="${NAVY}" stroke-width="2.5" stroke-linecap="round"/><path d="M181 57l8 5-8 5" fill="none" stroke="${NAVY}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="134" y="92" width="50" height="16" rx="8" fill="${NAVY}"/><text x="159" y="103.5" text-anchor="middle" font-size="9" font-weight="700" fill="${WHITE}" ${SANS}>PROCX</text>
      ${card(186, 102, 112, 62, 8, WHITE)}${bar(196, 113, 74, 8, XL.green)}${bar(196, 127, 52, 8, XL.green, .65)}${bar(196, 141, 88, 8, XL.deep)}
      <circle cx="86" cy="152" r="17" fill="none" stroke="${XL.mid}" stroke-width="9"/><circle cx="86" cy="152" r="17" fill="none" stroke="${XL.green}" stroke-width="9" stroke-dasharray="70 107" transform="rotate(-90 86 152)"/><circle cx="86" cy="152" r="17" fill="none" stroke="#e0a526" stroke-width="9" stroke-dasharray="20 107" stroke-dashoffset="-70" transform="rotate(-90 86 152)"/>`),

    // Excel Avançado: dados de várias fontes tratados no Power Query alimentam um painel executivo.
    'excel-avancado': frame(XL.dark, dots('#7fd1a6', .14) + `<circle cx="40" cy="14" r="92" fill="${XL.darkMid}" opacity=".75"/>
      ${[36, 78, 120].map(y => `<rect x="16" y="${y}" width="40" height="26" rx="6" fill="${XL.green}"/><ellipse cx="36" cy="${y + 8}" rx="10" ry="3.5" fill="none" stroke="${WHITE}" stroke-width="1.8"/><path d="M26 ${y + 8}v9c0 2 4.5 3.5 10 3.5s10-1.5 10-3.5v-9" fill="none" stroke="${WHITE}" stroke-width="1.8"/>`).join('')}
      <g fill="none" stroke="#7fd1a6" stroke-width="2" stroke-linecap="round"><path d="M56 49C74 49 72 91 90 91"/><path d="M56 91H90"/><path d="M56 133C74 133 72 91 90 91"/></g><circle cx="92" cy="91" r="4" fill="#7fd1a6"/>
      ${card(100, 20, 200, 142, 10, '#f4faf6')}
      ${[0, 1, 2].map(i => `<rect x="${110 + i * 63}" y="30" width="56" height="30" rx="6" fill="${WHITE}" stroke="${XL.grid}"/>${bar(118 + i * 63, 37, 22, 3, INK, .4)}${bar(118 + i * 63, 45, 32, 8, INK, .85)}<path d="M${155 + i * 63} 53l4-6 4 6Z" fill="${i === 1 ? '#e0a526' : XL.green}"/>`).join('')}
      <rect x="110" y="68" width="116" height="84" rx="6" fill="${WHITE}" stroke="${XL.grid}"/><path d="M118 140H218" stroke="${XL.grid}" stroke-width="1.5"/>
      <path d="M118 132L136 118L154 124L172 102L190 108L208 86L218 82" fill="none" stroke="${XL.green}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M118 132L136 118L154 124L172 102L190 108L208 86L218 82V140H118Z" fill="${XL.green}" opacity=".12"/>
      <rect x="234" y="68" width="56" height="58" rx="6" fill="${WHITE}" stroke="${XL.grid}"/>
      ${[20, 32, 42, 28].map((h, i) => `<rect x="${242 + i * 11}" y="${118 - h}" width="7" height="${h}" rx="1.5" fill="${i === 2 ? XL.deep : XL.green}"/>`).join('')}
      <rect x="234" y="132" width="26" height="10" rx="5" fill="${XL.green}"/><rect x="264" y="132" width="26" height="10" rx="5" fill="${XL.grid}"/><rect x="234" y="146" width="40" height="8" rx="4" fill="${XL.grid}"/>`)
  });
  // Capa genérica para cursos sem ilustração própria (por exemplo, os demonstrativos de homologação).
  window.NEXO_COVER_FALLBACK = frame(NAVY, dots('#c6f0f5', .14) + `<circle cx="270" cy="20" r="96" fill="#1d4f80" opacity=".6"/>
    ${card(60, 36, 200, 108, 12, '#f4f7fb')}<path d="M136 116V64l48 52V64" fill="none" stroke="${NAVY}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="136" cy="64" r="8" fill="#18a9be"/><circle cx="184" cy="116" r="8" fill="#18a9be"/>`);

  // Imagens dos cursos (pacote de artes da NeXo, manifesto em capas-imagens.js): 'cover' nos cartões, no carrinho
  // e nos combos; 'thumbnail' no cartão de inscrição da página do curso. Capa e thumbnail são arquivos independentes:
  // sem thumbnail, a contingência é a ilustração vetorial acima, nunca a capa. Se um arquivo não carregar,
  // a ilustração entra no lugar, sem ícone de imagem quebrada.
  const svg = key => {
    const t = document.createElement('template');
    t.innerHTML = window.NEXO_COVERS[key] || window.NEXO_COVER_FALLBACK;
    return t.content.firstElementChild;
  };
  // Imagens trocadas pela gestão chegam no catálogo da API (campo images) e têm prioridade sobre as do site,
  // sem nova publicação. Cada tipo é independente: trocar a capa não muda a thumbnail.
  const overrides = {};
  const pick = (key, kind) => overrides[key]?.[kind] || (window.NEXO_COURSE_IMAGES || {})[key]?.[kind];
  window.NEXO_MEDIA = Object.freeze({
    has: (key, kind = 'cover') => !!pick(key, kind),
    use(items) {
      for (const item of items || []) {
        const key = item?.cover || item?.slug;
        if (!key) continue;
        if (item.images && (item.images.cover || item.images.thumbnail)) overrides[key] = item.images; else delete overrides[key];
      }
    },
    image(key, kind = 'cover', { title = '', eager = false, sizes = '(max-width: 640px) 92vw, 360px', decorative = false } = {}) {
      const set = pick(key, kind);
      if (!set) return svg(key);
      const img = document.createElement('img');
      // loading e srcset antes do src: o navegador só baixa a imagem quando for a hora.
      img.loading = eager ? 'eager' : 'lazy';
      img.decoding = 'async';
      if (eager) img.setAttribute('fetchpriority', 'high');
      // Pôster vertical (2:3): 320 e 480 px; capa e thumbnail (16:9): 640 e 1280 px.
      const poster = kind === 'poster';
      img.width = poster ? 480 : 1280; img.height = 720;
      img.className = poster ? 'art' : 'cover';
      img.alt = decorative ? '' : (title ? title + ': ' : '') + set.alt;
      img.sizes = sizes;
      img.srcset = poster ? set.small + ' 320w, ' + set.src + ' 480w' : set.small + ' 640w, ' + set.src + ' 1280w';
      img.src = set.small;
      img.addEventListener('error', () => {
        const art = svg(key);
        if (!decorative) { art.removeAttribute('aria-hidden'); art.setAttribute('role', 'img'); art.setAttribute('aria-label', img.alt); }
        img.replaceWith(art);
      }, { once: true });
      return img;
    }
  });
})();
