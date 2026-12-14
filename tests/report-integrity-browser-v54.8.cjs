'use strict';
// Real application pages, isolated synthetic backend. No live Google requests.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const dist=path.resolve(__dirname,'../hosting-dist'),allow=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(req.method!=='GET'||!allow.has(n)){res.writeHead(404);return res.end();}
 const mime=n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':n.endsWith('.png')?'image/png':'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,n)));
});
const dir='صيرة (كريتر)',date='2026-12-01',rid='REP-FIXTURE',op='OP-PENDING-FIXTURE',token='synthetic-session';
let checks=0;function check(v,label){assert.ok(v,label);checks++;}
const equal=(a,b,label)=>check(JSON.stringify(a)===JSON.stringify(b),label+': '+JSON.stringify(a)+' != '+JSON.stringify(b));
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
   const errors=[],writes=[],actions=[];
   let record={directorate:dir,visitDate:date,reportId:rid,revision:2,usdSell:1234.56,usdBuy:1230.25,sarSell:411.5,sarBuy:410.25,violatingFirms:1,firmsCovered:3,violationsTotal:1,actionsTotal:1,supplyStatus:'',notes:'ملاحظة تاريخية',visitIntro:'مقدمة',visitAreas:'',visitActivities:'',inspectorName:'مفتش اختباري',directorName:'مدير اختباري',gasStation:'محطة سابقة',gasTotal:0,gasRows:JSON.stringify([{agent:'وكيل تاريخي غير موجود بالسجل الحالي',loc:'موقع قديم',phone:'000000000',qty:0,status:'موقف',notes:'ملاحظة الغاز',agentId:'AG-HISTORY'}]),prices:{},extraDataJson:''};
   const ev={directorate:dir,visitDate:date,reportId:rid,violationId:'VIO-FIXTURE',firm:'منشأة اختبارية',type:'مخالفة اختبارية',proc:'إجراء اختباري',status:'قيد المتابعة',photo1:'https://drive.google.com/fixture',photo2:'',recordState:'ACTIVE'};
   let mode='valid',journal='NOT_FOUND',pendingHead=true;
   await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin===origin&&req.method()==='GET')return route.continue();
    if(req.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();
    if(u.hostname!=='script.google.com'||req.method()!=='POST')return route.abort();
    let d;try{d=JSON.parse(req.postData()||'{}');}catch(_){return route.abort();}
    actions.push(d.action);
    const send=j=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(j)});
    if(d.action==='verify_dir_pin')return send({status:'success',valid:true,sessionToken:token});
    if(d.sessionToken!==token||d.directorate&&d.directorate!==dir)return send({status:'error',code:'AUTH_REQUIRED'});
    if(d.action==='read_data'){
      const rec=mode==='invalid-gas'?{...record,gasRows:'['}:record;
      const evidence=mode==='foreign'?[{...ev,reportId:'REP-OTHER'}]:[ev];
      return send({status:'success',reports:[rec],evidenceRows:evidence,campaignRows:[],campaigns:[],exclusions:[]});
    }
    if(d.action==='agent_registry_read')return send({status:'success',enabled:true,rows:[]});
    if(d.action==='operation_status')return send(journal==='NOT_FOUND'?{status:'success',found:false,state:'NOT_FOUND'}:{status:'success',found:true,state:journal,operationId:d.operationId});
    if(d.action==='report_head')return send({status:'success',found:pendingHead,directorate:dir,visitDate:date,revision:pendingHead?record.revision:0,...(pendingHead?{reportId:rid}:{})});
    if(d.action==='report_upsert'){writes.push(d);return send({status:'error',code:'FIXTURE_WRITE_DISABLED'});}
    return send({status:'error',code:'UNKNOWN_ACTION'});
   });
   const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.type()==='prompt'?d.accept('مراجعة اختبارية'):d.accept());page.setDefaultTimeout(25000);
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>typeof window.collectFullFormState==='function'&&document.querySelectorAll('.price-input').length===89&&typeof window.moitBackupDistrictSnapshot==='function');
   const fixture=await page.evaluate(({dir,date,token})=>{
    const sel=document.getElementById('directorateSelect');sel.value=dir;sel.dispatchEvent(new Event('change'));
    document.getElementById('visitDateInput').value=date;
    window.__moitDirSessions[dir]=token;window.__dirSessionToken=token;window.promptCloudPinBeforeSubmit=async()=>true;
    return {endpoint:document.querySelector('meta[name=moit-v54-production-endpoint]').content,prices:[...document.querySelectorAll('.price-input')].map(x=>x.dataset.priceId),viol:[...document.querySelectorAll('.viol-input')].map(x=>x.dataset.violId),act:[...document.querySelectorAll('.act-input')].map(x=>x.dataset.actId)};
   },{dir,date,token});
   check(fixture.prices.length===89,'catalog 89');
   record.prices=Object.fromEntries(fixture.prices.map((id,i)=>[id,i===0?0:1000+i]));
   record.extraDataJson=JSON.stringify({priceCatalogRevision:'v54.9',violations:Object.fromEntries(fixture.viol.map((id,i)=>[id,i===0?1:0])),actions:Object.fromEntries(fixture.act.map((id,i)=>[id,i===0?1:0])),poultryWeights:{},poultryStatus:{},seizRows:[{item:'اختبار',size:'1',qty:2,action:'تحريز',date,firm:'منشأة'}],observationStates:{gasTotal:'observedZero'},supplyDetails:'تفاصيل',inspectorTitle:'مسمى',directorStamp:'ختم'});
   const open=async()=>{await page.locator('#openCloudHistoryBtn').evaluate(b=>b.click());await page.locator('[data-fill-cloud-idx="0"]').waitFor({state:'visible'});};
   await open();await page.locator('[data-fill-cloud-idx="0"]').click();await page.waitForFunction(()=>window.__loadedCloudReportId==='REP-FIXTURE');
   const snap=await page.evaluate(()=>collectFullFormState());
   check(snap.cloudRevision===2&&snap.cloudReportId===rid,'identity restored');
   equal(Object.entries(snap.prices).map(([k,v])=>[k,Number(String(v).replaceAll(',',''))]),Object.entries(record.prices),'all prices round trip');
   equal(snap.gasRows.slice(0,1).map(r=>({...r,qty:Number(r.qty)})),JSON.parse(record.gasRows),'historical gas row');
   check(snap.gasZeroConfirmed&&snap.gasStation===record.gasStation,'gas zero and station');
   check(snap.logRows[0].violationId===ev.violationId&&snap.logRows[0].cloudPhotoRefs[0]===ev.photo1&&snap.logRows[0].photos.length===0,'cloud attachment preserved');
   check(snap.logRows[0].ownerReportId===rid&&snap.usdSell.replaceAll(',','')==='1234.56','owner and decimals');
   check(await page.evaluate(()=>MoitReportIntegrity.checkEvidence(collectFullFormState())),'editable snapshot passes ownership guard');
   // Invalid JSON and foreign evidence must leave form unchanged.
   for(const bad of ['invalid-gas','foreign']){
     mode=bad;await open();await page.locator('[data-fill-cloud-idx="0"]').click();
     check(await page.evaluate(s=>JSON.stringify(collectFullFormState())===JSON.stringify(s),snap),'atomic rejection '+bad);
     await page.locator('#closeCloudHistBtn').evaluate(b=>b.click());
   }
   mode='valid';
   // Same report, rejected legacy operation, known and unknown evidence rows.
   const payload={...record,gasRows:JSON.parse(record.gasRows),extraData:JSON.parse(record.extraDataJson),operationId:op,baseRevision:2,action:'report_upsert',logRows:[{violationId:ev.violationId,firm:ev.firm,type:ev.type,proc:ev.proc,status:ev.status,photos:[]},{violationId:'VIO-FOREIGN',firm:'صف مجهول',type:'مخالفة',status:'قيد المتابعة',photos:[]}]};
   const entry={key:dir+'|'+date,operationId:op,directorate:dir,visitDate:date,webhookUrl:fixture.endpoint,payload,attempted:true,needsReview:true,lastErrorCode:'EVIDENCE_OWNER_MISMATCH',lastError:'fixture'};
   await page.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!_outboxSyncRunning,null,{polling:100});
   check(await page.evaluate(async entry=>await moitWithOutboxLock(async()=>{await saveOfflineOutbox([entry]);const r=await moitReadQueueRecord();return JSON.parse(r.raw)[0]?.operationId===entry.operationId;},{manual:false}),entry)===true,'pending fixture persisted to IDB');
   await page.locator('[data-pending-review]').click();await page.waitForFunction(()=>[...document.querySelectorAll('.log-firm')].some(x=>x.value==='صف مجهول'));
   check(await page.evaluate(()=>{try{MoitReportIntegrity.checkEvidence(collectFullFormState());return false}catch(e){return e.message==='EVIDENCE_OWNER_MISMATCH'}}),'unknown evidence quarantined');
   check(await page.evaluate(()=>getOfflineOutbox().length===1),'review never deletes original');
   await page.getByRole('button',{name:'تأكيد مخالفة مستقلة لهذا التقرير'}).click();
   check(await page.evaluate(()=>{const s=collectFullFormState(),r=s.logRows.find(x=>x.firm==='صف مجهول');return r.violationId!=='VIO-FOREIGN'&&r.evidenceOwner===MoitReportIntegrity.scope(s.directorate,s.visitDate)&&MoitReportIntegrity.checkEvidence(s)}),'confirmed independent evidence obtains new scoped identity');
   check(await page.evaluate(()=>getOfflineOutbox().length===1),'original retained after identity correction');
   await page.locator('[data-pending-review]').click();
   await page.waitForFunction(()=>collectFullFormState().logRows.some(r=>r.violationId==='VIO-FOREIGN'));
   await page.getByRole('button',{name:'دليل يحتاج مراجعة — فصل الصف من النموذج'}).click();
   check(await page.evaluate(()=>MoitReportIntegrity.checkEvidence(collectFullFormState())),'review removes only explicitly detached row');
   check(await page.evaluate(()=>getOfflineOutbox().length===1),'original retained after detach');
   const idle=()=>page.waitForFunction(()=>!window.__moitOutboxCancelling&&!moitQueueLockPending&&!moitQueueLease&&!_outboxSyncRunning,null,{polling:100,timeout:20000});
   await idle();
   journal='PREPARED';const beforePrepared=actions.filter(x=>x==='operation_status').length;
   await page.locator('[data-pending-cancel]').click();await idle();
   check(actions.filter(x=>x==='operation_status').length===beforePrepared+1,'prepared cancellation actually queried journal');
   check(await page.evaluate(()=>getOfflineOutbox().length===1),'partial operation cannot be cancelled');
   journal='NOT_FOUND';const beforeMissing=actions.filter(x=>x==='operation_status').length;
   await page.locator('[data-pending-cancel]').click();await idle();
   check(actions.filter(x=>x==='operation_status').length===beforeMissing+1,'not-found cancellation actually queried journal');
   await page.waitForFunction(()=>getOfflineOutbox().length===0);
   check(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('moit_v548_recovery_')&&localStorage.getItem(k).includes('outbox-cancel'))),'cancel keeps recovery backup');
   await page.evaluate(async()=>{localStorage.setItem('moit_aden_offline_outbox_v1','{broken');await moitRefreshQueue();});
   check(await page.locator('#offlineOutboxTitle').innerText().then(x=>x.includes('استرداد')),'corrupt queue visible');
   await page.locator('#clearOutboxBtn').click();check(await page.evaluate(()=>localStorage.getItem('moit_aden_offline_outbox_v1')==='{broken'),'corrupt raw retained');
   await page.evaluate(async()=>{localStorage.setItem('moit_aden_offline_outbox_v1',MOIT_QUEUE_MARKER);await moitRefreshQueue();});
   // Cross-tab lock rejection while another same-origin tab holds the lock.
   const tab=await context.newPage();await tab.goto(origin+'/index.html',{waitUntil:'domcontentloaded',timeout:60000});
   if(await page.evaluate(()=>typeof navigator.locks?.request==='function')){
     await tab.evaluate(()=>{window.lockEntered=false;window.lockRelease=null;navigator.locks.request('moit-v548-outbox',()=>{window.lockEntered=true;return new Promise(r=>window.lockRelease=r);});});
     await tab.waitForFunction(()=>window.lockEntered);
     check(await page.evaluate(async()=>{let ran=false;await moitWithOutboxLock(()=>{ran=true;},{manual:false});return !ran;}),'cross-tab exclusion');
     await tab.evaluate(()=>window.lockRelease());await tab.close();
   }else throw Error('Required Web Locks unavailable in '+name);
   // Exercise real district update handoff, not a synthetic updater gate.
   await idle();await page.waitForFunction(()=>moitQueueLoaded&&!window.__moitOutboxCorrupt);
   const beforeGate=await page.evaluate(()=>{
     const key='MOIT_MANDATORY_DISTRICT_DRAFT_V1',notes=document.getElementById('notesTextarea');
     notes.value='مسودة تحديث تلقائي — اختبار';
     const state=collectFullFormState();
     window.__moitDirectSubmitBusy=true;
     let blocked;
     try{blocked=window.moitPrepareMandatoryUpdate()===false;}finally{window.__moitDirectSubmitBusy=false;}
     const prematurelyAllowed=window.moitPrepareMandatoryUpdate()===true;
     return {blocked,prematurelyAllowed,state};
   });
   check(beforeGate.blocked&&!beforeGate.prematurelyAllowed,'update waits for newly changed form and active submission');
   await page.waitForFunction(()=>window.moitPrepareMandatoryUpdate()===true,null,{timeout:30000});
   const handoff=await page.evaluate(before=>{const data=JSON.parse(sessionStorage.getItem('MOIT_MANDATORY_DISTRICT_DRAFT_V1')||'null');return {blocked:before.blocked,saved:!!data,exact:JSON.stringify(data?.state)===JSON.stringify(before.state),state:before.state};},beforeGate);
   check(handoff.blocked&&handoff.saved&&handoff.exact,'real district gate blocks active submission and saves exact per-tab handoff');
   check(handoff.state.logRows.length===5,'reproduction: detached row leaves exactly five evidence rows, below normal six-row minimum');
   await page.reload({waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>typeof collectFullFormState==='function'&&document.getElementById('notesTextarea')?.value==='مسودة تحديث تلقائي — اختبار');
   await page.waitForFunction(()=>sessionStorage.getItem('MOIT_MANDATORY_DISTRICT_DRAFT_V1')===null,null,{timeout:30000});
   const after=await page.evaluate(()=>({state:collectFullFormState(),consumed:sessionStorage.getItem('MOIT_MANDATORY_DISTRICT_DRAFT_V1')===null}));
   const before=handoff.state;
   // Field-level diagnostics intentionally avoid dumping evidence/photos or credentials.
   console.log('UPDATE_HANDOFF_TRACE',name,JSON.stringify({beforeRows:before.logRows.length,afterRows:after.state.logRows.length,scopeMatch:before.directorate===after.state.directorate&&before.visitDate===after.state.visitDate,revisionMatch:before.cloudRevision===after.state.cloudRevision,reportIdMatch:before.cloudReportId===after.state.cloudReportId,consumed:after.consumed,differentFields:Object.keys(before).filter(k=>JSON.stringify(before[k])!==JSON.stringify(after.state[k]))}));
   for(const k of ['directorate','visitDate','cloudKey','cloudReportId','cloudRevision','notes'])equal(after.state[k],before[k],'update roundtrip '+k);
   equal(after.state.logRows,before.logRows,'exact evidence rows after update; no fabricated identities or added rows');
   equal(after.state.gasRows,before.gasRows,'exact gas rows after update');
   equal(after.state.seizRows,before.seizRows,'exact seizure rows after update');
   check(after.consumed,'verified durable handoff consumed');
   check(writes.length===0,'no report writes in recovery browser test');
   check(errors.length===0,'no uncaught page errors '+name+': '+errors.join('; '));
   console.log('phase1 browser PASS',name,'checks',checks);
   await context.close();
  }finally{await browser.close();}
 }
 console.log('PHASE1_BROWSER_ASSERTIONS='+checks);
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
