// Configurações da Administração: situação do envio de e-mails (sem conteúdo), ambiente e revisão publicada.
import { mailMode, mask } from './mail.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

export async function settingsAdmin(req, env, user) {
  if (user?.role !== 'admin') return json({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return json({ error: 'Método não permitido' }, 405);
  const mode = mailMode(env);
  const { results } = await env.DB.prepare(`SELECT kind,destination,provider,status,created_at AS createdAt FROM mail_deliveries
    ORDER BY created_at DESC, rowid DESC LIMIT 20`).all();
  return json({
    mail: { mode, ready: mode !== 'none', sender: mode === 'cloudflare' ? mask(env.MAIL_FROM) : null },
    deliveries: results,
    environment: env.NEXO_ENV === 'production' ? 'production' : 'homologacao',
    revision: /^[a-f0-9]{40}$/.test(env.QA_REVISION ?? '') ? env.QA_REVISION : null
  });
}
