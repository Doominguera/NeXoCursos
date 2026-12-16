const $=id=>document.getElementById(id);
async function api(path,body,method='POST'){const r=await fetch('/api/v1/'+path,{credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});if(!r.headers.get('content-type')?.includes('application/json'))throw Error('API indisponível');const d=await r.json();if(!r.ok)throw Error(d.error||'Operação indisponível');return d}
function locked(){ $('status').textContent='Acesso restrito. Use apenas dados fictícios.';globalThis.nexoOverview?.clear();globalThis.nexoMail?.clear();globalThis.nexoSupport?.clear(); resetAcademic(); $('management').hidden=true;$('logout').hidden=true;$('login').hidden=false;$('courseList').replaceChildren();$('studentList').replaceChildren();$('enrollmentList').replaceChildren();$('financeTotals').replaceChildren();$('financeStatus').textContent=''}
async function refresh(){const me=await api('me');if(me.role!=='admin')throw Error('Acesso restrito');globalThis.nexoOverview?.start(me,locked);globalThis.nexoMail?.start(me,locked);globalThis.nexoSupport?.start(me,locked);resetAcademic();for(const [path,id,key] of [['courses','courseList','title'],['students','studentList','email'],['enrollments','enrollmentList','title']]){const d=await api('admin/'+path);academicOptions(path,d.items);$(id).replaceChildren(...d.items.map(item=>{const li=document.createElement('li');li.textContent=path==='enrollments'?item.title+' — aluno '+item.user_id+' — versão '+item.version:item[key];if(path==='students'){const b=document.createElement('button');b.type='button';b.textContent='Emitir convite';let clearInvite=()=>{};b.onclick=async()=>{b.disabled=true;revoke.disabled=true;clearInvite();try{const d=await api('admin/invites',{userId:item.id});const field=document.createElement('input');field.readOnly=true;field.value=d.code;field.setAttribute('aria-label','Convite válido por dez minutos');const close=document.createElement('button');close.textContent='Ocultar';const copy=document.createElement('button');copy.type='button';copy.textContent='Copiar convite';copy.onclick=async()=>{try{await navigator.clipboard.writeText(field.value);$('status').textContent='Convite copiado. Compartilhe apenas com o destinatário.'}catch{$('status').textContent='Não foi possível copiar. Selecione o código manualmente.'}};const clear=()=>{field.value='';field.remove();close.remove();copy.remove()};clearInvite=clear;close.onclick=clear;li.append(field,copy,close);setTimeout(clear,Math.min(d.expiresIn,600)*1000)}catch(err){$('status').textContent=err.message}finally{b.disabled=false;revoke.disabled=false}};const revoke=document.createElement('button');revoke.type='button';revoke.textContent='Revogar convites';revoke.onclick=async()=>{if(!confirm('Revogar os convites ativos deste aluno?'))return;b.disabled=true;revoke.disabled=true;try{const d=await api('admin/invites',{userId:item.id},'DELETE');await refresh();$('status').textContent='Convites revogados: '+d.revoked}catch(err){$('status').textContent=err.message}finally{b.disabled=false;revoke.disabled=false}};li.append(b,revoke)}return li}))}$('financeTotals').replaceChildren();try{const params=new URLSearchParams();for(const [k,v] of new FormData($('financeFilters')))if(v)params.set(k,v);const query=params.size?'?'+params.toString():'';$('financeExport').href='/api/v1/admin/finance.csv'+query;const {totals}=await api('admin/finance'+query);const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});for(const [label,value] of [['Pedidos',String(totals.orders)],['Recebimentos',brl.format(totals.received_cents/100)],['Estornos',brl.format(totals.refunded_cents/100)],['Saldo líquido',brl.format(totals.net_cents/100)]]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;$('financeTotals').append(dt,dd)}$('financeStatus').textContent='Conciliação interna, sem extrato bancário'}catch{$('financeStatus').textContent='Indicadores financeiros indisponíveis'}$('management').hidden=false;$('logout').hidden=false;$('login').hidden=true;$('status').textContent='Sessão administrativa ativa'}
$('login').onsubmit=async e=>{e.preventDefault();try{await api('login',{code:e.target.elements.code.value});await refresh()}catch(err){locked();$('status').textContent=err.message}finally{e.target.reset()}};
$('logout').onclick=async()=>{try{await api('logout',{});locked();$('status').textContent='Sessão encerrada'}catch(err){$('status').textContent=err.message}};
for(const [id,key] of [['courses','title'],['students','email']])$(id).onsubmit=async e=>{e.preventDefault();try{await api('admin/'+id,{[key]:e.target.elements[key].value});e.target.reset();await refresh()}catch(err){$('status').textContent=err.message}};

