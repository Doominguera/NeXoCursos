import QRCode from 'qrcode-terminal/vendor/QRCode/index.js';
import levels from 'qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel.js';

export function image(payload) {
  const qr = new QRCode(-1, levels.M);
  qr.addData(payload);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
  }
  const side = size + 8;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + side + ' ' + side +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' + path + '"/></svg>';
  return 'data:image/svg+xml;base64,' + btoa(svg); // SVG só com ASCII; funciona no Node e no Worker
}

// Matriz do QR Code (correção de erro nível M) para desenhar em vetor, por exemplo no PDF do certificado.
export function matrix(payload) {
  const qr = new QRCode(-1, levels.M);
  qr.addData(payload);
  qr.make();
  const size = qr.getModuleCount();
  return { size, dark: (y, x) => qr.isDark(y, x) };
}
