export function summaryCsv(totals){
 const fields=['orders','received_cents','refunded_cents','net_cents'];
 if(!totals||fields.some(k=>!Number.isSafeInteger(totals[k])||totals[k]<0))throw Error('Invalid financial totals');
 const money=n=>String(Math.floor(n/100))+','+String(n%100).padStart(2,'0');
 return '\uFEFFIndicador;Valor\r\nPedidos;'+totals.orders+'\r\nRecebimentos (BRL);'+money(totals.received_cents)+'\r\nEstornos (BRL);'+money(totals.refunded_cents)+'\r\nSaldo líquido (BRL);'+money(totals.net_cents)+'\r\n';
}