$('financeFilters').onsubmit=e=>{e.preventDefault();refresh().catch(()=>locked())};

const planForm = $('plan'), creditForm = $('credit');
const versions = planForm.elements.versionId, enrollments = creditForm.elements.enrollmentId;
const activities = creditForm.elements.activityId;
let selectedPlan, cycle, revision = 0;
function resetAcademic() {
  revision++;
  cycle = selectedPlan = undefined;
  $('academic').open = false;
  planForm.reset();
  creditForm.reset();
  for (const field of [versions, enrollments, activities]) field.replaceChildren(new Option('Selecione', ''));
  $('academicStatus').textContent = $('planSummary').textContent = '';
}
function academicOptions(path, items) {
  if (path === 'courses') for (const v of items)
    versions.add(new Option(v.title + ' · versão ' + v.version, v.version_id));
  if (path === 'enrollments') for (const e of items)
    enrollments.add(new Option(e.title + ' · versão ' + e.version + ' · aluno ' + e.user_id, e.id));
}
planForm.elements.document.onchange = async event => {
  selectedPlan = undefined;
  planForm.elements.reviewed.checked = false;
  const [file] = event.target.files;
  const version = revision;
  try {
    if (!file || file.size > 1900000) throw Error();
    const plan = JSON.parse(await file.text());
    if (revision !== version || event.target.files[0] !== file) return;
    const total = plan.activities.reduce((sum, a) => sum + Number(a.minutes), 0);
    $('planSummary').textContent = plan.activities.length + ' atividades · ' + total + ' minutos · ' +
      plan.exams.length + ' avaliações';
    selectedPlan = plan;
  } catch { $('planSummary').textContent = 'Selecione um plano JSON válido de até 1,9 MB.'; }
};
versions.onchange = () => { planForm.elements.reviewed.checked = false; };
planForm.onsubmit = async event => {
  event.preventDefault();
  const version = revision;
  if (!selectedPlan) { $('academicStatus').textContent = 'Confira o arquivo do plano.'; return; }
  const button = planForm.querySelector('button');
  button.disabled = true;
  try {
    await api('admin/learning/plans', { versionId: versions.value, plan: selectedPlan });
    if (version !== revision) return;
    planForm.reset();
    selectedPlan = undefined;
    $('planSummary').textContent = '';
    $('academicStatus').textContent = 'Plano registrado. A publicação do curso permanece separada.';
  } catch (error) { if (version === revision) $('academicStatus').textContent = error.message; }
  finally { button.disabled = false; }
};
async function loadActivities() {
  const id = enrollments.value, version = revision;
  cycle = undefined;
  creditForm.elements.evidenceId.value = '';
  activities.replaceChildren(new Option('Selecione', ''));
  if (!id) return;
  try {
    const data = await api('admin/learning/enrollments/' + id);
    if (version !== revision || enrollments.value !== id) return;
    cycle = data.cycle;
    for (const a of data.items) activities.add(new Option('Ciclo ' + cycle + ' · ' + a.title + ' · ' + a.minutes + ' min', a.id));
    if (!data.items.length) $('academicStatus').textContent = 'Todas as atividades do ciclo foram validadas.';
  } catch (error) {
    if (version === revision && enrollments.value === id) $('academicStatus').textContent = error.message;
  }
}
enrollments.onchange = () => { $('academicStatus').textContent = ''; loadActivities(); };
creditForm.onsubmit = async event => {
  event.preventDefault();
  if (!cycle) return;
  const version = revision;
  const button = creditForm.querySelector('button');
  button.disabled = true;
  try {
    await api('admin/learning/credits', { enrollmentId: enrollments.value, activityId: activities.value,
      evidenceId: creditForm.elements.evidenceId.value, cycle });
    if (version !== revision) return;
    $('academicStatus').textContent = 'Atividade validada.';
    await loadActivities();
  } catch (error) { if (version === revision) $('academicStatus').textContent = error.message; }
  finally { button.disabled = false; }
};

refresh().catch(()=>locked());
