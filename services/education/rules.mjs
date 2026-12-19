// Carga horária por nível (pedido de 19/12/2026): iniciante 20 h, intermediário 40 h e avançado 60 h. O plano
// acadêmico de uma versão precisa somar ao menos a carga do nível do curso; sem nível conhecido, a menor delas.
export const LEVEL_HOURS=Object.freeze({Iniciante:20,'Intermediário':40,'Avançado':60});
export const POLICY=Object.freeze({minMinutes:20*60,pass:7,regular:3,recovery:2});
export function nextState(regular,recovery,score){
if(!Number.isInteger(regular)||!Number.isInteger(recovery)||regular<0||regular>3||recovery<0||recovery>2||!Number.isFinite(score)||score<0||score>10||regular+recovery===0||(recovery>0&&regular!==3))throw new Error('Tentativa inválida');
return score>=7?'approved':recovery===2?'restart':regular===3?'recovery':'review';
}
export function validRecovery(level,questions){return questions.length===10&&new Set(questions.map(q=>q.id)).size===10&&[-1,0,1].every((d,i)=>questions.filter(q=>q.level===level+d).length===[5,4,1][i]);}
export function validHours(activities,minMinutes=POLICY.minMinutes){return activities.length>0&&activities.every(a=>Number.isSafeInteger(a.minutes)&&a.minutes>0&&a.justification?.trim())&&activities.reduce((s,a)=>s+a.minutes,0)>=minMinutes;}
