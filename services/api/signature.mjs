// Assinatura digital da NeXo Cursos por setor (pedido de 19/12/2026; kit de referência em producao/assinaturas).
// Reproduz o modelo do kit, inteiro: símbolo 34 × 34, "NeXo Cursos", o slogan nas duas linhas, divisória, nome de
// quem assina, cargo opcional, e-mail clicável e o site. Tabelas e estilos inline, largura de 320 px que encolhe em
// telas pequenas; nada é abreviado nem cortado. Este módulo só monta textos: quem escolhe o perfil de cada envio é
// services/api/senders.mjs.
import { LOGO_PNG_BASE64 } from './brand-logo.mjs';

export const LOGO_CID = 'marca-nexo@nexocursos.net.br';
export const SITE = 'https://nexocursos.net.br/';
export const SLOGAN = Object.freeze(['Conhecimento que transforma.', 'Educação que conecta você ao futuro.']);
// Perfis de partida, na ordem do kit (producao/assinaturas/Disparos/remetentes.json), com a finalidade de cada setor.
export const PROFILES = Object.freeze({
  atendimento: Object.freeze({ sector: 'Atendimento ao aluno', name: 'Suporte ao aluno', email: 'suporteNeXo@outlook.com', purpose: 'Contato público exibido no site.' }),
  comercial: Object.freeze({ sector: 'Comercial', name: 'Equipe Comercial', email: 'comercial@nexocursos.net.br', purpose: 'Dúvidas de compra, carrinhos e ofertas.' }),
  financeiro: Object.freeze({ sector: 'Financeiro', name: 'Equipe Financeira', email: 'financeiro@nexocursos.net.br', purpose: 'Pagamentos, cobranças e reembolsos.' }),
  suporte: Object.freeze({ sector: 'Suporte', name: 'Equipe de Suporte', email: 'suporte@nexocursos.net.br', purpose: 'Dúvidas do aluno e orientações de estudo.' }),
  contato: Object.freeze({ sector: 'Institucional', name: 'Equipe NeXo Cursos', email: 'contato@nexocursos.net.br', purpose: 'Boas-vindas e comunicação geral.' }),
  certificados: Object.freeze({ sector: 'Certificados', name: 'Equipe de Certificados', email: 'certificados@nexocursos.net.br', purpose: 'Emissão e verificação de certificados.' }),
  acesso: Object.freeze({ sector: 'Acesso à plataforma', name: 'Equipe de Acesso', email: 'acesso@nexocursos.net.br', purpose: 'Entrada na plataforma e recuperação da conta.' })
});
// Perfil usado quando o do setor ainda não foi confirmado: o contato público do site, que já recebe as respostas.
export const FALLBACK = 'atendimento';
export const SUPPORT = PROFILES.atendimento.email;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = text => String(text).replace(/[&<>"']/g, c => ESC[c]);
// Mesmo critério do editor do kit (sem espaços, sem caracteres de citação, domínio com ponto).
export const validEmail = text => typeof text === 'string' && text.length <= 120 &&
  /^[a-z0-9_+-]+(?:[.][a-z0-9_+-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(text);
// Texto de uma linha: sem caracteres de controle e sem espaços repetidos.
export const oneLine = text => String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();

// Problemas de um perfil, como [campo, mensagem]. Os limites são os do editor do kit (60, 120 e 55 caracteres).
export function profileProblems({ name, email, role }) {
  const out = [], n = oneLine(name), r = oneLine(role);
  if (n.length < 2 || n.length > 60) out.push(['name', 'Informe o nome da pessoa ou da equipe que vai assinar (de 2 a 60 caracteres).']);
  if (!validEmail(oneLine(email))) out.push(['email', 'Informe um endereço de e-mail válido para este remetente.']);
  if (r && (r.length < 2 || r.length > 55)) out.push(['role', 'O cargo ou setor tem de 2 a 55 caracteres.']);
  return out;
}

// Assinatura em HTML, com a mesma marcação do kit. "image" é a origem do símbolo: cid: nos envios, data: na prévia
// e na cópia para o Outlook. "draft" (editor) mostra o e-mail sem link enquanto ele não é um endereço válido.
export function signatureHtml({ name, email, role = '' }, { image = 'cid:' + LOGO_CID, greeting = false, draft = false } = {}) {
  const txt = "'Source Sans 3','Segoe UI',Arial,sans-serif";
  const title = "'Bricolage Grotesque','Segoe UI',Arial,sans-serif";
  const tab = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
  const table = 'border-spacing:0;border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;text-align:left;';
  const dark = 'bgcolor="#050B12"';
  const bg = 'background-color:#050B12;';
  const link = (url, style, text) => '<a href="' + esc(url) + '" style="' + style + '"><span style="' + style + '">' + text + '</span></a>';
  const m = 'font-family:' + txt + ';color:#2FD3DF;font-size:10.5pt;font-weight:600;text-decoration:none;';
  const mail = !draft || validEmail(email) ? link('mailto:' + email, m, esc(email)) : '<span style="' + m + '">' + esc(email || 'E-mail do remetente') + '</span>';
  return `<table ${tab} lang="pt-BR" width="320" style="${table}width:240pt;max-width:100%;font-family:${txt};">
${greeting ? '<tr><td style="padding:0 0 12px 0;font-family:' + txt + ';font-size:11pt;line-height:20px;color:#374352;">Atenciosamente,</td></tr>' : ''}
<tr><td ${dark} style="${bg}padding:17px 18px 0 18px;">
<table ${tab} width="100%" style="${table}width:100%;">
<tr>
<td width="34" valign="middle" ${dark} style="${bg}width:34px;padding:0;vertical-align:middle;"><a href="${SITE}" style="text-decoration:none;"><img src="${esc(image)}" alt="N" width="34" height="34" border="0" style="display:block;border:0;width:34px;height:34px;color:#FFFFFF;font-family:Arial,sans-serif;font-size:18px;"></a></td>
<td valign="middle" ${dark} style="${bg}padding:0 0 0 10px;vertical-align:middle;font-family:${title};font-size:15.84pt;line-height:25px;font-weight:700;letter-spacing:-0.42px;">${link(SITE, 'font-family:' + title + ';font-size:15.84pt;letter-spacing:-0.42px;font-weight:700;color:#FFFFFF;text-decoration:none;', 'NeXo Cursos')}</td>
</tr></table></td></tr>
<tr><td ${dark} style="${bg}padding:12px 18px 13px 18px;color:#C9D8E4;font-family:${txt};font-size:10.5pt;line-height:19px;mso-line-height-rule:at-least;"><span style="font-family:${title};font-size:11pt;color:#FFFFFF;font-weight:700;">${SLOGAN[0]}</span><br>${SLOGAN[1]}</td></tr>
<tr><td ${dark} style="${bg}padding:0 18px 0 18px;">
<table ${tab} width="100%" style="${table}width:100%;">
<tr><td ${dark} style="${bg}border-top:1px solid #0E3354;padding:12px 0 0 0;font-family:${txt};font-size:12pt;font-weight:bold;line-height:21px;color:#EEF5FA;word-break:normal;overflow-wrap:anywhere;">${esc(name || 'Nome do remetente')}</td></tr>
${role ? '<tr><td ' + dark + ' style="' + bg + 'padding:0 0 2px 0;font-family:' + txt + ';font-size:10pt;line-height:18px;color:#C9D8E4;">' + esc(role) + '</td></tr>' : ''}
<tr><td ${dark} style="${bg}padding:2px 0 0 0;font-family:${txt};font-size:10.5pt;line-height:19px;word-break:break-word;overflow-wrap:anywhere;">${mail}</td></tr>
<tr><td ${dark} style="${bg}padding:1px 0 16px 0;font-family:${txt};font-size:10pt;line-height:19px;">${link(SITE, 'font-family:' + txt + ';color:#C9D8E4;text-decoration:underline;font-size:10pt;', 'nexocursos.net.br')}</td></tr>
</table></td></tr></table>`;
}

// Alternativa em texto simples (mesma ordem do kit): NeXo Cursos, o slogan, quem assina, cargo, e-mail e o site.
export function signatureText({ name, email, role = '' }, { greeting = false } = {}) {
  return [greeting ? 'Atenciosamente,\n' : '', 'NeXo Cursos', SLOGAN[0] + ' ' + SLOGAN[1], '\n' + name, role, email, SITE].filter(Boolean).join('\n');
}

// Arquivo .htm para o Outlook (mesmo invólucro do kit, com marca de ordem de bytes para o Outlook ler os acentos).
export function outlookFile(profile, image = '../Marca/NeXo.png', greeting = true) {
  return '\uFEFF<!doctype html><html lang="pt-BR" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NeXo Cursos | Assinatura</title><!--[if gte mso 9]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]--></head><body style="margin:0;padding:0;">' +
    signatureHtml(profile, { image, greeting }) + '</body></html>';
}

export const LOGO_DATA_URI = 'data:image/png;base64,' + LOGO_PNG_BASE64;
export const logoAttachment = () => ({ content: LOGO_PNG_BASE64, filename: 'NeXo.png', type: 'image/png', disposition: 'inline', contentId: LOGO_CID });
// Na prévia do navegador o símbolo não vem anexado: a mesma marcação passa a usar a imagem embutida.
export const forBrowser = html => String(html).split('cid:' + LOGO_CID).join(LOGO_DATA_URI);

// Texto da mensagem em HTML: parágrafos separados por linha em branco, quebras simples viram <br>, endereços
// viram links e um código de seis dígitos sozinho no parágrafo ganha destaque. Tudo escapado.
const URL_RE = /https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]]/g;
function lineHtml(line) {
  let out = '', last = 0;
  for (const m of line.matchAll(URL_RE)) {
    out += esc(line.slice(last, m.index)) + '<a href="' + esc(m[0]) + '" style="color:#0B6E99;text-decoration:underline;word-break:break-all;">' + esc(m[0]) + '</a>';
    last = m.index + m[0].length;
  }
  return out + esc(line.slice(last));
}
export function textToHtml(text, small = false) {
  const p = small ? 'margin:0 0 10px 0;' : 'margin:0 0 16px 0;';
  return String(text ?? '').replace(/\r\n?/g, '\n').trim().split(/\n{2,}/).filter(b => b.trim()).map(block => {
    const b = block.trim();
    if (!small && /^\d{6}$/.test(b)) return `<p style="${p}font-family:Consolas,'Courier New',monospace;font-size:26px;line-height:32px;font-weight:700;letter-spacing:6px;color:#050B12;">${b}</p>`;
    return `<p style="${p}">` + b.split('\n').map(lineHtml).join('<br>') + '</p>';
  }).join('\n');
}

// Documento HTML do e-mail: texto, a assinatura uma única vez e, depois dela, os avisos obrigatórios (descadastro).
export function emailHtml({ subject, body, legal = '', signature }) {
  const font = "'Source Sans 3','Segoe UI',Arial,sans-serif";
  const notes = String(legal || '').trim();
  return '<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<meta name="x-apple-disable-message-reformatting">\n<title>' + esc(subject) + '</title>\n' +
    // Telas com menos de 360 px: a assinatura ocupa a largura da tela em vez de passar dela (programas que ignoram o
    // limite de largura das tabelas). Nos demais, vale a largura de 320 px do modelo.
    '<style>@media only screen and (max-width: 360px) { .nx-sign table { width: 100% !important; } }</style>\n</head>\n<body style="margin:0;padding:0;background-color:#FFFFFF;">\n' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;background-color:#FFFFFF;">\n<tr><td style="padding:24px 16px;">\n' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;width:100%;max-width:600px;">\n' +
    '<tr><td style="font-family:' + font + ';font-size:16px;line-height:24px;color:#1F2933;">\n' + textToHtml(body) + '\n</td></tr>\n' +
    '<tr><td class="nx-sign" style="padding:8px 0 0 0;">\n' + signature + '\n</td></tr>\n' +
    (notes ? '<tr><td style="padding:20px 0 0 0;font-family:' + font + ';font-size:13px;line-height:19px;color:#5B6675;">\n' + textToHtml(notes, true) + '\n</td></tr>\n' : '') +
    '</table>\n</td></tr>\n</table>\n</body>\n</html>';
}

// Mensagem completa de um perfil: texto simples e HTML com a mesma ordem (texto, assinatura, avisos), a imagem
// inline do símbolo e o endereço de resposta do perfil.
export function letter({ subject, body, legal = '', profile }) {
  const who = { name: oneLine(profile.name), email: oneLine(profile.email), role: oneLine(profile.role) };
  const text = [String(body ?? '').trim(), signatureText(who), String(legal || '').trim()].filter(Boolean).join('\n\n');
  return { subject, text, html: emailHtml({ subject, body, legal, signature: signatureHtml(who) }), attachments: [logoAttachment()], replyTo: who.email };
}
