export function financeFilter(url){
 const p=new URL(url).searchParams;
 for(const k of p.keys())if(!['status','provider'].includes(k)||p.getAll(k).length!==1)throw Error('Filtro inválido');
 const clauses=[],values=[];
 if(p.has('status')){const s=p.get('status');if(!['pending','confirmed','cancelled'].includes(s))throw Error('Status inválido');clauses.push('status=?');values.push(s)}
 if(p.has('provider')){const s=p.get('provider');if(!/^[a-zA-Z0-9_-]{1,40}$/.test(s))throw Error('Provedor inválido');clauses.push('provider=?');values.push(s)}
 return {where:clauses.length?' WHERE '+clauses.join(' AND '):'',values};
}
