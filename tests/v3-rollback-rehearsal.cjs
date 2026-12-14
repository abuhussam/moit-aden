'use strict';
// Rollback rehearsal uses the actual prior build, a separate fresh browser profile,
// and the current recovery export. Never writes rollback data into a live origin.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium,firefox}=require('playwright');
const roots={base:path.resolve(process.argv[2]),primary:path.resolve('hosting-dist')},out='v3-rollback-evidence';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const [,tag,name='index.html']=new URL(req.url,'http://localhost').pathname.split('/'),root=roots[tag];if(req.method!=='GET'||!root||path.basename(name)!==name||!fs.existsSync(path.join(root,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,name)));});
const comparable=s=>{const {_savedAt,_savedAtIso,...state}=s;return state;};
// The real old UI formats digit grouping. Allow only a valid grouping of the
// exact original digit sequence; blank/null/zero/decimal text and all other
// fields retain exact equality. Do not coerce with Number().
function assertLegacyDisplay(actual,expected){
 const copy=structuredClone(actual),changed=[];
 for(const key of Object.keys(expected.prices||{})){
  const before=expected.prices[key],after=copy.prices[key];
  if(before===after)continue;
  assert(typeof before==='string'&&typeof after==='string'&&/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(after)&&after.replaceAll(',','')===before,'only correct thousands grouping '+key);
  copy.prices[key]=before;changed.push(key);
 }
 assert.deepEqual(copy,expected,'old build exact state except valid display grouping');
 return changed;
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const b=await engine.launch(),posts=[];
 const context=async()=>{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await c.route('**/*',r=>{const q=r.request();if(q.method()==='GET'&&new URL(q.url()).origin===origin)return r.continue();if(q.method()==='POST')posts.push(q.postData());return r.abort();});return c;};
 const ready=async(p,primary=false)=>{await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof districtReportReviewSave==='function'&&moitQueueLoaded&&!window.__moitOutboxCorrupt);if(primary)await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert);};
 const idle=p=>p.waitForFunction(()=>!moitQueueLease&&!moitQueueLockPending&&!_outboxSyncRunning&&!window.__moitDirectSubmitBusy);
 try{
 const original=await context(),p=await original.newPage();p.on('dialog',d=>d.accept());
 await p.goto(origin+'/base/index.html',{waitUntil:'load'});await ready(p);
 const old=await p.evaluate(()=>{
 const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2026-12-14';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));
 const n=document.getElementById('notesTextarea');n.value='legacy baseline';document.querySelector('.price-input').value='12345';if(!districtReportReviewSave())throw Error('BASE_SAVE');
 return collectFullFormState();
 });
 await p.goto(origin+'/primary/index.html?v3Primary=1',{waitUntil:'load'});await ready(p,true);
 assert.deepEqual(await p.evaluate(()=>collectFullFormState()),old,'real previous build migration');
 const modern=await p.evaluate(async()=>{
 const s=document.getElementById('notesTextarea');s.value='post cutover report';const row=document.querySelector('#logTbody tr');row._evidenceOwner=MoitReportIntegrity.scope('المعلا','2026-12-14');row.querySelector('.log-firm').value='fixture';row.querySelector('.log-type').value='fixture';
 const c=document.createElement('canvas');c.width=64;c.height=48;c.getContext('2d').fillRect(0,0,64,48);row._photos=[c.toDataURL('image/jpeg',.65)];
 if(!await districtReportReviewSave())throw Error('PRIMARY_SAVE');return collectFullFormState();
 });
 // Create an independent conflicting tab; never merge or drop either state.
 const peer=await original.newPage();await peer.goto(origin+'/primary/index.html?v3Primary=1',{waitUntil:'load'});await ready(peer,true);
 await peer.evaluate(async()=>{document.getElementById('notesTextarea').value='conflict branch';if(!await districtReportReviewSave())throw Error('PEER_SAVE');});
 await peer.close();
 const pending=await p.evaluate(async()=>{const s=collectFullFormState(),d=await moitFormDigest(s),payload={action:'report_upsert',operationId:'OP-ROLLBACK-FIXTURE',directorate:s.directorate,visitDate:s.visitDate,baseRevision:0,extraData:{shift:s.shift||''},notes:s.notes,usdSell:0,usdBuy:0,sarSell:0,sarBuy:0,gasTotal:0,violationsTotal:0,violatingFirms:0,actionsTotal:0,firmsCovered:0};
 if(!await MoitV3Primary.pinSubmission(s,d,payload))throw Error('PIN');
 return payload;});
 await idle(p);
 const enqueued=await p.evaluate(async payload=>await moitWithOutboxLock(async()=>{await enqueueOfflineReport(payload,'',await moitFormDigest(collectFullFormState()));return true;},{manual:false}),pending);assert.equal(enqueued,true);
 await idle(p);
 const exp=await p.evaluate(()=>MoitV3Primary.exportRecovery());
 assert.equal(exp.error,'');assert.equal(exp.outboxError,'');assert.equal(exp.outbox.rows.length,1);assert.equal(exp.outbox.rows[0].operationId,pending.operationId);
 const branches=exp.durable.drafts.filter(d=>d.draftId.startsWith('tab:'));
 const selected=branches.find(d=>d.state.notes==='post cutover report'),conflict=branches.find(d=>d.state.notes==='conflict branch');
 assert(selected&&conflict);assert.deepEqual(comparable(selected.state),modern);
 // Prepare a compatibility restore only in a fresh profile: active report +
 // explicit independent history. Full JSON recovery stays intact separately.
 const restored=await context(),oldPage=await restored.newPage();oldPage.on('dialog',d=>d.accept());
 await oldPage.addInitScript(({state,history,queue})=>{if(sessionStorage.getItem('rollback-fixture-seeded'))return;sessionStorage.setItem('rollback-fixture-seeded','1');if(localStorage.length)throw Error('ROLLBACK_REQUIRES_EMPTY_PROFILE');localStorage.setItem('moit_aden_last_saved_report_v2',JSON.stringify(state));localStorage.setItem('moit_aden_saved_history_v1',JSON.stringify(history));localStorage.setItem('moit_aden_offline_outbox_v1',JSON.stringify(queue));},{state:selected.state,history:[{id:'rollback-conflict',directorate:conflict.state.directorate,date:conflict.state.visitDate,state:conflict.state}],queue:exp.outbox.rows});
 await oldPage.goto(origin+'/base/index.html',{waitUntil:'load'});await ready(oldPage);
 const oldDisplay=await oldPage.evaluate(()=>collectFullFormState()),formattedPriceIds=assertLegacyDisplay(oldDisplay,modern);
 const storedRaw=await oldPage.evaluate(()=>JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')));
 assert.deepEqual(comparable(storedRaw),modern,'old build did not alter original raw price or image');
 assert.equal(await oldPage.evaluate(()=>getOfflineOutbox()[0]?.operationId),pending.operationId);
 assert.equal(await oldPage.evaluate(()=>JSON.parse(localStorage.getItem('moit_aden_saved_history_v1'))[0].state.notes),'conflict branch');
 await oldPage.goto(origin+'/primary/index.html?v3Primary=1',{waitUntil:'load'});await ready(oldPage,true);
 assert.deepEqual(await oldPage.evaluate(()=>collectFullFormState()),modern,'re-upgrade exact restore');
 await idle(oldPage);
 const re=await oldPage.evaluate(()=>MoitV3Primary.exportRecovery());
 assert(re.durable.drafts.some(d=>d.state.notes==='conflict branch'));assert.equal(re.outbox.rows[0].operationId,pending.operationId);
 await p.reload({waitUntil:'load'});await ready(p,true);assert.deepEqual(await p.evaluate(()=>collectFullFormState()),modern,'original profile remains untouched by rollback rehearsal');
 assert.equal(posts.length,0);
 fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({status:'PASS',method:'actual old build, primary, fresh-profile compatibility restoration, re-upgrade',formattedPriceIds,preservedPhotos:1,conflictBranches:2,pendingOperations:1,originalProfileUnchanged:true,automaticInPlaceRollback:false},null,2));
 console.log('ROLLBACK_REHEARSAL_PASS '+name);
 await restored.close();await original.close();
 }finally{await b.close();}
 }}finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
