// Verificação pública de certificados: pelo identificador do QR Code (?id=) ou pelo código impresso (?codigo=).
// Mostra a situação e os dados da conclusão, com o CPF mascarado. Nenhum dado pessoal vai no endereço.
const $ = name => document.getElementById(name);
const params = new URL(location.href).searchParams;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/;
const normalizeCode = value => {
  const raw = String(value || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  return /^NX[0-9A-Z]{8}$/.test(raw) ? 'NX-' + raw.slice(2, 6) + '-' + raw.slice(6) : '';
};
const id = (params.get('id') || '').trim().toLowerCase();
const code = normalizeCode(params.get('codigo'));

function statusMessage(text, kind) {
  $('status').textContent = text;
  $('status').dataset.kind = kind;
}
const longDate = iso => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};
function show(record) {
  const valid = record.status === 'valid';
  $('result').hidden = false;
  $('result').dataset.status = record.status;
  $('result-badge').textContent = valid ? 'Certificado válido' : 'Certificado revogado';
  $('r-name').textContent = record.name;
  $('r-cpf').textContent = record.cpf;
  const trail = record.kind === 'trilha';
  $('result-title').textContent = trail ? 'Certificado de conclusão de trilha' : 'Certificado de conclusão';
  $('r-course-label').textContent = trail ? 'Trilha' : 'Curso';
  $('r-course').textContent = record.course;
  $('r-trail-row').hidden = !trail;
  $('r-trail').replaceChildren(...(trail ? record.trail : []).map(title => Object.assign(document.createElement('li'), { textContent: title })));
  $('r-hours').textContent = record.hours + ' horas';
  $('r-date').textContent = longDate(record.completedAt);
  $('r-code').textContent = record.code;
  $('r-issuer').textContent = record.issuer;
  $('r-note').textContent = valid ? (trail ? 'Emitido pela NeXo Cursos para quem concluiu todos os cursos da trilha, cada um com certificado de conclusão válido. A carga horária soma as horas desses certificados, contando cada curso uma vez.'
    : 'Emitido pela NeXo Cursos para quem concluiu o curso e foi aprovado na avaliação final.')
    : 'Este certificado foi revogado pela NeXo Cursos' + (record.revokedAt ? ' em ' + longDate(record.revokedAt) : '') + ' e não tem mais validade.';
  statusMessage(valid ? 'Registro encontrado: certificado válido.' : 'Registro encontrado: certificado revogado.', valid ? 'success' : 'error');
  $('code').value = record.code;
}
async function lookup(path) {
  $('result').hidden = true;
  statusMessage('Consultando o registro…', '');
  try {
    const response = await fetch(path, { cache: 'no-store', credentials: 'omit' });
    if (response.status === 404) return statusMessage('Nenhum certificado encontrado com este código. Confira as letras e os números.', 'error');
    if (response.status === 400) return statusMessage('Código inválido. Ele tem o formato NX-0000-0000.', 'error');
    if (!response.ok) throw Error();
    const record = await response.json();
    if (record.kind === 'conclusao' || record.kind === 'trilha') return show(record);
    legacy(record);
  } catch { statusMessage('Consulta indisponível no momento. Tente de novo.', 'error'); }
}
// Registros do modelo anterior (assinatura de teste): mantém a comparação do PDF com o manifesto.
let legacyRecord = null;
function legacy(record) {
  legacyRecord = record;
  $('identifier').textContent = id;
  if (record.status !== 'demo') {
    $('comparison').hidden = true;
    return statusMessage(record.status === 'revoked' ? 'Certificado revogado.' : 'Assinatura inválida.', 'error');
  }
  $('comparison').hidden = false;
  statusMessage('Registro encontrado e assinatura conferida. Se quiser, selecione o PDF para comparar com o registro.', 'success');
}
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file || !legacyRecord) return;
  if (file.size > 750000) return statusMessage('O tamanho do arquivo não corresponde ao registro.', 'error');
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
  statusMessage(hex === legacyRecord.pdfSha256 ? 'O PDF corresponde ao certificado registrado.' : 'O PDF não corresponde ao registro.', hex === legacyRecord.pdfSha256 ? 'success' : 'error');
};
$('lookup').onsubmit = event => {
  event.preventDefault();
  const value = $('code').value.trim();
  const asCode = normalizeCode(value);
  if (asCode) { location.assign('/certificado?codigo=' + asCode); return; }
  if (UUID.test(value.toLowerCase())) { location.assign('/certificado?id=' + value.toLowerCase()); return; }
  $('result').hidden = true;
  statusMessage('Código inválido. Ele tem o formato NX-0000-0000, impresso no certificado.', 'error');
  $('code').focus();
};
if (id) {
  if (UUID.test(id)) void lookup('/api/v1/certificates/' + id + '/verify');
  else statusMessage('Identificador inválido. Use o código impresso no certificado.', 'error');
} else if (code) void lookup('/api/v1/certificates/code/' + code);
else if (params.get('codigo')) statusMessage('Código inválido. Ele tem o formato NX-0000-0000.', 'error');
else statusMessage('Informe o código impresso no certificado.', '');
