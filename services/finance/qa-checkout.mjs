export async function qaCheckout(req,env,user){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(env.NEXO_ENV!=='homologacao'||env.PIX_QA_ENABLED!=='true')return reply({error:'Não encontrado'},404);
 if(user?.role!=='student')return reply({error:'Acesso negado'},403);
 if(req.method!=='GET')return reply({error:'Método não permitido'},405);
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(env.PIX_QA_KEY||'')||!env.PIX_QA_REFERENCE)return reply({error:'Configuração indisponível'},503);
 return reply({mode:'simulation',amountCents:1990,currency:'BRL',keyMasked:env.PIX_QA_KEY.slice(0,4)+'…'+env.PIX_QA_KEY.slice(-4),referenceConfigured:true,warning:'HOMOLOGAÇÃO — NÃO REALIZE PAGAMENTOS'});
}
