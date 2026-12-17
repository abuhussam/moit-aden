'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function editor(admin,showroomPlan){
 const by=id=>document.getElementById(id),dialog=by('v33GasEditor'),dirControl=by('v33GasDir'),dateControl=by('v33GasDate'),body=by('v33GasRows'),station=by('v33GasStation'),status=by('v33GasStatus'),agents=by('v33GasAgents'),zero=by('v33GasZero'),reason=by('v33GasReason');
 const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'],role=admin?'admin':'directorate',contract='v33-gas-collaboration-v1',statuses=['صرف طبيعي','موقف','تغطية مربع وكيل','معرض الشركة'],mutable=['loc','phone','qty','status','notes'];
 let currentVerified=false,scope=null,base=null,rows=[],registry=null,selectionEpoch=0,core=null,localRevision=0,localGeneration=0,dirty=false,busy=false,pending=null,savedReceipt=null,timer=null,saving=null,session='',destroyed=false;
 const clone=x=>structuredClone(x),err=code=>Object.assign(Error(code),{code}),currentDir=()=>by('directorateSelect')?.value||'',currentDate=()=>by('visitDateInput')?.value||'',today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Aden'}),token=dir=>admin?window.__moitOpsToken:moitDirSession(dir),validScope=(d,t)=>dirs.includes(d)&&/^\d{4}-\d{2}-\d{2}$/.test(t)&&t<=today();
 const stable=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
 const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(x)))),b=>b.toString(16).padStart(2,'0')).join('');
 const code=e=>/^[A-Z0-9_]{3,80}$/.test(e?.code||e?.message||'')?(e.code||e.message):'REQUEST_FAILED';
 const authorized=()=>dialog.open&&scope&&session&&session===token(scope.directorate)&&(admin||scope.directorate===currentDir()&&scope.date===currentDate());
 const say=(state,msg)=>{status.dataset.state=state;status.textContent=msg;};
 const node=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const draftScope=(dir,date)=>({directorate:dir,date,shift:'v33-gas-editor-'+role,cloudReportId:'',cloudRevision:0});
 const draftId='gas-collab-'+role;
 const endpoint=()=>document.querySelector('meta[name=moit-v54-production-endpoint]')?.content;
 const emptyRow=()=>({clientId:crypto.randomUUID(),agent:'',loc:'',phone:'',qty:null,status:'صرف طبيعي',notes:''});
 function setBusy(x){busy=x;for(const id of ['v33Recovery','v33Recover','v33Find','v33GasRead','v33GasCommit','v33GasSaveLocal','v33GasClose','v33GasAdd','v33GasInsertShowrooms','v33GasAddAgents','v33GasAgents','v33GasZero','v33GasStation','v33GasReason','v33GasRegistryOpen','v33GasUseInDistrict']){const n=by(id);if(n)n.disabled=x;}for(const n of body.querySelectorAll('input,select,button'))n.disabled=x||!!pending;for(const id of ['v33GasAdd','v33GasInsertShowrooms','v33GasAddAgents','v33GasAgents','v33GasZero','v33GasStation','v33GasReason'])by(id).disabled=x||!!pending;dirControl.disabled=x||!admin;dateControl.disabled=x||!admin;}
 function quantity(value){if(value===null||value==='')return null;const raw=String(value).trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c));if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw err('INVALID_QUANTITY');return Number(raw);}
 function summary(){let sum=0,missing=0;try{for(const r of rows){const n=quantity(r.qty);if(n===null)missing++;else sum+=n;}if(!Number.isSafeInteger(sum))throw err('TOTAL_MISMATCH');by('v33GasTotal').textContent=missing?'مجموع الكميات المعروفة: '+sum+' | كميات غير مرصودة: '+missing:'الإجمالي: '+(rows.length?sum:zero.checked?'0':'غير مرصود');}catch(_){by('v33GasTotal').textContent='راجع الكميات قبل الاعتماد';}}
 function changed(){
  dirty=true;summary();clearTimeout(timer);
  const key=scope;
  timer=setTimeout(function saveWhenIdle(){
   if(key!==scope||!authorized()||!dirty||pending)return;
   if(busy){timer=setTimeout(saveWhenIdle,350);return;}
   void persist().catch(e=>{if(key===scope)say('ERROR','لم يتأكد حفظ المسودة: '+code(e));});
  },350);
 }
 function render(){
  body.replaceChildren();
  for(const row of rows){
   const tr=node('tr');tr.dataset.rowId=row.gasRowId||row.clientId;
   for(const k of ['agent','loc','phone','qty','status','notes']){
    const td=node('td'),input=node(k==='status'?'select':'input');input.dataset.field=k;input.setAttribute('aria-label',({agent:'الوكيل',loc:'العنوان',phone:'الجوال',qty:'الكمية',status:'الحالة',notes:'الملاحظات'})[k]);if(k!=='status')input.type='text';if(k==='qty')input.inputMode='numeric';if(k==='phone')input.inputMode='tel';
    if(k==='status'){const values=[...statuses];if(row.status&&!values.includes(row.status))values.push(row.status);for(const v of values)input.append(new Option(v,v));}
    input.value=row[k]??(k==='loc'?row.addr??'':'');if(k==='agent'&&(row.gasRowId||row.agentId))input.readOnly=true;
    input.addEventListener('input',()=>{if(!authorized()||busy||pending)return;row[k]=k==='qty'?input.value:input.value;changed();});
    td.append(input);tr.append(td);
   }
   const controls=node('td');
   for(const q of [50,100,150,200]){const b=node('button',String(q));b.type='button';b.addEventListener('click',()=>{if(!authorized()||busy||pending)return;row.qty=q;tr.querySelector('[data-field=qty]').value=String(q);changed();});controls.append(b);}
   const remove=node('button','حذف الصف');remove.type='button';remove.addEventListener('click',()=>{if(!authorized()||busy||pending||!confirm('حذف صف التوزيع فقط؟ لن يحذف الوكيل من السجل.'))return;rows=rows.filter(x=>x!==row);render();changed();});controls.append(remove);tr.append(controls);body.append(tr);
  }
  summary();
 }
 async function request(payload){
  if(!authorized()||!navigator.onLine)throw err(!navigator.onLine?'OFFLINE':'AUTH_REQUIRED');
  const t=session,scopeRef=scope,ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),45000);
  try{const r=await fetch(endpoint(),{method:'POST',body:JSON.stringify({...payload,sessionToken:t}),signal:ctrl.signal});const j=await r.json();if(!authorized()||session!==t||scope!==scopeRef)throw err('SCOPE_CHANGED');if(!r.ok||j.status!=='success')throw err(j.code||'HTTP_ERROR');return j;}finally{clearTimeout(tm);}
 }
 function checkHead(j){
  if(j.contract!==contract||j.directorate!==scope.directorate||j.visitDate!==scope.date||!Number.isSafeInteger(j.revision)||j.revision<0||typeof j.reportFound!=='boolean'||j.reportFound!==(j.revision>0)||j.reportFound!==Boolean(j.reportId)||!['FOUND','NOT_FOUND_CONFIRMED','UNKNOWN'].includes(j.gasState)||!Array.isArray(j.gasRows)||j.gasRows.length>500||typeof j.gasStation!=='string'||!(/^[a-f0-9]{64}$/.test(j.gasHash))||j.gasFound!==(j.gasState==='UNKNOWN'?null:j.gasState==='FOUND')||j.gasRows.some(r=>!r||typeof r.gasRowId!=='string'||!r.gasRowId||!(r.qty===null||Number.isSafeInteger(r.qty)&&r.qty>=0))||new Set(j.gasRows.map(r=>r.gasRowId)).size!==j.gasRows.length)throw err('INVALID_GAS_HEAD');
  // A partial response cannot authorize a create, or replace a local draft.
  if(!(j.gasTotal===null||Number.isSafeInteger(j.gasTotal)&&j.gasTotal>=0)
    ||j.gasState==='NOT_FOUND_CONFIRMED'&&(j.gasRows.length||j.gasStation.trim()||j.gasTotal!==null)
    ||j.gasState==='FOUND'&&!j.reportFound
    ||j.gasRows.some(r=>typeof r.agent!=='string'||!r.agent.trim()))throw err('INVALID_GAS_HEAD');
  if(j.reportFound&&(typeof j.reportId!=='string'||j.reportId.trim().length<8))throw err('INVALID_GAS_HEAD');
  // Collaborative revisions carry exact quantities. Do not infer missing
  // totals for legacy reports whose observation contract was different.
  if(j.metadata?.lastOperationId&&j.gasState==='FOUND'){
   const sum=j.gasRows.some(r=>r.qty===null)?null:j.gasRows.reduce((s,r)=>s+r.qty,0);
   if(sum!==j.gasTotal)throw err('INVALID_GAS_HEAD');
  }
  return j;
 }
 function fromHead(j){const receipt=savedReceipt?.reportId===j.reportId&&savedReceipt?.revision<=j.revision?savedReceipt:null;base=clone(j);rows=clone(j.gasRows);station.value=j.gasStation;zero.checked=j.gasState==='FOUND'&&j.gasRows.length===0&&j.gasTotal===0&&j.observation==='observedZero';reason.value='';pending=null;savedReceipt=receipt;dirty=false;render();}
 function draftState(){return {directorate:scope.directorate,visitDate:scope.date,shift:scope.shift,cloudReportId:'',cloudRevision:0,role,base:clone(base),rows:clone(rows),gasStation:station.value,zero:zero.checked,reason:reason.value,dirty,pending:clone(pending),receipt:clone(savedReceipt)};}
 async function ensureCore(){
  if(!core){const namespace=(await hash(endpoint())).slice(0,24);core=await MoitV3DraftCore.create('MOIT_V33_GasEditor_Protected_'+namespace);}return core;
 }
 async function persist(){
  if(!authorized())throw err('AUTH_REQUIRED');
  const key=scope,previous=saving;
  // Reserve the queue position before opening IDB. Two callers must never
  // snapshot the same expected revision while the previous save is finishing.
  const task=(async()=>{
   if(previous)await previous;
   const store=await ensureCore();
   if(!authorized()||key!==scope)throw err('SCOPE_CHANGED');
   const state=draftState(),revision=localRevision,generation=localGeneration+1;
   await store.save({scope:key,draftId,expectedRevision:revision,generation,state});const back=await store.restore(key,draftId);if(!back||stable(back.state)!==stable(state)||back.revision!==revision+1)throw err('LOCAL_READBACK_MISMATCH');if(scope===key){localRevision=back.revision;localGeneration=back.generation;}return true;})();
  saving=task;try{return await task;}finally{if(saving===task)saving=null;}
 }
 async function loadLocal(){
  const key=scope,store=await ensureCore(),r=await store.restore(key,draftId);if(!authorized()||scope!==key)throw err('SCOPE_CHANGED');localRevision=r?.revision||0;localGeneration=r?.generation||0;
  if(!r)return false;const d=r.state;if(d.directorate!==scope.directorate||d.visitDate!==scope.date||d.shift!==scope.shift||d.role!==role||!Array.isArray(d.rows)||d.rows.length>500)throw err('LOCAL_SCOPE_MISMATCH');
  base=d.base?checkHead(d.base):null;rows=clone(d.rows);station.value=d.gasStation||'';zero.checked=d.zero===true;reason.value=d.reason||'';dirty=!!d.dirty;pending=d.pending||null;savedReceipt=d.receipt||null;render();return true;
 }
 let publicWatch=null,choiceVersion=0;
 function describeSelection(){
  const panel=by('v33SelectedNames');
  const selected=[...agents.selectedOptions];
  panel.hidden=!selected.length;
  panel.replaceChildren(...selected.map(o=>{
   const line=node('div',o.textContent);line.dir='rtl';return line;
  }));
 }
 agents.addEventListener('change',describeSelection);
 function stopWatching(){publicWatch?.close();publicWatch=null;}
 async function refreshChoices(){
  stopWatching();
  const version=++choiceVersion,epoch=selectionEpoch,dir=scope?.directorate;registry=null;agents.replaceChildren();describeSelection();if(!authorized())return;
  const display=r=>{if(version!==choiceVersion||!authorized()||epoch!==selectionEpoch||dir!==scope.directorate||!r||r.dir!==dir||r.enabled!==true||!Array.isArray(r.rows))return;registry=r;const selected=new Set([...agents.selectedOptions].map(o=>o.value));agents.replaceChildren(...r.rows.filter(a=>a.directorate===dir&&a.status==='ACTIVE').map(a=>{const o=new Option(a.name+' — '+(a.type==='showroom'?'معرض الشركة':'وكيل')+' — '+(a.addr||'')+' ['+a.agentId.slice(-8)+']',a.agentId);o.selected=selected.has(a.agentId);return o;}));filterChoices();describeSelection();};
  if(!admin){display(v33PublicRuntime.visible(dir));try{await v33PublicRuntime.hydrate(dir);display(v33PublicRuntime.visible(dir));if(navigator.onLine){await refreshCentralGasAgents(false,true);display(v33PublicRuntime.visible(dir));}}catch(_){}return;}
  if(v54AgentRegistry.token===session&&v54AgentRegistry.enabled)display({dir,enabled:true,contract:'gas-agent-v2',readAt:v54AgentRegistry.receivedAt,rows:v54AgentRegistry.rows.filter(a=>a.directorate===dir)});
  // Reuse same public store namespace. Only the server-authorized public projection. Never write administrative data.
  let store=null;try{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint())),ns='moit-aden-v33-'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('').slice(0,32);store=MoitV33PublicRegistry.create({namespace:ns,allowBusinessContacts:true});if(!registry&&version===choiceVersion&&authorized()&&epoch===selectionEpoch){
   publicWatch=store;
   store.subscribe((notice,source)=>{
    if(source!=='remote'||!authorized()||epoch!==selectionEpoch||publicWatch!==store)return;
    if(notice.kind==='policy'||notice.scope===dir){
     registry=null;agents.replaceChildren();describeSelection();void refreshChoices();
    }
   });
   const cached=await store.read(dir);if(cached.snapshot)display({dir,enabled:true,contract:'gas-agent-v2',readAt:cached.snapshot.lastSuccessfulSyncAt,rows:cached.snapshot.rows});}}catch(_){}
  try{if(navigator.onLine){const j=await request({action:'agent_registry_read'});if(j.centralWriteContract==='gas-agent-v2'&&j.enabled===true&&Array.isArray(j.rows)){const r={dir,enabled:true,contract:'gas-agent-v2',readAt:Date.now(),rows:j.rows.filter(a=>a.directorate===dir)};display(r);}}}catch(_){}finally{if(publicWatch!==store)store?.close();}
 }
 function refreshStations(){const list=by('v33GasStations');list.replaceChildren(...(window.MoitStationRegistry?.names()||[]).map(v=>new Option(v,v)));void window.MoitStationRegistry?.refresh?.().then(()=>{if(authorized())list.replaceChildren(...window.MoitStationRegistry.names().map(v=>new Option(v,v)));}).catch(()=>{});}
 function addAgent(a){if(rows.length>=500)throw err('LIMIT');rows.push({...emptyRow(),agent:a.name,agentId:a.agentId,agentRevision:a.revision,agentType:a.type,loc:a.addr||'',phone:a.phone||'',status:a.type==='showroom'?'معرض الشركة':'صرف طبيعي'});}
 function plan(){
  if(!base||!['FOUND','NOT_FOUND_CONFIRMED'].includes(base.gasState))throw err('GAS_HEAD_REQUIRED');const prior=new Map(base.gasRows.map(r=>[r.gasRowId,r])),changes=[],ids=new Set();
  for(const r of rows){if(r.gasRowId){if(ids.has(r.gasRowId)||!prior.has(r.gasRowId))throw err('ROW_CONFLICT');ids.add(r.gasRowId);const old=prior.get(r.gasRowId),fields={};for(const k of mutable){const v=k==='qty'?quantity(r[k]):String(r[k]??(k==='loc'?r.addr??'':'')).trim(),o=k==='qty'?quantity(old[k]):String(old[k]??(k==='loc'?old.addr??'':'')).trim();if(v!==o)fields[k]=v;}if(Object.keys(fields).length)changes.push({kind:'update',rowId:r.gasRowId,fields});}
   else{const fields={agent:String(r.agent||'').trim(),loc:String(r.loc||'').trim(),phone:String(r.phone||'').trim(),qty:quantity(r.qty),status:r.status,notes:String(r.notes||'').trim()};if(!fields.agent||!statuses.includes(fields.status))throw err('INVALID_ROW');if(r.agentId){fields.agentId=r.agentId;fields.agentRevision=r.agentRevision;fields.agentType=r.agentType;}changes.push({kind:'add',fields});}}
  for(const id of prior.keys())if(!ids.has(id))changes.push({kind:'remove',rowId:id});
  if(!rows.length&&!zero.checked||rows.length&&zero.checked)throw err('CONFIRMATION_REQUIRED');if(rows.length&&!station.value.trim())throw err('STATION_REQUIRED');if(!reason.value.trim())throw err('REASON_REQUIRED');
  const payload={action:'gas_section_patch_v33',directorate:scope.directorate,visitDate:scope.date,baseRevision:base.revision,baseReportId:base.reportId,baseGasHash:base.gasHash,intent:base.gasFound?'edit':'create',operationId:'G33-'+crypto.randomUUID(),changes,confirmNoDistribution:zero.checked,reason:reason.value.trim()};
  if(station.value.trim()!==base.gasStation)payload.gasStation=station.value.trim();
  if(!changes.length&&!own(payload,'gasStation')&&!payload.confirmNoDistribution)throw err('NO_CHANGES');
  return payload;
 }
 async function payloadHash(p){const {operationId,...rest}=p;return hash({...rest,source:role});}
 function receiptOK(r,p,h){return r?.status==='success'&&r.state==='COMMITTED'&&r.contract===contract&&r.section==='gas'&&r.operationId===p.operationId&&r.directorate===p.directorate&&r.visitDate===p.visitDate&&r.revision===p.baseRevision+1&&typeof r.reportId==='string'&&r.reportId.length>=8&&(!p.baseReportId||p.baseReportId===r.reportId)&&r.payloadHash===h&&r.auditLogged===true&&r.evidenceFailedCount===0&&/^[a-f0-9]{64}$/.test(r.gasHash);}
 async function readCurrent(force=false){
  if(pending)throw err('PENDING_OPERATION');if(dirty&&!force){if(!confirm('حفظ نسخة استرداد مستقلة من المسودة قبل تحميل الكشف الحالي؟'))return;const archived=draftState(),archiveId=draftId+'-recovery-'+Date.now()+'-'+crypto.randomUUID(),store=await ensureCore();await store.save({scope,draftId:archiveId,expectedRevision:0,generation:1,state:archived});const back=await store.restore(scope,archiveId);if(!back||stable(back.state)!==stable(archived))throw err('LOCAL_READBACK_MISMATCH');await listRecovery();}
  currentVerified=false; say('LOADING','جارٍ قراءة الكشف المعتمد…');const j=checkHead(await request({action:'gas_section_read_v33',directorate:scope.directorate,visitDate:scope.date}));
  if(savedReceipt&&(j.reportId!==savedReceipt.reportId||j.revision<savedReceipt.revision||
    j.revision===savedReceipt.revision&&j.gasHash!==savedReceipt.gasHash))throw err('RECEIPT_MISMATCH');
  fromHead(j);await persist();currentVerified=true;delete status.dataset.readError;say(j.gasState,j.gasState==='FOUND'?'كشف موجود — مراجعة '+j.revision+(j.authority?' — معتمد من غرفة العمليات':''):j.gasState==='NOT_FOUND_CONFIRMED'?'لا يوجد كشف غاز مؤكد لهذا النطاق':'حالة الرصد غير مؤكدة؛ لا اعتماد قبل المراجعة');
 }
 async function commit(){
  if(!authorized())throw err('AUTH_REQUIRED');if(!navigator.onLine)throw err('OFFLINE');
  // A recovered draft or a failed refresh is not evidence of the current
  // revision. Keep local edits intact and reconcile before any new write.
  // Pending operations must still take the receipt recovery path below.
  if(!pending&&base&&!currentVerified){
   if(dirty)await persist();
   const j=checkHead(await request({action:'gas_section_read_v33',directorate:scope.directorate,visitDate:scope.date}));
   if(j.reportId!==base.reportId||j.revision!==base.revision||j.gasHash!==base.gasHash||j.gasState!==base.gasState
     ||savedReceipt&&(j.reportId!==savedReceipt.reportId||j.revision<savedReceipt.revision||j.revision===savedReceipt.revision&&j.gasHash!==savedReceipt.gasHash))throw err('REVISION_CONFLICT');
   currentVerified=true;
  }
  if(!pending){const p=plan();if(!confirm('اعتماد التغييرات المحددة لكشف '+p.directorate+' / '+p.visitDate+'؟'))return;pending={payload:p,hash:await payloadHash(p)};dirty=true;}
  // A retry after a failed local transaction must also pass durable readback.
  // Reuse the exact operation id and payload on every attempt.
  await persist();
  const {payload:p,hash:h}=pending;if(await payloadHash(p)!==h||p.directorate!==scope.directorate||p.visitDate!==scope.date)throw err('PENDING_HASH_MISMATCH');
  say('SENDING','جارٍ التحقق من العملية نفسها…');
  let receipt;
  try{
   const prior=await request({action:'operation_status',operationId:p.operationId});
   if(prior.found&&prior.state==='COMMITTED')receipt=prior.receipt;
   else{if(!(prior.found===false&&prior.state==='NOT_FOUND')&&!(prior.found===true&&prior.operationId===p.operationId&&prior.payloadHash===h&&['STAGED','PREPARED','PARTIAL_COMMIT'].includes(prior.state)))throw err('OPERATION_STATE_UNKNOWN');receipt=await request(p);}
   if(!receiptOK(receipt,p,h))throw err('RECEIPT_MISMATCH');
   savedReceipt=receipt;pending=null;dirty=false;currentVerified=false;await persist();say('COMMITTED','تم الاعتماد المركزي بإيصال مطابق؛ جارٍ تحميل الأحدث');
   try{await readCurrent(true);}catch(_){say('COMMITTED','تم الاعتماد؛ أعد تحميل الكشف قبل أي تعديل جديد');base=null;}
   if(admin&&typeof syncFromCloud==='function')void syncFromCloud();
  }catch(e){
   currentVerified=false;
   if(pending&&['REVISION_CONFLICT','GAS_ALREADY_EXISTS','GAS_NOT_FOUND','VALIDATION_ERROR','AGENT_CONFLICT','ROW_CONFLICT','FEATURE_DISABLED','UNKNOWN_ACTION','CONFIRMATION_REQUIRED','LIMIT','CELL_TOO_LARGE','FORBIDDEN','GAS_STATE_UNKNOWN'].includes(code(e))){
    try{const q=await request({action:'operation_status',operationId:p.operationId});if(q.found===false&&q.state==='NOT_FOUND'){pending=null;await persist();}}catch(_){}
   }
   throw e;
  }
 }
 async function run(fn){if(busy||!authorized())return;setBusy(true);try{await fn();}catch(e){say(['REVISION_CONFLICT','GAS_ALREADY_EXISTS','ROW_CONFLICT'].includes(code(e))?'CONFLICT':pending?'PENDING':'ERROR',code(e)==='GAS_ALREADY_EXISTS'?'يوجد كشف معتمد لهذا التاريخ؛ احفظ المسودة وحمّل الكشف الحالي':('لم يتأكد الاعتماد: '+code(e)+' — المسودة محفوظة فقط عند ظهور تأكيد الحفظ المحلي'));}finally{setBusy(false);}}
 async function switchScope(d,t){if(!validScope(d,t))throw err('INVALID_SCOPE');if(!admin&&(d!==currentDir()||t!==currentDate()))throw err('SCOPE_CHANGED');if(!token(d))throw err('AUTH_REQUIRED');if(scope&&dirty){if(!confirm('حفظ المسودة الحالية محليًا والانتقال إلى نطاق جديد؟')){dirControl.value=scope.directorate;dateControl.value=scope.date;return;}await persist();}
  currentVerified=false;selectionEpoch++;agents.replaceChildren();describeSelection();by('v33Find').value='';scope=draftScope(d,t);session=token(d);dirControl.value=d;dateControl.value=t;base=null;rows=[];registry=null;pending=null;savedReceipt=null;dirty=false;station.value='';reason.value='';zero.checked=false;render();
  await listRecovery();const restored=await loadLocal();if(restored&&(dirty||pending)){say('OFFLINE_CACHED',pending?'عملية تحتاج تحققًا؛ استأنف نفس العملية':'مسودة محلية — حمّل الكشف الحالي قبل الاعتماد عند التعارض');}else if(navigator.onLine)await readCurrent(true);else say(restored?'OFFLINE_CACHED':'UNKNOWN','لا اتصال؛ لا يوجد تأكيد خادمي جديد');
  void refreshChoices();refreshStations();
 }
 function clear(){currentVerified=false;stopWatching();selectionEpoch++;by('v33Recovery').replaceChildren();by('v33Find').value='';clearTimeout(timer);scope=null;session='';base=null;rows=[];pending=null;savedReceipt=null;registry=null;body.replaceChildren();agents.replaceChildren();describeSelection();station.value='';reason.value='';zero.checked=false;dirty=false;dialog.close();}
 async function open(){if(dialog.open)return;const d=admin?dirControl.value||dirs[0]:currentDir(),t=admin?dateControl.value||today():currentDate();
  if(!validScope(d,t)){showToast('حدد المديرية والتاريخ أولاً','⚠️');return;}
  if(!token(d)&&!admin&&navigator.onLine){await window.promptCloudPinBeforeSubmit(d,'توثيق المديرية لتحرير كشف الغاز المشترك');}
  if(!token(d)){showToast('يلزم توثيق الجلسة أولاً','⚠️');return;}
  dialog.showModal();scope=draftScope(d,t);session=token(d);setBusy(true);
  try{delete status.dataset.readError;await switchScope(d,t);}catch(e){status.dataset.readError=code(e);say('ERROR','تعذر تحميل الكشف: '+code(e)+'؛ لا يمكن اعتماده دون قراءة مؤكدة');void refreshChoices();refreshStations();}finally{setBusy(false);}
 }
 by('v33OpenGasEditor').addEventListener('click',()=>void open());
 for(const d of dirs)dirControl.append(new Option(d,d));dateControl.value=today();dateControl.max=today();dirControl.disabled=!admin;dateControl.disabled=!admin;
 by('v33GasRead').addEventListener('click',()=>void run(()=>readCurrent()));
 by('v33GasCommit').addEventListener('click',()=>void run(commit));
 by('v33GasSaveLocal').addEventListener('click',()=>void run(async()=>{await persist();say('LOCAL_DURABLE','تم حفظ المسودة محليًا فقط — لم تعتمد سحابيًا');}));
 by('v33GasClose').addEventListener('click',()=>void run(async()=>{if(dirty||pending)await persist();clear();}));
 dialog.addEventListener('cancel',e=>{e.preventDefault();by('v33GasClose').click();});
 for(const e of [dirControl,dateControl])e.addEventListener('change',()=>void run(async()=>{
  try{await switchScope(dirControl.value,dateControl.value);}
  finally{if(scope){dirControl.value=scope.directorate;dateControl.value=scope.date;}}
 }));
 for(const e of [station,reason,zero])e.addEventListener('input',()=>{if(authorized()&&!pending&&!busy)changed();});
 by('v33GasAdd').addEventListener('click',()=>{if(!authorized()||busy||pending||zero.checked||rows.length>=500)return;rows.push(emptyRow());render();changed();});
 by('v33GasAddAgents').addEventListener('click',()=>{if(!authorized()||busy||pending||zero.checked||!registry)return;const ids=[...agents.selectedOptions].map(o=>o.value),chosen=ids.map(id=>registry.rows.find(a=>a.agentId===id&&a.directorate===scope.directorate&&a.status==='ACTIVE')).filter(Boolean);
 if(!ids.length||chosen.length!==ids.length||new Set(ids).size!==ids.length||chosen.some(a=>!Number.isSafeInteger(a.revision)||a.revision<1||!['showroom','agent'].includes(a.type)))return say('ERROR','راجع الاختيار ومراجعة السجل');
 const fresh=chosen.filter(a=>!rows.some(r=>r.agentId===a.agentId));
 if(fresh.some(a=>rows.some(r=>!r.agentId&&norm(r.agent)===norm(a.name))))return say('ERROR','يوجد اسم تاريخي مطابق بلا معرّف. راجع الهوية قبل الإضافة');
 if(rows.length+fresh.length>500)return say('ERROR','لا تتسع الدفعة كاملة');
 for(const a of fresh)addAgent(a);if(fresh.length){render();changed();}say('SELECTION','تمت إضافة '+fresh.length+' وتخطي '+(chosen.length-fresh.length)+' موجودة');});
 by('v33GasInsertShowrooms').addEventListener('click',()=>{if(!authorized()||busy||pending||zero.checked)return;const result=showroomPlan({scope:scope.directorate,registry,rows:rows.map(r=>({agent:r.agent,agentId:r.agentId,empty:false})),normalize:s=>String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ')});if(result.state==='CONFIRMED_EMPTY'){say('EMPTY_CONFIRMED','لا توجد معارض نشطة في آخر سجل مؤكد للمديرية');return;}if(result.state!=='READY'){say('ERROR',result.state==='CAPACITY'?'لا تتسع الدفعة كاملة':'لا تتوفر قائمة معارض مؤكدة');return;}for(const a of result.add)addAgent(a);render();if(result.add.length)changed();});
 by('v33GasRegistryOpen').addEventListener('click',()=>void run(async()=>{
  const key=scope,t=session,modal=by(admin?'ga2Dialog':'districtAgentRegistryDialog');
  if(!modal)throw err('REGISTRY_UNAVAILABLE');
  await persist();if(!authorized()||key!==scope)throw err('SCOPE_CHANGED');
  clear();if(admin){by('ga2Filter').value=key.directorate;by('ga2Search').value='';}
  const back=()=>{if(!dialog.open&&t===token(key.directorate)&&(admin||key.directorate===currentDir()&&key.date===currentDate()))void open();};
  modal.addEventListener('close',back,{once:true});by(admin?'ga2Open':'districtAgentRegistryBtn').click();
 }));
 const norm=s=>String(s||'').normalize('NFKC').replace(/[ًٌٍَُِّْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/\s+/g,' ').trim().toLowerCase();
 function filterChoices(){const q=norm(by('v33Find').value);for(const o of agents.options)o.hidden=!!q&&!norm(o.text+' '+o.value).includes(q);}
 by('v33Find').addEventListener('input',filterChoices);
 async function listRecovery(){
  const key=scope,db=await ensureCore(),all=await db.listDrafts();if(!authorized()||key!==scope)throw err('SCOPE_CHANGED');
  const ids=all.filter(x=>x.scope[0]===key.directorate&&x.scope[1]===key.date&&x.scope[2]===key.shift&&x.draftId.startsWith(draftId+'-recovery-')).map(x=>x.draftId).sort().reverse();
  by('v33Recovery').replaceChildren(...ids.map((id,i)=>new Option('نسخة '+(i+1)+' · '+id.slice(-8),id)));
 }
 by('v33Recover').addEventListener('click',()=>void run(async()=>{
  const id=by('v33Recovery').value,key=scope;
  if(!id||pending||dirty)throw err('LOAD_CURRENT_FIRST');
  const db=await ensureCore(),r=await db.restore(key,id),d=r?.state;
  if(!id.startsWith(draftId+'-recovery-')||!authorized()||scope!==key||d?.role!==role||d.directorate!==key.directorate||d.visitDate!==key.date||d.shift!==key.shift||d.pending||!Array.isArray(d.rows)||d.rows.length>500)throw err('LOCAL_SCOPE_MISMATCH');
  const old=d.base?checkHead(d.base):null;
  if(!confirm('استعادة المسودة بمراجعتها الأصلية '+(old?.revision??'غير مؤكدة')+'؟ لن تدمج مع المراجعة الحالية '+(base?.revision??'—')))return;
  currentVerified=false;base=old;rows=clone(d.rows);station.value=d.gasStation;zero.checked=d.zero;reason.value=d.reason;savedReceipt=d.receipt||null;dirty=true;render();await persist();say('RECOVERED','استعيدت المسودة محليًا بمراجعتها الأصلية. راجع الفروقات');
 }));
 if(!admin)by('v33GasUseInDistrict').addEventListener('click',()=>void run(async()=>{
  if(!base?.reportFound||base.gasState!=='FOUND'||dirty||pending)throw err('LOAD_COMMITTED_GAS_FIRST');
  const key=scope,check=()=>{if(!authorized()||key!==scope)throw err('SCOPE_CHANGED');};
  if(window.__moitDirectSubmitBusy||window.__moitOutboxCancelling)throw err('BUSY');
  const data=await request({action:'read_data',directorate:key.directorate,days:'all'});
  const match=data.reports?.filter(x=>x.directorate===key.directorate&&x.visitDate===key.date);
  if(match?.length!==1||match[0].reportId!==base.reportId||match[0].revision!==base.revision||!Array.isArray(data.evidenceRows))throw err('REVISION_CONFLICT');
  const rec=match[0],snapshot=MoitReportIntegrity.cloud(rec,data.evidenceRows);
  if(!confirm('تحميل التقرير المركزي الكامل '+key.directorate+' / '+key.date+' مراجعة '+base.revision+'؟ ستُحفظ نسخة استرداد للنموذج المحلي ثم يستبدل بالسجل المركزي. أعد تطبيق أي مدخلات محلية بعد المراجعة.'))return;
  if(!await window.moitBackupDistrictSnapshotDurable('history-restore'))throw err('STORAGE_BACKUP_FAILED');
  check();const latest=checkHead(await request({action:'gas_section_read_v33',directorate:key.directorate,visitDate:key.date}));
  if(latest.gasHash!==base.gasHash||latest.reportId!==base.reportId||latest.revision!==base.revision)throw err('REVISION_CONFLICT');
  check();window.applyFullFormState(snapshot);window.__loadedCloudBase=rec;
  if(window.MoitV3Primary&&!await window.MoitV3Primary.flushCurrent())throw err('RESTORE_SAVE_FAILED');
  check();clear();showToast('حُمّل التقرير مع الغاز المعتمد. راجع الأقسام الناقصة قبل الإرسال','✅');
 }));
 if(admin)window.v33ImportReviewedGas=async(d,t,st,input,isCurrent)=>{
  if(dialog.open||busy||!validScope(d,t)||!token(d)||!isCurrent())throw err('SCOPE_CHANGED');
  const auth=token(d);dirControl.value=d;dateControl.value=t;await open();
  if(!authorized()||session!==auth||scope.directorate!==d||scope.date!==t||!isCurrent())throw err('SCOPE_CHANGED');
  if(dirty||pending){say('CONFLICT','يوجد عمل محلي. راجعه قبل إعادة الاستيراد');return 'HELD';}
  // A prior cached revision is insufficient for a reviewed import. Never
  // fall back to the unrestricted legacy importer after a failed fresh read.
  if(base&&(status.dataset.readError||!navigator.onLine||!['FOUND','NOT_FOUND_CONFIRMED'].includes(status.dataset.state))){
   say('ERROR','تعذر تأكيد الكشف الحالي. أعد تحميله قبل استيراد الفروق.');
   throw err('GAS_HEAD_REQUIRED');
  }
  if(!base){
   const legacy=['UNKNOWN_ACTION','FEATURE_DISABLED'].includes(status.dataset.readError);
   clear();if(legacy&&isCurrent()&&token(d)===auth)return 'LEGACY';
   throw err('GAS_HEAD_REQUIRED');
  }
  if(base.gasState==='UNKNOWN'||!Array.isArray(input)||!input.length)throw err('GAS_HEAD_REQUIRED');
  const next=clone(rows),diff=[],seen=new Set();
  for(const r of input){
   const name=String(r.agent||'').trim(),k=norm(name),matches=next.filter(x=>norm(x.agent)===k);
   if(!k||seen.has(k)||matches.length>1||r.agentId&&matches[0]?.agentId!==r.agentId)throw err('AMBIGUOUS_IDENTITY');
   seen.add(k);
   if(!Number.isSafeInteger(r.qty)||r.qty<0||!statuses.includes(r.status))throw err('INVALID_ROW');
   const x=matches[0]||{...emptyRow(),agent:name};
   if(!matches.length){next.push(x);diff.push('إضافة '+name);}
   for(const f of mutable){
    const value=f==='qty'?r.qty:String(r[f]??(f==='loc'?r.addr:'')??'').trim();
    if(value===''||value===(x[f]??(f==='loc'?x.addr:'')))continue;
    diff.push(name+' · '+({qty:'الكمية',loc:'العنوان',phone:'الجوال',notes:'الملاحظات',status:'الحالة'})[f]+' '+(x[f]??'—')+' ← '+value);x[f]=value;
   }
  }
  if(st!==base.gasStation)diff.push('المحطة '+base.gasStation+' ← '+st);
  if(next.length>500)throw err('LIMIT');
  if(!diff.length){say('FOUND','لا توجد فروق');return 'HELD';}
  if(!confirm('مراجعة '+base.revision+' · الاحتفاظ بالصفوف الأخرى. راجع تطابق الأسماء مع الهوية ثم أكّد نقل الفروق للمحرر دون إرسال.\n'+diff.join('\n')))return 'HELD';
  if(!isCurrent()||!authorized()||auth!==session)throw err('SCOPE_CHANGED');
  rows=next;station.value=st;zero.checked=false;reason.value='مراجعة كشف مستورد';dirty=true;render();await persist();say('LOCAL_DURABLE','حفظت الفروق محليًا. راجع الصفوف ثم اعتمد');return 'REVIEW';
 };
 window.addEventListener('moit-session-cleared',()=>{if(dialog.open&&!authorized())clear();});
 const guard=setInterval(()=>{if(dialog.open&&!authorized())clear();},500);window.addEventListener('pagehide',()=>{clearInterval(guard);core?.close();},{once:true});
}
const markup='<dialog id="v33GasEditor" dir="rtl" style="width:min(96vw,1100px);max-height:92vh;border:1px solid #cbd5e1;border-radius:16px;padding:16px;color:#102a4e;background:#fff"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px"><h2 style="font-size:20px;font-weight:900">إدخال / تعديل كشف الغاز المشترك</h2><button type="button" id="v33GasClose">إغلاق</button></div><div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0"><label>المديرية <select id="v33GasDir"></select></label><label>التاريخ <input type="date" id="v33GasDate"></label><button type="button" id="v33GasRead">تحميل الكشف الحالي</button><button type="button" id="v33GasRegistryOpen">إدارة / إضافة وكيل أو معرض</button></div><p id="v33GasStatus" role="status" aria-live="polite" style="padding:8px;background:#f1f5f9"></p><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0"><label>المحطة <input id="v33GasStation" list="v33GasStations" maxlength="300"><datalist id="v33GasStations"></datalist></label><label><input type="checkbox" id="v33GasZero"> تأكيد عدم التوزيع</label></div><input id="v33Find" type="search" aria-label="بحث الوكلاء والمعارض" placeholder="بحث بالاسم أو المعرّف"><label>اختيار الوكلاء من السجل <select id="v33GasAgents" aria-describedby="v33SelectedNames" multiple size="4" style="display:block;max-width:100%;width:100%"></select></label><div hidden id="v33SelectedNames" aria-live="polite" style="max-height:8em;overflow:auto;overflow-wrap:anywhere;white-space:normal;line-height:1.7;padding:4px 8px;background:#f1f5f9"></div><div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0"><button type="button" id="v33GasAddAgents">إضافة المحددين</button><button type="button" id="v33GasInsertShowrooms">🏢 إدراج معارض الشركة</button><button type="button" id="v33GasAdd">صف يدوي جديد</button></div><div role="region" aria-label="صفوف توزيع الغاز" tabindex="0" style="overflow:auto;max-height:45vh"><table style="min-width:800px;width:100%;border-collapse:collapse"><thead><tr><th>الوكيل / المعرض</th><th>العنوان</th><th>الجوال</th><th>الكمية</th><th>الحالة</th><th>الملاحظات</th><th>إجراء</th></tr></thead><tbody id="v33GasRows"></tbody></table></div><p id="v33GasTotal" style="font-weight:900;margin:10px 0"></p><label>سبب / مرجع التعديل <input id="v33GasReason" maxlength="300"></label><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"><select id="v33Recovery" aria-label="مسودات الاسترداد"></select><button type="button" id="v33Recover">استعادة نسخة</button><button type="button" id="v33GasSaveLocal">حفظ مسودة محلية</button><button type="button" id="v33GasCommit" style="background:#0f766e;color:#fff">اعتماد مركزي / استئناف العملية</button><button type="button" id="v33GasUseInDistrict">استكمال التقرير اليومي</button></div></dialog><style>#v33GasEditor input,#v33GasEditor select{border:1px solid #cbd5e1;border-radius:6px;padding:6px;max-width:100%}#v33GasEditor button{border:1px solid #cbd5e1;border-radius:7px;padding:6px 10px;font-weight:700}#v33GasEditor td,#v33GasEditor th{border:1px solid #cbd5e1;padding:4px}#v33GasEditor td input,#v33GasEditor td select{width:100%;min-width:85px}#v33GasEditor::backdrop{background:#0b1c3699}</style>';
function enhance(index,ops){
 const coreStart=index.indexOf('/* V3 draft storage foundation. Not enabled in production UI until cutover qualification. */'),endMarker='global.MoitV3DraftCore=Object.freeze({create});\n})(globalThis);',coreEnd=index.indexOf(endMarker,coreStart);assert(coreStart>0&&coreEnd>coreStart,'existing draft core anchor');
 const core=index.slice(coreStart,coreEnd+endMarker.length),store=fs.readFileSync(path.join(__dirname,'../v33-public-registry-store.js'),'utf8'),plan=require('./v33-showroom-insertion.cjs').plan.toString();
 function one(html,admin){
  const anchor=admin?'<button id="opsOpenGasOcrBtn"':'<button id="addShowroomGasRowBtn"';
  assert.equal(html.split(anchor).length,2,'manual gas editor button anchor');html=html.replace(anchor,'<button type="button" id="v33OpenGasEditor" class="rounded-xl bg-[#102a4e] text-white px-3 py-2 text-xs font-black">إدخال / تعديل كشف الغاز</button>'+anchor);
  const end=html.lastIndexOf('</body>');assert(end>0,'body anchor');
  const panel=admin?markup.replace('<button type="button" id="v33GasUseInDistrict">استكمال التقرير اليومي</button>',''):markup;
  const content=panel+(admin?'<script id="v33-ops-draft-core">'+core+'</script><script id="v33-ops-public-registry">'+store+'</script>':'')+'<script id="v33-shared-gas-editor">document.addEventListener("DOMContentLoaded",()=>('+editor.toString()+')('+admin+',('+plan+')));</script>';
  return html.slice(0,end)+content+html.slice(end);
 }
 const anchor='const head=await v562SectionRead(dir,dt,token);if(token!==window.__moitOpsToken||ocrModal.classList.contains(\'hidden\'))return;';
 assert.equal(ops.split(anchor).length,2,'OCR guarded route');
 ops=ops.replace(anchor,()=>`if(typeof window.v33ImportReviewedGas!=='function')throw Error('محرر الغاز غير جاهز');
            const result=await window.v33ImportReviewedGas(dir,dt,station,reviewedRows,()=>token===window.__moitOpsToken&&!ocrModal.classList.contains('hidden'));
            if(result!=='LEGACY'){if(result==='REVIEW')closeOcr();return;}
            `+anchor);
 return {index:one(index,false),ops:one(ops,true)};
}
module.exports={enhance};
