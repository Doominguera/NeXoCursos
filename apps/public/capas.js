// Capas próprias dos cursos: uma ilustração vetorial por curso, ligada ao conteúdo, com a mesma paleta da marca.
// Desenhos originais da NeXo, sem imagens externas. viewBox 320x180.
(() => {
  const BG = '#0f2b4a', MID = '#1d4f80', INK = '#e8f3f7';
  const IA = '#18a9be', CAR = '#e0a526', XL = '#2fa36b';
  const frame = body => `<svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" class="cover"><rect width="320" height="180" fill="${BG}"/>${body}</svg>`;
  window.NEXO_COVERS = Object.freeze({
    // Conversa com a IA: balão do usuário, resposta com brilho e linhas de texto
    'ia-do-zero-na-pratica': frame(`<circle cx="262" cy="40" r="70" fill="${MID}" opacity=".5"/>
      <rect x="40" y="36" width="138" height="40" rx="12" fill="${MID}"/><rect x="54" y="50" width="88" height="6" rx="3" fill="${INK}" opacity=".8"/><rect x="54" y="62" width="60" height="6" rx="3" fill="${INK}" opacity=".5"/>
      <rect x="112" y="92" width="168" height="56" rx="12" fill="${IA}"/><rect x="128" y="108" width="120" height="6" rx="3" fill="${BG}"/><rect x="128" y="120" width="96" height="6" rx="3" fill="${BG}" opacity=".7"/><rect x="128" y="132" width="70" height="6" rx="3" fill="${BG}" opacity=".5"/>
      <path d="M86 118 l6 -14 l6 14 l14 6 l-14 6 l-6 14 l-6 -14 l-14 -6 z" fill="${INK}"/>`),
    // Fluxo automático: nós ligados por setas, com um robô no meio
    'automacoes-sem-codigo': frame(`<g fill="none" stroke="${INK}" stroke-width="2.5" opacity=".7"><path d="M74 90 H126"/><path d="M194 90 H246"/><path d="M160 58 V34 H260 V64"/></g>
      <rect x="30" y="68" width="44" height="44" rx="10" fill="${MID}"/><path d="M42 84 h20 M42 92 h14 M42 100 h18" stroke="${INK}" stroke-width="3"/>
      <rect x="126" y="58" width="68" height="64" rx="14" fill="${IA}"/><circle cx="148" cy="86" r="6" fill="${BG}"/><circle cx="172" cy="86" r="6" fill="${BG}"/><rect x="146" y="100" width="28" height="5" rx="2.5" fill="${BG}"/>
      <rect x="246" y="68" width="44" height="44" rx="22" fill="${MID}"/><path d="M256 90 l8 8 l16 -16" fill="none" stroke="${IA}" stroke-width="4" stroke-linecap="round"/>
      <rect x="244" y="138" width="46" height="18" rx="9" fill="${MID}"/><rect x="30" y="138" width="200" height="18" rx="9" fill="${MID}" opacity=".6"/>`),
    // Assistente pessoal: cartão com checklist e avatar do assistente
    'assistente-de-trabalho': frame(`<rect x="44" y="28" width="150" height="124" rx="14" fill="${MID}"/>
      ${[0, 1, 2, 3].map(i => `<rect x="60" y="${48 + i * 24}" width="14" height="14" rx="4" fill="${i < 3 ? IA : 'none'}" stroke="${IA}" stroke-width="2"/><rect x="84" y="${52 + i * 24}" width="${88 - i * 12}" height="6" rx="3" fill="${INK}" opacity="${i < 3 ? .8 : .4}"/>`).join('')}
      <circle cx="244" cy="80" r="40" fill="${IA}"/><rect x="222" y="66" width="44" height="26" rx="13" fill="${BG}"/><circle cx="236" cy="79" r="4" fill="${IA}"/><circle cx="252" cy="79" r="4" fill="${IA}"/>
      <path d="M244 40 v-10" stroke="${INK}" stroke-width="3"/><circle cx="244" cy="27" r="4" fill="${INK}"/><rect x="210" y="132" width="68" height="14" rx="7" fill="${MID}"/>`),
    // Transição de carreira: estrada que se bifurca com placas
    'rota-de-transicao-de-carreira': frame(`<path d="M150 180 C 150 130, 150 110, 120 70 L 80 20" fill="none" stroke="${MID}" stroke-width="34"/>
      <path d="M150 180 C 150 130, 160 110, 210 70 L 260 24" fill="none" stroke="${MID}" stroke-width="34"/>
      <path d="M150 180 C 150 130, 160 110, 210 70 L 260 24" fill="none" stroke="${CAR}" stroke-width="3" stroke-dasharray="8 8"/>
      <rect x="44" y="86" width="64" height="22" rx="4" fill="${INK}" opacity=".85"/><rect x="214" y="92" width="72" height="22" rx="4" fill="${CAR}"/><path d="M286 103 l10 0" stroke="${CAR}" stroke-width="4"/>
      <circle cx="260" cy="24" r="10" fill="${CAR}"/>`),
    // Currículo e perfil: documento, foto de perfil e lupa
    'curriculo-linkedin-entrevistas-ia': frame(`<rect x="52" y="22" width="120" height="146" rx="10" fill="${INK}"/>
      <circle cx="82" cy="54" r="16" fill="${CAR}"/><rect x="106" y="44" width="52" height="7" rx="3.5" fill="${BG}"/><rect x="106" y="57" width="36" height="6" rx="3" fill="${MID}"/>
      ${[0, 1, 2, 3, 4].map(i => `<rect x="68" y="${86 + i * 15}" width="${88 - (i % 2) * 22}" height="6" rx="3" fill="${MID}" opacity=".7"/>`).join('')}
      <circle cx="226" cy="100" r="40" fill="none" stroke="${CAR}" stroke-width="10"/><path d="M254 130 l26 26" stroke="${CAR}" stroke-width="12" stroke-linecap="round"/>
      <rect x="206" y="92" width="40" height="6" rx="3" fill="${INK}"/><rect x="206" y="104" width="28" height="6" rx="3" fill="${INK}" opacity=".6"/>`),
    // Promoção: apresentação com gráfico ascendente e púlpito
    'promocao-e-comunicacao-executiva': frame(`<rect x="40" y="26" width="170" height="104" rx="8" fill="${INK}"/>
      <path d="M58 110 L96 88 L126 96 L188 46" fill="none" stroke="${CAR}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M174 44 L190 44 L190 60" fill="none" stroke="${CAR}" stroke-width="6" stroke-linecap="round"/>
      <rect x="120" y="130" width="10" height="26" fill="${INK}" opacity=".6"/><rect x="96" y="154" width="58" height="8" rx="4" fill="${INK}" opacity=".6"/>
      <circle cx="252" cy="76" r="18" fill="${CAR}"/><path d="M224 150 q28 -60 56 0 z" fill="${MID}"/><rect x="226" y="120" width="52" height="40" rx="6" fill="${MID}"/>`),
    // De CLT a consultor: crachá à esquerda, seta, maleta e proposta à direita
    'de-clt-a-prestador-de-servicos': frame(`<rect x="36" y="44" width="70" height="96" rx="10" fill="${MID}"/><rect x="60" y="36" width="22" height="14" rx="4" fill="${INK}" opacity=".6"/>
      <circle cx="71" cy="80" r="14" fill="${INK}" opacity=".7"/><rect x="50" y="104" width="42" height="6" rx="3" fill="${INK}" opacity=".6"/><rect x="56" y="116" width="30" height="6" rx="3" fill="${INK}" opacity=".4"/>
      <path d="M122 92 H178" stroke="${CAR}" stroke-width="6" stroke-linecap="round"/><path d="M166 78 L182 92 L166 106" fill="none" stroke="${CAR}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="196" y="74" width="96" height="70" rx="10" fill="${CAR}"/><rect x="226" y="62" width="36" height="16" rx="5" fill="none" stroke="${CAR}" stroke-width="5"/><rect x="196" y="100" width="96" height="6" fill="${BG}" opacity=".35"/>
      <rect x="206" y="24" width="72" height="30" rx="6" fill="${INK}"/><rect x="216" y="34" width="40" height="5" rx="2.5" fill="${BG}"/><rect x="216" y="43" width="26" height="5" rx="2.5" fill="${BG}" opacity=".6"/>`),
    // Excel básico: grade com cabeçalho e uma célula de SOMA selecionada
    'excel-basico': frame(`<rect x="40" y="26" width="240" height="128" rx="8" fill="${INK}"/><rect x="40" y="26" width="240" height="22" rx="8" fill="${XL}"/>
      <text x="52" y="42" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="${BG}">fx  =SOMA(B2:B6)</text>
      ${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3].map(c => `<rect x="${48 + c * 58}" y="${56 + r * 18}" width="54" height="14" rx="2" fill="${MID}" opacity="${c === 0 ? .25 : .12}"/>`).join('')).join('')}
      <rect x="104" y="126" width="56" height="18" rx="3" fill="none" stroke="${XL}" stroke-width="3"/><rect x="110" y="132" width="34" height="6" rx="3" fill="${XL}"/>`),
    // Excel intermediário: tabela dinâmica alimentando um gráfico de barras
    'excel-intermediario': frame(`<rect x="32" y="34" width="122" height="112" rx="8" fill="${INK}"/>
      ${[0, 1, 2, 3, 4].map(r => `<rect x="42" y="${46 + r * 19}" width="56" height="11" rx="2" fill="${MID}" opacity=".25"/><rect x="104" y="${46 + r * 19}" width="40" height="11" rx="2" fill="${r === 4 ? XL : MID}" opacity="${r === 4 ? 1 : .25}"/>`).join('')}
      <path d="M160 90 H182" stroke="${INK}" stroke-width="4" stroke-dasharray="5 5"/>
      <rect x="190" y="34" width="98" height="112" rx="8" fill="${MID}"/>${[46, 78, 58, 92].map((h, i) => `<rect x="${202 + i * 20}" y="${134 - h}" width="14" height="${h}" rx="2" fill="${i === 3 ? XL : INK}" opacity="${i === 3 ? 1 : .7}"/>`).join('')}`),
    // Excel avançado: painel com indicador, linha e código de macro
    'excel-avancado': frame(`<rect x="28" y="24" width="176" height="132" rx="10" fill="${MID}"/>
      <path d="M52 96 a40 40 0 0 1 80 0" fill="none" stroke="${INK}" stroke-opacity=".3" stroke-width="12"/><path d="M52 96 a40 40 0 0 1 64 -32" fill="none" stroke="${XL}" stroke-width="12"/>
      <path d="M142 130 L158 112 L172 120 L190 90" fill="none" stroke="${XL}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="44" y="114" width="80" height="8" rx="4" fill="${INK}" opacity=".5"/><rect x="44" y="128" width="56" height="8" rx="4" fill="${INK}" opacity=".3"/>
      <rect x="214" y="40" width="80" height="100" rx="8" fill="${INK}"/><text x="224" y="62" font-family="Consolas, monospace" font-size="11" fill="${BG}">Sub</text><text x="224" y="78" font-family="Consolas, monospace" font-size="11" fill="${XL}">  For</text><text x="224" y="94" font-family="Consolas, monospace" font-size="11" fill="${BG}">  Next</text><text x="224" y="110" font-family="Consolas, monospace" font-size="11" fill="${BG}">End Sub</text>`)
  });
  // Capa genérica para cursos sem ilustração própria (por exemplo, os demonstrativos de homologação).
  window.NEXO_COVER_FALLBACK = frame(`<rect x="40" y="40" width="240" height="100" rx="12" fill="${MID}"/><path d="M120 116V64l40 40V64" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="120" cy="64" r="8" fill="${IA}"/><circle cx="160" cy="104" r="8" fill="${IA}"/><rect x="186" y="80" width="70" height="8" rx="4" fill="${INK}" opacity=".6"/>`);
})();
