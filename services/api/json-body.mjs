// Limite em bytes também quando não há Content-Length. O webhook usa o texto original.
export async function readBody(req, limit) {
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
      Number(req.headers.get('content-length')) > limit || !req.body) return null;
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    if (size > limit) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}
