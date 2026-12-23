'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium,firefox}=require('playwright');
const dist=path.resolve(process.env.MOIT_PRIMARY_DIST||'hosting-dist'),out=process.env.MOIT_PRIMARY_EVIDENCE||'v3-primary-evidence';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||path.basename(name)!==name||!fs.existsSync(path.join(dist,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,name)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,dir='المعلا',date='2026-12-14';
try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const browser=await engine.launch();try{
 const all=[];
 for(const mode of ['legacy','primary']){
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),posts=[],errors=[];
 await ctx.route('**/*',r=>{const req=r.request();if(req.method()==='GET'&&new URL(req.url()).origin===origin)return r.continue();if(req.method()==='POST')posts.push(req.postDataJSON()?.action);return r.abort();});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.type()==='prompt'?d.accept('fixture reconciliation'):d.accept());
 try{
 await p.goto(origin+'/index.html'+(mode==='primary'?'?v3Primary=1':''),{waitUntil:'load',timeout:60000});
 await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof districtReportReviewSave==='function');
 if(mode==='primary')await p.waitForFunction(()=>MoitV3Primary.info().phase==='READY'&&!document.querySelector('main').inert);
 await p.evaluate(({dir,date})=>{const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value=dir;v.value=date;d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));},{dir,date});
 const snapshot=await p.evaluate(async()=>{
  const row=document.querySelector('#logTbody tr');row._evidenceOwner=MoitReportIntegrity.scope(document.getElementById('directorateSelect').value,document.getElementById('visitDateInput').value);row.querySelector('.log-firm').value='منشأة اختبار';row.querySelector('.log-type').value='مخالفة اختبار';
  document.getElementById('notesTextarea').value='fixture';document.querySelector('.price-input').value='12345';
  if(!await districtReportReviewSave())throw Error('INITIAL_SAVE_FAILED');return collectFullFormState();
 });
 await p.locator('[data-filter="violations"]').click();
 const image=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=256;c.height=192;const g=c.getContext('2d'),im=g.createImageData(c.width,c.height);let seed=123456789;for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;im.data[i]=seed>>>24;im.data[i+1]=seed>>>16&255;im.data[i+2]=seed>>>8&255;im.data[i+3]=255;}g.putImageData(im,0,0);return c.toDataURL('image/png').split(',')[1]});
 const file={name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')};
 const input=p.locator('#logTbody tr').first().locator('.log-photo-input');
 // The real file input refuses new work while the startup recovery scan is
 // active. Synchronize on the real readiness predicate, never a fixed sleep.
 await p.waitForFunction(()=>!moitEvidenceScanning&&!moitEvidenceOutstanding()&&!window.__moitDirectSubmitBusy&&!!document.querySelector('#logTbody tr .log-photo-input'));
 await p.evaluate(()=>{const e=document.querySelector('#logTbody tr .log-photo-input');window.__v3TestPhotoSelection=[];e.addEventListener('change',()=>window.__v3TestPhotoSelection.push({count:e.files?.length??0,scanning:moitEvidenceScanning,outstanding:moitEvidenceOutstanding()}),{capture:true,once:true});});
 await input.setInputFiles([file,file]);
 await p.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='complete'&&!moitEvidenceOutstanding(),null,{timeout:60000});
 assert.equal(await p.evaluate(()=>moitEvidenceDurableRow(document.querySelector('#logTbody tr'),document.querySelector('#logTbody tr')._photos)),true,'exact evidence durable');
 // Same 25 distinct manual versions and identical repeated images in both modes.
 const metrics=await p.evaluate(async mode=>{
  const notes=document.getElementById('notesTextarea'),times=[];
  for(let i=0;i<25;i++){notes.value='distinct history '+i;const t=performance.now();
   if(mode==='primary'){if(!await districtReportReviewSave())throw Error('PRIMARY_SAVE');if(!await MoitV3Primary.saveCheckpoint(collectFullFormState(),'manual-history'))throw Error('PRIMARY_CHECKPOINT');}
   else document.getElementById('saveInternalBtn').click();
   times.push(performance.now()-t);
  }
  const ls=Object.keys(localStorage).map(k=>({key:k,bytes:new TextEncoder().encode(k+localStorage.getItem(k)).length,utf16Bytes:2*(k.length+localStorage.getItem(k).length)}));
  const primary=mode==='primary'?await MoitV3Primary.accounting():null;
  const historyCount=mode==='primary'?(await MoitV3Primary.listDrafts()).filter(x=>x.draftId.startsWith('checkpoint:')).length:JSON.parse(localStorage.getItem('moit_aden_saved_history_v1')).length;
  return {times,ls,primary,historyCount,estimate:await navigator.storage.estimate(),state:collectFullFormState()};
 },mode);
 assert.equal(metrics.historyCount,25,'preserve equivalent distinct versions');
 if(mode==='legacy'){
  const legacy=await p.evaluate(()=>{const keys=Object.keys(localStorage).filter(k=>['moit_aden_last_saved_report_v2','moit_aden_last_saved_report_v1','moit_aden_saved_history_v1','moit_aden_saved_reports_v1','MOIT_DIR_AUTODRAFT_V40'].includes(k)||k.startsWith('moit_v567_scoped_draft_v1_')||k.startsWith('moit_v548_recovery_'));return {raw:Object.fromEntries(keys.sort().map(k=>[k,localStorage.getItem(k)])),state:collectFullFormState()};});
  await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load'});
  await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&['READY','DURABLE'].includes(MoitV3Primary.info().phase));
  assert.deepEqual(await p.evaluate(()=>collectFullFormState()),legacy.state,'actual legacy origin opens identical latest draft');
  const migrated=await p.evaluate(async()=>{const exp=await MoitV3Primary.exportRecovery();return {raw:Object.fromEntries(MoitV3Primary.legacySources().map(k=>[k,localStorage.getItem(k)])),sources:exp.durable.sources.map(x=>({key:x.key,status:x.status})),drafts:exp.durable.drafts.length};});
  assert.deepEqual(migrated.raw,legacy.raw,'original raw sources retained byte for byte');
  assert(migrated.sources.every(x=>x.status==='VERIFIED')&&migrated.drafts>=25,'all migrated sources verified, distinct histories retained');
  await p.evaluate(async()=>{document.getElementById('notesTextarea').value='migrated primary edit';if(!await districtReportReviewSave())throw Error('MIGRATED_SAVE_FAILED');});
  await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.getElementById('notesTextarea').value==='migrated primary edit');
  assert.deepEqual(await p.evaluate(()=>Object.fromEntries(MoitV3Primary.legacySources().map(k=>[k,localStorage.getItem(k)]))),legacy.raw,'migration never deletes or updates legacy source bytes');
  console.log('PRIMARY_MIGRATION_PASS '+name+' sources='+migrated.sources.length+' drafts='+migrated.drafts);
  // Owner-authorized retirement: no active queue, exact copies already migrated.
  await p.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!_outboxSyncRunning&&!moitEvidenceOutstanding()&&!moitEvidenceVolatile());
  await p.evaluate(()=>localStorage.setItem('moit_aden_prices_v2_cleanup_fixture','protected-price-reference'));
  const beforeRetire=await p.evaluate(()=>MoitV3Primary.exportRecovery());
  const interrupted=await p.evaluate(async()=>{
   const before=MoitV3Primary.legacySources(),remove=Storage.prototype.removeItem;
   let calls=0,failed=false;
   Storage.prototype.removeItem=function(key){if(this===localStorage&&before.includes(key)&&++calls===2)throw Error('TEST_INTERRUPTED_RETIREMENT');return remove.apply(this,arguments);};
   try{await MoitV3Primary.retireLegacy();}catch(e){failed=e.message==='TEST_INTERRUPTED_RETIREMENT';}finally{Storage.prototype.removeItem=remove;}
   const exp=await MoitV3Primary.exportRecovery();
   return {failed,remaining:MoitV3Primary.legacySources().length,planned:exp.durable.legacyRetirement.entries.every(e=>e.state==='PLANNED')};
  });
  assert.deepEqual(interrupted,{failed:true,remaining:migrated.sources.length-1,planned:true},'interrupt after actual removal; durable intent remains');
  await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.getElementById('notesTextarea').value==='migrated primary edit');
  await p.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!_outboxSyncRunning&&!moitEvidenceOutstanding()&&!moitEvidenceVolatile());
  const freed=await p.evaluate(()=>MoitV3Primary.retireLegacy());
  assert.equal(freed.removed,migrated.sources.length-1);assert(freed.utf16Bytes>0);
  const fullFreed=Object.entries(legacy.raw).reduce((n,[k,v])=>n+2*(k.length+v.length),0);
  console.log('PRIMARY_RETIREMENT_INTERRUPTION_PASS '+name+' fullReclaimedUtf16Bytes='+fullFreed);
  assert.deepEqual(await p.evaluate(()=>MoitV3Primary.legacySources()),[]);
  assert.equal(await p.evaluate(()=>localStorage.getItem('moit_aden_prices_v2_cleanup_fixture')),'protected-price-reference');
  const afterRetire=await p.evaluate(()=>MoitV3Primary.exportRecovery());
  assert.deepEqual(afterRetire.durable.drafts,beforeRetire.durable.drafts,'retirement preserves every migrated version and attachment');
  assert.deepEqual(afterRetire.durable.sources,beforeRetire.durable.sources,'raw recovery retained');
  await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.getElementById('notesTextarea').value==='migrated primary edit');
  await p.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!_outboxSyncRunning&&!moitEvidenceOutstanding()&&!moitEvidenceVolatile());
  assert.deepEqual(await p.evaluate(()=>MoitV3Primary.retireLegacy()),{removed:0,utf16Bytes:0},'idempotent retirement after reload');
  console.log('PRIMARY_RETIREMENT_PASS '+name+' reclaimedUtf16Bytes='+freed.utf16Bytes);
 }
 if(mode==='primary'){
 assert.deepEqual(await p.evaluate(()=>MoitV3Primary.legacySources()),[],'no duplicate legacy report writer');
 assert.equal(metrics.primary.attachments.count,1,'same JPEG stored once for every checkpoint');
 const gate=await p.evaluate(async()=>{document.getElementById('notesTextarea').value='update exact handoff';const blocked=window.moitPrepareMandatoryUpdate()===false;const saved=await districtReportReviewSave();return {blocked,saved,gate:window.moitPrepareMandatoryUpdate(),head:MoitV3Primary.head(),handoff:sessionStorage.getItem('MOIT_MANDATORY_DISTRICT_DRAFT_V1'),state:collectFullFormState()};});
 assert(gate.blocked&&gate.saved&&gate.head&&!gate.handoff,'update waits for IDB commit rather than duplicating state in sessionStorage');
 // Actual existing guard may still be waiting for unrelated outbox init; wait for it.
 await p.waitForFunction(()=>window.moitPrepareMandatoryUpdate()===true);
 const tab=await p.evaluate(()=>MoitV3Primary.info().tabId);
 await p.reload({waitUntil:'load'});await p.waitForFunction(()=>typeof MoitV3Primary==='object'&&!document.querySelector('main').inert&&document.getElementById('notesTextarea').value==='update exact handoff');
 assert.equal(await p.evaluate(()=>MoitV3Primary.info().tabId),tab,'stable writer identity through reload');
 assert.deepEqual(await p.evaluate(()=>collectFullFormState()),gate.state,'exact current form, all photos and identities restored from durable head');
 assert.deepEqual(await p.evaluate(()=>MoitV3Primary.legacySources()),[]);
 // A failed head transaction must leave the prior head and all committed evidence intact.
 const fault=await p.evaluate(async()=>{
  const before=MoitV3Primary.head(),prior=MoitV3Primary.committed(),put=IDBObjectStore.prototype.put;
  let injected=false;IDBObjectStore.prototype.put=function(...args){if(this.name==='heads'&&!injected){injected=true;this.transaction.abort();return undefined;}return put.apply(this,args);};
  document.getElementById('notesTextarea').value='fault-retry-fixture';
  let saved;try{saved=await districtReportReviewSave();}finally{IDBObjectStore.prototype.put=put;}
  const stable=JSON.stringify(before)===JSON.stringify(MoitV3Primary.head())&&JSON.stringify(prior)===JSON.stringify(MoitV3Primary.committed());
  const dirty=MoitV3Primary.info().dirty,exp=await MoitV3Primary.exportRecovery();
  const retry=await districtReportReviewSave();
  return {injected,saved,stable,dirty,unsaved:exp.unsaved?.state?.notes,retry};
 });
 assert.deepEqual(fault,{injected:true,saved:false,stable:true,dirty:true,unsaved:'fault-retry-fixture',retry:true},'transaction abort retains durable head and exports unconfirmed edit');
 await p.evaluate(async()=>{document.getElementById('notesTextarea').value='update exact handoff';if(!await districtReportReviewSave())throw Error('RESET_FAILED');});
 // Verified receipt references a pinned immutable snapshot, not a later edit.
 const receipt=await p.evaluate(async()=>{
  const state=collectFullFormState(),digest=await moitFormDigest(state);
  const payload={action:'report_upsert',operationId:'OP-FIXTURE-RECEIPT',directorate:state.directorate,visitDate:state.visitDate,baseRevision:state.cloudRevision||0,reportId:state.cloudReportId||'',extraData:{shift:state.shift||''},notes:state.notes,usdSell:0,usdBuy:0,sarSell:0,sarBuy:0,gasTotal:0,violationsTotal:0,violatingFirms:0,actionsTotal:0,firmsCovered:0};
  const pinned=await MoitV3Primary.pinSubmission(state,digest,payload);
  const r={status:'success',state:'COMMITTED',operationId:payload.operationId,reportId:'FIXTURE-REPORT',directorate:payload.directorate,visitDate:payload.visitDate,revision:payload.baseRevision+1,payloadHash:await moitCanonicalReportHash(payload),auditLogged:true,evidenceFailedCount:0};
  const wrongOperation={...payload,operationId:'OP-OTHER'};
  const wrongBody={...payload,notes:'different payload'};
  const wrongOp=await MoitV3Primary.recordReceipt({...r,operationId:wrongOperation.operationId},wrongOperation,digest);
  const wrongHash=await MoitV3Primary.recordReceipt({...r,payloadHash:'a'.repeat(64)},payload,digest);
  const wrongRev=await MoitV3Primary.recordReceipt({...r,revision:r.revision+1},payload,digest);
  const wrongState=await MoitV3Primary.recordReceipt({...r,state:'PARTIAL_COMMIT'},payload,digest);
  const wrongPayload=await MoitV3Primary.recordReceipt({...r,payloadHash:await moitCanonicalReportHash(wrongBody)},wrongBody,digest);
  const missing=await MoitV3Primary.recordReceipt(r,payload,'b'.repeat(64));
  const add=IDBObjectStore.prototype.add;let injected=false,aborted;
  IDBObjectStore.prototype.add=function(...args){if(this.name==='receipts'&&!injected){injected=true;this.transaction.abort();return undefined;}return add.apply(this,args);};
  try{aborted=await MoitV3Primary.recordReceipt(r,payload,digest);}finally{IDBObjectStore.prototype.add=add;}
  const beforeRetry=(await MoitV3Primary.listReceipts()).length;
  const accepted=await MoitV3Primary.recordReceipt(r,payload,digest);
  const repeated=await MoitV3Primary.recordReceipt(r,payload,digest);
  return {pinned,wrongOp,wrongHash,wrongRev,wrongState,wrongPayload,missing,injected,aborted,beforeRetry,accepted,repeated,count:(await MoitV3Primary.listReceipts()).length};
 });
 assert.deepEqual(receipt,{pinned:true,wrongOp:false,wrongHash:false,wrongRev:false,wrongState:false,wrongPayload:false,missing:false,injected:true,aborted:false,beforeRetry:0,accepted:true,repeated:true,count:1},'receipt must match immutable operation and exact payload; aborted ledger stays empty and retry is idempotent');
 console.log('PRIMARY_FAULT_RECEIPT_PASS '+name);
 // A newer input during the older head write must not be marked durable.
 const race=await p.evaluate(async()=>{
  const put=IDBObjectStore.prototype.put,n=document.getElementById('notesTextarea'),states=[],beforeGeneration=MoitV3Primary.info().headGeneration;
  let injected=false;
  const observe=e=>{const hdr=document.getElementById('headerSaveStatus'),bar=document.getElementById('moit567SaveStatus');states.push({phase:e.detail.phase,confirmed:e.detail.confirmed,dirty:e.detail.dirty,pending:e.detail.pending,exact:MoitV3Primary.isDurable(collectFullFormState()),headerGreen:hdr.classList.contains('text-emerald-300'),headerState:hdr.dataset.v3SaveState,barState:bar.dataset.v3SaveState});};
  window.addEventListener('moit-v3-primary-state',observe);
  IDBObjectStore.prototype.put=function(...args){const q=put.apply(this,args);if(this.name==='heads'&&!injected){injected=true;for(let i=0;i<20;i++){n.value=i===19?'newer generation during commit':'burst '+i;n.dispatchEvent(new Event('input',{bubbles:true}));}}return q;};
  n.value='older generation';let first;
  try{first=await districtReportReviewSave();}finally{IDBObjectStore.prototype.put=put;}
  const until=Date.now()+15000;
  while(!MoitV3Primary.isDurable(collectFullFormState())||MoitV3Primary.info().dirty||MoitV3Primary.info().pending){if(Date.now()>until)throw Error('NEWER_GENERATION_NOT_DURABLE');await new Promise(r=>setTimeout(r,25));}
  window.removeEventListener('moit-v3-primary-state',observe);
  return {injected,first,latest:MoitV3Primary.committed().notes,generations:MoitV3Primary.info().headGeneration-beforeGeneration,falseGreen:states.some(x=>(x.phase==='DURABLE'||x.confirmed||x.headerGreen||x.headerState==='DURABLE'||x.barState==='DURABLE')&&(!x.exact||x.dirty||x.pending||!x.confirmed))};
 });
 assert.deepEqual(race,{injected:true,first:false,latest:'newer generation during commit',generations:2,falseGreen:false},'older commit cannot confirm a newer edit');
 await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.getElementById('notesTextarea').value==='newer generation during commit');
 await p.evaluate(async()=>{document.getElementById('notesTextarea').value='update exact handoff';if(!await districtReportReviewSave())throw Error('RESET_RACE_FAILED');});
 console.log('PRIMARY_GENERATION_RACE_PASS '+name);
 // Real full report, not merely a single notes field. Preserve raw displayed
 // values, including an empty price, zero and decimal, on reload and no-op saves.
 const beforeFull=await p.evaluate(()=>collectFullFormState());
 const full=await p.evaluate(async()=>{
  [...document.querySelectorAll('.price-input')].forEach((el,i)=>el.value=i===0?'':i===1?'0':String(1000+i)+'.25');
  for(const [id,value] of Object.entries({usdSell:'1234.50',usdBuy:'1230',sarSell:'321.25',sarBuy:'320',notesTextarea:'تقرير قبول شامل',supplyDetailsTextarea:'ملاحظات تموينية',inspectorName:'مفتش اختبار',directorName:'مدير اختبار',visitIntroTextarea:'زيارة ميدانية تجريبية'})){const e=document.getElementById(id);if(e)e.value=value;}
  const gas=document.querySelector('#gasTbody tr');for(const [cls,value] of Object.entries({'gas-agent':'وكيل اختبار','gas-phone':'770000000','gas-loc':'عنوان اختبار','gas-qty':'0','gas-notes':'صفر مؤكد'}))gas.querySelector('.'+cls).value=value;
  const seiz=document.querySelector('#seizTbody tr');for(const [cls,value] of Object.entries({'seiz-item':'صنف اختبار','seiz-size':'1 لتر','seiz-qty':'2','seiz-firm':'منشأة اختبار','seiz-date':'2026-12-14'}))seiz.querySelector('.'+cls).value=value;
  const first=document.querySelector('.viol-input'),act=document.querySelector('.act-input');if(first)first.value='2';if(act)act.value='1';
  recalculateKPIs();if(!await districtReportReviewSave())throw Error('FULL_FORM_SAVE_FAILED');
  const state=collectFullFormState(),generation=MoitV3Primary.info().headGeneration;
  for(let i=0;i<5;i++)if(!await districtReportReviewSave())throw Error('NOOP_SAVE_FAILED');
  return {state,generation,after:MoitV3Primary.info().headGeneration,tab:MoitV3Primary.info().tabId};
 });
 assert.equal(Object.keys(full.state.prices).length,89);assert.equal(Object.values(full.state.prices).filter(v=>v==='').length,1);
 assert(Object.values(full.state.prices).includes('0'));assert.equal(full.generation,full.after,'identical saves do not create new revisions');
 await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.getElementById('notesTextarea').value==='تقرير قبول شامل');
 assert.deepEqual(await p.evaluate(()=>collectFullFormState()),full.state,'full form exact reload');
 assert.equal(await p.evaluate(()=>MoitV3Primary.info().tabId),full.tab);assert.equal(await p.evaluate(()=>MoitV3Primary.info().headGeneration),full.generation);
 await p.evaluate(async s=>{applyFullFormState(s,{updateHandoff:true,primaryLocal:true});if(!await districtReportReviewSave())throw Error('FULL_FORM_FIXTURE_RESET');},beforeFull);
 console.log('PRIMARY_FULL_FORM_NOOP_PASS '+name);
 const other=await ctx.newPage();
 await other.goto(origin+'/index.html?v3Primary=1');await other.waitForFunction(()=>typeof MoitV3Primary==='object'&&!document.querySelector('main').inert&&document.getElementById('notesTextarea').value==='update exact handoff');
 assert.notEqual(await other.evaluate(()=>MoitV3Primary.info().tabId),tab,'concurrent tab receives independent writer');
 await other.evaluate(async()=>{document.getElementById('notesTextarea').value='other tab branch';if(!await districtReportReviewSave())throw Error('PEER_SAVE');});
 assert.equal(await p.evaluate(()=>document.getElementById('notesTextarea').value),'update exact handoff');
 assert.equal(await p.evaluate(async()=>MoitV3Primary.canSubmit(collectFullFormState())),false,'other distinct branch blocks send');
 assert.equal(await p.evaluate(async()=>{const s=collectFullFormState();await MoitV3Primary.approveConflicts(s);return MoitV3Primary.canSubmit(s);}),true,'explicit conflict review only');
 await other.close();
 // Old writer mutation must stop candidate writes, never overwrite its bytes.
 const old=await ctx.newPage();await old.goto(origin+'/index.html');
 await old.evaluate(()=>localStorage.setItem('moit_aden_last_saved_report_v2','{"protected":"old writer"}'));
 await p.waitForFunction(()=>MoitV3Primary.info().phase==='BLOCKED');
 assert.equal(await p.evaluate(async()=>{document.getElementById('notesTextarea').value='must not save';return await districtReportReviewSave();}),false);
 assert.equal(await old.evaluate(()=>localStorage.getItem('moit_aden_last_saved_report_v2')),'{"protected":"old writer"}');
 await old.close();
 }
 if(process.env.MOIT_PRIMARY_CONNECTED==='1'){console.log('PRIMARY_CONNECTED_BLOCKED_READS '+JSON.stringify({mode,posts}));assert(posts.every(a=>a==='agent_registry_choices_v3'||a==='gas_station_read_v1'),'unexpected request or write in connected fixture');}else assert.deepEqual(posts,[]);assert.deepEqual(errors,[]);
 const {state,...rest}=metrics,sorted=rest.times.slice().sort((a,b)=>a-b);all.push({mode,...rest,blockedPosts:posts,p95:sorted[Math.ceil(sorted.length*.95)-1]});
 console.log('PASS '+name+' '+mode+' exact evidence and '+metrics.historyCount+' historical versions');
 }catch(e){const diagnostic=await p.evaluate(()=>({status:window.MoitV3Primary?.info(),dir:document.getElementById('directorateSelect')?.value,notes:document.getElementById('notesTextarea')?.value,photo:document.querySelector('#logTbody .log-photo-btn')?.dataset.photoPhase,legacyKeys:Object.keys(localStorage).filter(k=>/draft|history|last_saved/i.test(k)),photoSelection:window.__v3TestPhotoSelection,photoScan:moitEvidenceScanning,photoOutstanding:moitEvidenceOutstanding(),photoRow:(()=>{const tr=document.querySelector('#logTbody tr');return {phase:tr?.querySelector('.log-photo-btn')?.dataset.photoPhase,problem:tr?._photoProblem,pending:tr?._photoPending,work:!!tr?._photoWork,count:tr?._photos?.length,owner:tr?._evidenceOwner};})(),pageErrors:[]})).catch(()=>null);console.log('PRIMARY_DIAGNOSTIC '+JSON.stringify({mode,diagnostic,errors}));fs.writeFileSync(path.join(out,name+'-'+mode+'-failure.json'),JSON.stringify({diagnostic,errors},null,2));await p.screenshot({path:out+'/'+name+'-'+mode+'-failure.png'}).catch(()=>{});throw e;}finally{await ctx.close();}
 }
 const legacy=all.find(x=>x.mode==='legacy'),primary=all.find(x=>x.mode==='primary'),reportLS=x=>x.ls.filter(x=>/moit_aden_last_saved_report|moit_aden_saved_history|moit_v567_scoped_draft|MOIT_DIR_AUTODRAFT/.test(x.key)).reduce((n,x)=>n+x.bytes,0);
 const before=reportLS(legacy),after=reportLS(primary),idb=Object.values(primary.primary).reduce((n,x)=>n+x.jsonUtf8Bytes+x.blobBytes,0),reduction=1-(after+idb)/before;
 const data={browser:name,browserVersion:browser.version(),method:'same 25 distinct checkpoints and two identical real compressed JPEGs, UTF8 serialized logical content plus Blob bytes; not physical disk',beforeReportBytes:before,afterLegacyReportBytes:after,afterPrimaryLogicalBytes:idb,reduction,results:all};
 fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2));console.log('PRIMARY_MEASURE '+JSON.stringify({browser:name,before,after,idb,reduction,p95:primary.p95}));assert.equal(after,0,'legacy duplicate report bytes eliminated on fresh candidate origin');assert(reduction>=.50,'high-repetition fixture logical content reduction >=50%');
 }finally{await browser.close();}}}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
