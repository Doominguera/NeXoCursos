const $ = name => document.getElementById(name);
const id = new URL(location.href).searchParams.get('id')?.trim().toLowerCase() || '';
const validId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/.test(id);

function statusMessage(text, kind) {
  $('status').textContent = text;
  $('status').dataset.kind = kind;
}
async function verify(file) {
  if (!validId) return statusMessage('Identificador inválido.', 'error');
  $('identifier').textContent = id;
  $('file').disabled = true;
  statusMessage('Consultando o registro…', '');
  try {
    const response = await fetch('/api/v1/certificates/' + id + '/verify', { cache: 'no-store', credentials: 'omit' });
    if (response.status === 404) return statusMessage('Registro não encontrado.', 'error');
    if (!response.ok) throw Error();
    const record = await response.json();
    if (record.status !== 'demo') {
      $('comparison').hidden = true;
      return statusMessage(record.status === 'revoked' ? 'Certificado revogado.' : 'Assinatura inválida.', 'error');
    }
    $('comparison').hidden = false;
    if (!file) return statusMessage('Registro encontrado e assinatura conferida. Se quiser, selecione o PDF para comparar com o registro.', 'success');
    if (file.size > 750000) return statusMessage('O tamanho do arquivo não corresponde ao registro.', 'error');
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const hex = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
    if (hex === record.pdfSha256) statusMessage('O PDF corresponde ao certificado registrado.', 'success');
    else statusMessage('O PDF não corresponde ao registro.', 'error');
  } catch { statusMessage('Consulta indisponível. Tente novamente.', 'error'); }
  finally { $('file').disabled = false; }
}
$('file').onchange = () => verify($('file').files[0]);
$('lookup').onsubmit = event => {
  const value = $('code').value.trim().toLowerCase();
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/.test(value)) {
    event.preventDefault();
    $('comparison').hidden = true;
    statusMessage('Identificador inválido. Confira o código de 36 caracteres.', 'error');
    return;
  }
  $('code').value = value;
};
if (id) {
  if (validId) $('code').value = id;
  verify();
}
