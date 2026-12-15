'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function editor(admin,showroomPlan){
 const by=id=>document.getElementById(id),dialog=by('v33GasEditor'),dirControl=by('v33GasDir'),dateControl=by('v33GasDate'),body=by('v33GasRows'),station=by('v33GasStation'),status=by('v33GasStatus'),agents=by('v33GasAgents'),zero=by('v33GasZero'),reason=by('v33GasReason');
 const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'],role=admin?'admin':'directorate',contract='v33-gas-collaboration-v1',statuses=['صرف طبيعي','موقف','تغطية مربع وكيل','معرض الشركة'],mutable=['loc','phone','qty','status','notes'];
 let scope=null,base=null,rows=[],registry=null,selectionEpoch=0,core=null,localRevision=0,localGeneration=0,dirty=false,busy=false,pending=null,savedReceipt=null,timer=null,saving=null,session='',destroyed=false;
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
 function setBusy(x){busy=x;for(const id of ['v33GasRead','v33GasCommit','v33GasSaveLocal','v33GasClose','v33GasAdd','v33GasInsertShowrooms','v33GasAddAgents','v33GasAgents','v33GasZero','v33GasStation','v33GasReason','v33GasRegistryOpen','v33GasUseInDistrict']){const n=by(id);if(n)n.disabled=x;}for(const n of body.querySelectorAll('input,select,button'))n.disabled=x||!!pending;for(const id of ['v33GasAdd','v33GasInsertShowrooms','v33GasAddAgents','v33GasAgents','v33GasZero','v33GasStation','v33GasReason'])by(id).disabled=x||!!pending;dirControl.disabled=x||!admin;dateControl.disabled=x||!admin;}
 function quantity(value){if(value===null||value==='')return null;const raw=String(value).trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c));if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw err('INVALID_QUANTITY');return Number(raw);}
 function summary(){let sum=0,missing=0;try{for(const r of rows){const n=quantity(r.qty);if(n===null)missing++;else sum+=n;}if(!Number.isSafeInteger(sum))throw err('TOTAL_MISMATCH');by('v33GasTotal').textContent=missing?'مجموع الكميات المعروفة: '+sum+' | كميات غير مرصودة: '+missing:'الإجمالي: '+(rows.length?sum:zero.checked?'0':'غير مرصود');}catch(_){by('v33GasTotal').textContent='راجع الكميات قبل الاعتماد';}}
 function changed(){dirty=true;summary();clearTimeout(timer);timer=setTimeout(()=>{if(authorized()&&!busy)void persist().catch(e=>say('ERROR','لم يتأكد حفظ المسودة: '+code(e)));},350);}
 function render(){
  body.replaceChildren();
  for(const row of rows){
   const tr=node('tr');tr.dataset.rowId=row.gasRowId||row.clientId;
   for(const k of ['agent','loc','phone','qty','status','notes']){
    const td=node('td'),input=node(k==='status'?'select':'input');input.dataset.field=k;input.setAttribute('aria-label',({agent:'الوكيل',loc:'العنوان',phone:'الجوال',qty:'الكمية',status:'الحالة',notes:'الملاحظات'})[k]);if(k!=='status')input.type='text';
    if(k==='status'){const values=[...statuses];if(row.status&&!values.includes(row.status))values.push(row.status);for(const v of values)input.append(new Option(v,v));}
    input.value=row[k]??(k==='loc'?row.addr??'':'');if(k==='agent'&&(row.gasRowId||row.agentId))input.readOnly=true;
    input.addEventListener('input',()=>{if(!authorized()||busy||pending)return;row[k]=k==='qty'?input.value:input.value;changed();});
    td.append(input);tr.append(td);
   }
   const controls=node('td');
   for(const q of [50,100,150,200]){const b=node('button',String(q));b.type='button';b.addEventListener('click',()=>{if(!authorized()||busy||pending)return;row.qty=q;render();changed();});controls.append(b);}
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
  return j;
 }
 function fromHead(j){base=clone(j);rows=clone(j.gasRows);station.value=j.gasStation;zero.checked=j.gasState==='FOUND'&&j.gasRows.length===0&&j.gasTotal===0&&j.observation==='observedZero';reason.value='';pending=null;savedReceipt=null;dirty=false;render();}
 function draftState(){return {directorate:scope.directorate,visitDate:scope.date,shift:scope.shift,cloudReportId:'',cloudRevision:0,role,base:clone(base),rows:clone(rows),gasStation:station.value,zero:zero.checked,reason:reason.value,dirty,pending:clone(pending),receipt:clone(savedReceipt)};}
 async function ensureCore(){
  if(!core){const namespace=(await hash(endpoint())).slice(0,24);core=await MoitV3DraftCore.create('MOIT_V33_GasEditor_Protected_'+namespace);}return core;
 }
 async function persist(){
  if(!authorized())throw err('AUTH_REQUIRED');
  if(saving)await saving;
  const key=scope,state=draftState(),store=await ensureCore(),revision=localRevision,generation=localGeneration+1;
  const task=(async()=>{await store.save({scope:key,draftId,expectedRevision:revision,generation,state});const back=await store.restore(key,draftId);if(!back||stable(back.state)!==stable(state)||back.revision!==revision+1)throw err('LOCAL_READBACK_MISMATCH');if(scope===key){localRevision=back.revision;localGeneration=back.generation;}return true;})();
  saving=task;try{return await task;}finally{if(saving===task)saving=null;}
 }
 async function loadLocal(){
  const store=await ensureCore(),r=await store.restore(scope,draftId);localRevision=r?.revision||0;localGeneration=r?.generation||0;
  if(!r)return false;const d=r.state;if(d.role!==role||!Array.isArray(d.rows)||d.rows.length>500)throw err('LOCAL_SCOPE_MISMATCH');
  base=d.base?checkHead(d.base):null;rows=clone(d.rows);station.value=d.gasStation||'';zero.checked=d.zero===true;reason.value=d.reason||'';dirty=!!d.dirty;pending=d.pending||null;savedReceipt=d.receipt||null;render();return true;
 }
 async function refreshChoices(){
  const epoch=selectionEpoch,dir=scope?.directorate;registry=null;agents.replaceChildren();if(!authorized())return;
  const display=r=>{if(!authorized()||epoch!==selectionEpoch||dir!==scope.directorate||!r||r.dir!==dir||r.enabled!==true||!Array.isArray(r.rows))return;registry=r;const selected=new Set([...agents.selectedOptions].map(o=>o.value));agents.replaceChildren(...r.rows.filter(a=>a.directorate===dir&&a.status==='ACTIVE').map(a=>{const o=new Option(a.name+' — '+(a.type==='showroom'?'معرض الشركة':'وكيل')+' — '+(a.addr||'')+' ['+a.agentId.slice(-8)+']',a.agentId);o.selected=selected.has(a.agentId);return o;}));};
  if(!admin){display(v33PublicRuntime.visible(dir));try{await v33PublicRuntime.hydrate(dir);display(v33PublicRuntime.visible(dir));if(navigator.onLine){await refreshCentralGasAgents(false,true);display(v33PublicRuntime.visible(dir));}}catch(_){}return;}
  if(v54AgentRegistry.token===session&&v54AgentRegistry.enabled)display({dir,enabled:true,contract:'gas-agent-v2',readAt:v54AgentRegistry.receivedAt,rows:v54AgentRegistry.rows.filter(a=>a.directorate===dir)});
  // Reuse same public store namespace. Only names, never authenticated data.
  let store=null;try{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint())),ns='moit-aden-v33-'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('').slice(0,32);store=MoitV33PublicRegistry.create({namespace:ns});if(!registry){const cached=await store.read(dir);if(cached.snapshot)display({dir,enabled:true,contract:'gas-agent-v2',readAt:cached.snapshot.lastSuccessfulSyncAt,rows:cached.snapshot.rows});}}catch(_){}
  try{if(navigator.onLine){const j=await request({action:'agent_registry_read'});if(j.centralWriteContract==='gas-agent-v2'&&j.enabled===true&&Array.isArray(j.rows)){const r={dir,enabled:true,contract:'gas-agent-v2',readAt:Date.now(),rows:j.rows.filter(a=>a.directorate===dir)};display(r);}}}catch(_){}finally{store?.close();}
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
  if(pending)throw err('PENDING_OPERATION');if(dirty&&!force){if(!confirm('حفظ نسخة استرداد مستقلة من المسودة قبل تحميل الكشف الحالي؟'))return;const archived=draftState(),archiveId=draftId+'-recovery-'+crypto.randomUUID(),store=await ensureCore();await store.save({scope,draftId:archiveId,expectedRevision:0,generation:1,state:archived});const back=await store.restore(scope,archiveId);if(!back||stable(back.state)!==stable(archived))throw err('LOCAL_READBACK_MISMATCH');}
  say('LOADING','جارٍ قراءة الكشف المعتمد…');const j=checkHead(await request({action:'gas_section_read_v33',directorate:scope.directorate,visitDate:scope.date}));fromHead(j);await persist();say(j.gasState,j.gasState==='FOUND'?'كشف موجود — مراجعة '+j.revision+(j.authority?' — معتمد من غرفة العمليات':''):j.gasState==='NOT_FOUND_CONFIRMED'?'لا يوجد كشف غاز مؤكد لهذا النطاق':'حالة الرصد غير مؤكدة؛ لا اعتماد قبل المراجعة');
 }
 async function commit(){
  if(!authorized())throw err('AUTH_REQUIRED');if(!navigator.onLine)throw err('OFFLINE');
  if(!pending){const p=plan();if(!confirm('اعتماد التغييرات المحددة لكشف '+p.directorate+' / '+p.visitDate+'؟'))return;pending={payload:p,hash:await payloadHash(p)};dirty=true;await persist();}
  const {payload:p,hash:h}=pending;if(await payloadHash(p)!==h||p.directorate!==scope.directorate||p.visitDate!==scope.date)throw err('PENDING_HASH_MISMATCH');
  say('SENDING','جارٍ التحقق من العملية نفسها…');
  let receipt;
  try{
   const prior=await request({action:'operation_status',operationId:p.operationId});
   if(prior.found&&prior.state==='COMMITTED')receipt=prior.receipt;
   else{if(!(prior.found===false&&prior.state==='NOT_FOUND')&&!(prior.found===true&&prior.operationId===p.operationId&&prior.payloadHash===h&&['STAGED','PREPARED','PARTIAL_COMMIT'].includes(prior.state)))throw err('OPERATION_STATE_UNKNOWN');receipt=await request(p);}
   if(!receiptOK(receipt,p,h))throw err('RECEIPT_MISMATCH');
   savedReceipt=receipt;pending=null;dirty=false;await persist();say('COMMITTED','تم الاعتماد المركزي بإيصال مطابق؛ جارٍ تحميل الأحدث');
   try{await readCurrent(true);}catch(_){say('COMMITTED','تم الاعتماد؛ أعد تحميل الكشف قبل أي تعديل جديد');base=null;}
   if(admin&&typeof syncFromCloud==='function')void syncFromCloud();
  }catch(e){
   if(pending&&['REVISION_CONFLICT','GAS_ALREADY_EXISTS','GAS_NOT_FOUND','VALIDATION_ERROR','AGENT_CONFLICT','ROW_CONFLICT','FEATURE_DISABLED','UNKNOWN_ACTION','CONFIRMATION_REQUIRED','LIMIT','CELL_TOO_LARGE','FORBIDDEN','GAS_STATE_UNKNOWN'].includes(code(e))){
    try{const q=await request({action:'operation_status',operationId:p.operationId});if(q.found===false&&q.state==='NOT_FOUND'){pending=null;await persist();}}catch(_){}
   }
   throw e;
  }
 }
 async function run(fn){if(busy||!authorized())return;clearTimeout(timer);setBusy(true);try{await fn();}catch(e){say(['REVISION_CONFLICT','GAS_ALREADY_EXISTS','ROW_CONFLICT'].includes(code(e))?'CONFLICT':pending?'PENDING':'ERROR',code(e)==='GAS_ALREADY_EXISTS'?'يوجد كشف معتمد لهذا التاريخ؛ احفظ المسودة وحمّل الكشف الحالي':('لم يتأكد الاعتماد: '+code(e)+' — المسودة محفوظة فقط عند ظهور تأكيد الحفظ المحلي'));}finally{setBusy(false);}}
 async function switchScope(d,t){if(!validScope(d,t))throw err('INVALID_SCOPE');if(!admin&&(d!==currentDir()||t!==currentDate()))throw err('SCOPE_CHANGED');if(!token(d))throw err('AUTH_REQUIRED');if(scope&&dirty){if(!confirm('حفظ المسودة الحالية محليًا والانتقال إلى نطاق جديد؟')){dirControl.value=scope.directorate;dateControl.value=scope.date;return;}await persist();}
  selectionEpoch++;scope=draftScope(d,t);session=token(d);dirControl.value=d;dateControl.value=t;base=null;rows=[];registry=null;pending=null;savedReceipt=null;dirty=false;station.value='';reason.value='';zero.checked=false;render();
  const restored=await loadLocal();if(restored&&(dirty||pending)){say('OFFLINE_CACHED',pending?'عملية تحتاج تحققًا؛ استأنف نفس العملية':'مسودة محلية — حمّل الكشف الحالي قبل الاعتماد عند التعارض');}else if(navigator.onLine)await readCurrent(true);else say(restored?'OFFLINE_CACHED':'UNKNOWN','لا اتصال؛ لا يوجد تأكيد خادمي جديد');
  void refreshChoices();refreshStations();
 }
 function clear(){selectionEpoch++;clearTimeout(timer);scope=null;session='';base=null;rows=[];pending=null;savedReceipt=null;registry=null;body.replaceChildren();agents.replaceChildren();station.value='';reason.value='';zero.checked=false;dirty=false;dialog.close();}
 async function open(){if(dialog.open)return;const d=admin?dirControl.value||dirs[0]:currentDir(),t=admin?dateControl.value||today():currentDate();
  if(!validScope(d,t)){showToast('حدد المديرية والتاريخ أولاً','⚠️');return;}
  if(!token(d)&&!admin&&navigator.onLine){await window.promptCloudPinBeforeSubmit(d,'توثيق المديرية لتحرير كشف الغاز المشترك');}
  if(!token(d)){showToast('يلزم توثيق الجلسة أولاً','⚠️');return;}
  dialog.showModal();scope=draftScope(d,t);session=token(d);setBusy(true);
  try{await switchScope(d,t);}catch(e){say('ERROR','تعذر تحميل الكشف: '+code(e)+'؛ لا يمكن اعتماده دون قراءة مؤكدة');void refreshChoices();refreshStations();}finally{setBusy(false);}
 }
 by('v33OpenGasEditor').addEventListener('click',()=>void open());
 for(const d of dirs)dirControl.append(new Option(d,d));dateControl.value=today();dateControl.max=today();dirControl.disabled=!admin;dateControl.disabled=!admin;
 by('v33GasRead').addEventListener('click',()=>void run(()=>readCurrent()));
 by('v33GasCommit').addEventListener('click',()=>void run(commit));
 by('v33GasSaveLocal').addEventListener('click',()=>void run(async()=>{await persist();say('LOCAL_DURABLE','تم حفظ المسودة محليًا فقط — لم تعتمد سحابيًا');}));
 by('v33GasClose').addEventListener('click',()=>void run(async()=>{if(dirty||pending)await persist();clear();}));
 dialog.addEventListener('cancel',e=>{e.preventDefault();by('v33GasClose').click();});
 for(const e of [dirControl,dateControl])e.addEventListener('change',()=>void run(()=>switchScope(dirControl.value,dateControl.value)));
 for(const e of [station,reason,zero])e.addEventListener('input',()=>{if(authorized()&&!pending&&!busy)changed();});
 by('v33GasAdd').addEventListener('click',()=>{if(!authorized()||busy||pending||zero.checked||rows.length>=500)return;rows.push(emptyRow());render();changed();});
 by('v33GasAddAgents').addEventListener('click',()=>{if(!authorized()||busy||pending||zero.checked||!registry)return;const ids=[...agents.selectedOptions].map(o=>o.value),chosen=ids.map(id=>registry.rows.find(a=>a.agentId===id&&a.directorate===scope.directorate&&a.status==='ACTIVE')).filter(Boolean);if(rows.length+chosen.length>500)return;for(const a of chosen)addAgent(a);render();changed();});
 by('v33GasInsertShowrooms').addEventListener('click',()=>{if(!authorized()||busy||pending||zero.checked)return;const result=showroomPlan({scope:scope.directorate,registry,rows:rows.map(r=>({agent:r.agent,agentId:r.agentId,empty:false})),normalize:s=>String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ')});if(result.state!=='READY'){say('ERROR',result.state==='CAPACITY'?'لا تتسع الدفعة كاملة':'لا تتوفر قائمة معارض مؤكدة');return;}for(const a of result.add)addAgent(a);render();if(result.add.length)changed();});
 by('v33GasRegistryOpen').addEventListener('click',()=>void run(async()=>{if(dirty||pending)await persist();clear();by(admin?'ga2Open':'districtAgentRegistryBtn')?.click();}));
 // Do not silently rebase a full daily report. The existing explicit report
 // loading path is still required before submitting non-gas sections.
 by('v33GasUseInDistrict')?.addEventListener('click',()=>showToast('حمّل التقرير الحالي من سجلات الرفع قبل استكمال بقية الأقسام، حفاظاً على المراجعات والبيانات','ℹ️'));
 window.addEventListener('moit-session-cleared',()=>{if(dialog.open&&!authorized())clear();});
 const guard=setInterval(()=>{if(dialog.open&&!authorized())clear();},500);window.addEventListener('pagehide',()=>{clearInterval(guard);core?.close();},{once:true});
}
const markup='<dialog id="v33GasEditor" dir="rtl" style="width:min(96vw,1100px);max-height:92vh;border:1px solid #cbd5e1;border-radius:16px;padding:16px;color:#102a4e;background:#fff"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px"><h2 style="font-size:20px;font-weight:900">إدخال / تعديل كشف الغاز المشترك</h2><button type="button" id="v33GasClose">إغلاق</button></div><div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0"><label>المديرية <select id="v33GasDir"></select></label><label>التاريخ <input type="date" id="v33GasDate"></label><button type="button" id="v33GasRead">تحميل الكشف الحالي</button><button type="button" id="v33GasRegistryOpen">إدارة / إضافة وكيل أو معرض</button></div><p id="v33GasStatus" role="status" aria-live="polite" style="padding:8px;background:#f1f5f9"></p><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0"><label>المحطة <input id="v33GasStation" list="v33GasStations" maxlength="300"><datalist id="v33GasStations"></datalist></label><label><input type="checkbox" id="v33GasZero"> تأكيد عدم التوزيع</label></div><label>اختيار الوكلاء من السجل <select id="v33GasAgents" multiple size="4" style="display:block;max-width:100%;width:100%"></select></label><div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0"><button type="button" id="v33GasAddAgents">إضافة المحددين</button><button type="button" id="v33GasInsertShowrooms">🏢 إدراج معارض الشركة</button><button type="button" id="v33GasAdd">صف يدوي جديد</button></div><div style="overflow:auto;max-height:45vh"><table style="min-width:800px;width:100%;border-collapse:collapse"><thead><tr><th>الوكيل / المعرض</th><th>العنوان</th><th>الجوال</th><th>الكمية</th><th>الحالة</th><th>الملاحظات</th><th>إجراء</th></tr></thead><tbody id="v33GasRows"></tbody></table></div><p id="v33GasTotal" style="font-weight:900;margin:10px 0"></p><label>سبب / مرجع التعديل <input id="v33GasReason" maxlength="300"></label><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"><button type="button" id="v33GasSaveLocal">حفظ مسودة محلية</button><button type="button" id="v33GasCommit" style="background:#0f766e;color:#fff">اعتماد مركزي / استئناف العملية</button><button type="button" id="v33GasUseInDistrict">استكمال التقرير اليومي</button></div></dialog><style>#v33GasEditor input,#v33GasEditor select{border:1px solid #cbd5e1;border-radius:6px;padding:6px;max-width:100%}#v33GasEditor button{border:1px solid #cbd5e1;border-radius:7px;padding:6px 10px;font-weight:700}#v33GasEditor td,#v33GasEditor th{border:1px solid #cbd5e1;padding:4px}#v33GasEditor td input,#v33GasEditor td select{width:100%;min-width:85px}#v33GasEditor::backdrop{background:#0b1c3699}</style>';
function enhance(index,ops){
 const coreStart=index.indexOf('/* V3 draft storage foundation. Not enabled in production UI until cutover qualification. */'),endMarker='global.MoitV3DraftCore=Object.freeze({create});\n})(globalThis);',coreEnd=index.indexOf(endMarker,coreStart);assert(coreStart>0&&coreEnd>coreStart,'existing draft core anchor');
 const core=index.slice(coreStart,coreEnd+endMarker.length),store=fs.readFileSync(path.join(__dirname,'../v33-public-registry-store.js'),'utf8'),plan=require('./v33-showroom-insertion.cjs').plan.toString();
 function one(html,admin){
  const anchor=admin?'<button id="opsOpenGasOcrBtn"':'<button id="addShowroomGasRowBtn"';
  assert.equal(html.split(anchor).length,2,'manual gas editor button anchor');html=html.replace(anchor,'<button type="button" id="v33OpenGasEditor" class="rounded-xl bg-[#102a4e] text-white px-3 py-2 text-xs font-black">إدخال / تعديل كشف الغاز</button>'+anchor);
  const end=html.lastIndexOf('</body>');assert(end>0,'body anchor');
  const content=markup+(admin?'<script id="v33-ops-draft-core">'+core+'</script><script id="v33-ops-public-registry">'+store+'</script>':'')+'<script id="v33-shared-gas-editor">document.addEventListener("DOMContentLoaded",()=>('+editor.toString()+')('+admin+',('+plan+')));</script>';
  return html.slice(0,end)+content+html.slice(end);
 }
 return {index:one(index,false),ops:one(ops,true)};
}
module.exports={enhance};
