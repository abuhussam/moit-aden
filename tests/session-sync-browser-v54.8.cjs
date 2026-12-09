'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const {createHash}=require('node:crypto');
const stable=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
function fixtureHash(p){const num=v=>v==null||v===''?null:Number(String(v).replaceAll(',','')),text=v=>v==null?'':String(v),c={action:'report_upsert',directorate:p.directorate,visitDate:p.visitDate,baseRevision:p.baseRevision,gasStation:text(p.gasStation),gasRows:(p.gasRows||[]).map(r=>({...r,qty:num(r.qty)}))};for(const k of ['usdSell','usdBuy','sarSell','sarBuy','gasTotal','violationsTotal','violatingFirms','actionsTotal','firmsCovered'])c[k]=num(p[k]);for(const k of ['supplyStatus','notes','inspectorName','directorName','visitIntro','visitAreas','visitActivities'])c[k]=text(p[k]);c.prices=Object.fromEntries(Object.entries(p.prices||{}).map(([k,v])=>[k,num(v)]));c.extraData=JSON.parse(JSON.stringify(p.extraData||{}));for(const k of ['violations','actions','poultryWeights'])if(c.extraData[k])c.extraData[k]=Object.fromEntries(Object.entries(c.extraData[k]).map(([f,v])=>[f,num(v)]));if(c.extraData.seizRows)c.extraData.seizRows=c.extraData.seizRows.map(r=>({...r,qty:num(r.qty)}));c.logRows=p.logRows||[];c.extraData.reconciliation={declaredViolations:c.violationsTotal,documentedViolations:c.logRows.length,declaredActions:c.actionsTotal,documentedActions:c.logRows.filter(r=>text(r.proc).trim()).length,uniqueDocumentedFirms:new Set(c.logRows.map(r=>text(r.firm).trim())).size,reason:text(c.extraData.reconciliation?.reason)};return createHash('sha256').update(stable(c),'utf8').digest('hex');}
const dist=path.resolve(__dirname,'../hosting-dist'),allow=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(req.method!=='GET'||!allow.has(n)){res.writeHead(404);return res.end();}
 const mime=n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':n.endsWith('.png')?'image/png':'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,n)));
});
const dir='صيرة (كريتر)',date='2026-12-01',token='fixture-sync-session',key='moit_aden_offline_outbox_v1';
let checks=0;const check=(v,m)=>{assert.ok(v,m);checks++};
async function waitQueueIdle(page){
  await page.waitForFunction(()=>!moitQueueLease&&!moitQueueLockPending&&!_outboxSyncRunning&&!moitSyncDispatching&&!window.__moitDirectSubmitBusy&&!window.__moitOutboxCancelling,null,{polling:100,timeout:20000});
}
// An ifAvailable lock may legitimately decline. Never assume that a test
// fixture was installed just because its wrapper promise resolved.
async function seedDurably(page,rows){
  for(let tries=0;tries<5;tries++){
    await waitQueueIdle(page);
    const written=await page.evaluate(async rows=>await moitWithOutboxLock(async()=>{await saveOfflineOutbox(rows);const record=await moitReadQueueRecord();return JSON.stringify(JSON.parse(record.raw))===JSON.stringify(rows);},{manual:false}),rows);
    if(written===true)return;
    await page.waitForTimeout(100);
  }
  throw Error('FIXTURE_DURABLE_WRITE_NOT_CONFIRMED');
}
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch({headless:true});
  try{
   const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
   const errors=[],actions=[],committed=new Map();let drop=false,authRejected=false,failBeforeCommit=false;
   const receipt=p=>({status:'success',state:'COMMITTED',operationId:p.operationId,directorate:p.directorate,visitDate:p.visitDate,reportId:'REP-'+p.operationId,revision:p.baseRevision+1,payloadHash:fixtureHash(p),auditLogged:true,evidenceFailedCount:0});
   await ctx.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin===origin&&req.method()==='GET')return route.continue();
    if(req.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();
    if(u.hostname!=='script.google.com'||req.method()!=='POST')return route.abort();
    let d;try{d=JSON.parse(req.postData()||'{}');}catch(_){return route.abort();}
    actions.push({action:d.action,op:d.operationId,dir:d.directorate});
    const send=j=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(j)});
    if(d.action==='verify_dir_pin')return send({status:'success',valid:true,sessionToken:token,directorate:dir,expiresAt:Date.now()+600000});
    // GAS readData_ uses the authenticated session's scope; scoped mutations still require exact directorate.
    const sessionScopedRead=['read_data','agent_registry_read','operation_status'].includes(d.action);
    if(d.sessionToken!==token||authRejected||(!sessionScopedRead&&d.directorate!==dir)||(sessionScopedRead&&d.directorate&&d.directorate!==dir))return send({status:'error',code:'AUTH_REQUIRED'});
    if(d.action==='report_head')return send({status:'success',found:false,directorate:d.directorate,visitDate:d.visitDate,revision:0});
    if(d.action==='operation_status'){
      const r=committed.get(d.operationId);return send(r?{status:'success',found:true,state:'COMMITTED',operationId:r.operationId,reportId:r.reportId,revision:r.revision,payloadHash:r.payloadHash,receipt:r}:{status:'success',found:false,state:'NOT_FOUND'});
    }
    if(d.action==='report_upsert'){
      if(failBeforeCommit){failBeforeCommit=false;return route.abort('connectionreset');}
      const r=receipt(d);committed.set(d.operationId,r);
      if(drop){drop=false;return route.abort();}
      return send(r);
    }
    if(d.action==='read_data')return send({status:'success',reports:[],evidenceRows:[],campaigns:[],campaignRows:[]});
    return send({status:'error',code:'UNKNOWN_ACTION'});
   });
   await ctx.addInitScript(({key,dir,date})=>{if(!localStorage.getItem(key)){const op='OP-LEGACY-FIXTURE';localStorage.setItem(key,JSON.stringify([{key:dir+'|'+date,operationId:op,directorate:dir,visitDate:date,payload:{operationId:op,directorate:dir,visitDate:date,baseRevision:0,logRows:[{photos:['data:image/png;base64,synthetic']}],sessionToken:'legacy-token'},attempted:false}]));}},{key,dir,date});
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.type()==='prompt'?d.accept('اختبار'):d.accept());page.setDefaultTimeout(25000);
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>typeof window.collectFullFormState==='function'&&typeof processOfflineOutbox==='function'&&document.querySelectorAll('.price-input').length===89&&moitQueueLoaded&&!window.__moitOutboxCorrupt);
   await page.evaluate(({dir,date})=>{
     const sel=document.getElementById('directorateSelect');sel.value=dir;sel.dispatchEvent(new Event('change'));document.getElementById('visitDateInput').value=date;
     // PDF failure deliberately injected; prior PDF suites exercise actual rendering.
     window.__pdfCalls=[];window.moitDownloadCommittedPdf=async(r,p)=>{window.__pdfCalls.push({id:r.operationId,token:p.sessionToken,visitDate:p.visitDate});return 'failed';};
   },{dir,date});
   const migrated=await page.evaluate(async()=>{const r=await moitReadQueueRecord();return {marker:localStorage.getItem(OFFLINE_OUTBOX_KEY)===MOIT_QUEUE_MARKER,rows:JSON.parse(r.raw)};});
   check(migrated.marker&&migrated.rows.length===1&&migrated.rows[0].payload.logRows[0].photos[0]==='data:image/png;base64,synthetic'&&!migrated.rows[0].payload.sessionToken,'legacy migration preserves image and strips credentials');
   await seedDurably(page,[]);
   check(await page.evaluate(()=>getOfflineOutbox().length===0),'legacy test cleanup committed');
   // Actual click on submit when no connection and no authenticated session.
   await ctx.setOffline(true);
   await page.locator('#sendToGsBtn').evaluate(b=>b.click());
   await page.waitForFunction(()=>getOfflineOutbox().length===1);
   const first=await page.evaluate(()=>getOfflineOutbox()[0]);
   check(first.attempted===false&&!first.payload.sessionToken&&!first.payload.dirPin,'offline durable before auth');
   check(await page.evaluate(p=>moitCanonicalReportHash(p),first.payload)===fixtureHash(first.payload),'canonical server digest agreement');
   check(!actions.some(x=>x.action==='report_upsert'||x.action==='verify_dir_pin'),'offline no network');
   await ctx.setOffline(false);
   await page.evaluate(()=>window.dispatchEvent(new Event('online')));
   await page.waitForFunction(()=>document.getElementById('offlineOutboxList').innerText.includes('بانتظار توثيق'));
   check(await page.evaluate(()=>getOfflineOutbox().length===1),'online without session retains queue');
   // Authenticate through actual PIN dialog; automatic scheduler must resume without clicking pending sync.
   await page.evaluate(dir=>{void window.promptCloudPinBeforeSubmit(dir,'اختبار التوثيق')},dir);
   await page.locator('#dirPinGateInput').fill('2468');
   await page.locator('#dirPinGateConfirmBtn').click();
   try{
     await page.waitForFunction(dir=>!!moitDirSession(dir),dir,{timeout:15000});
     await page.waitForFunction(()=>getOfflineOutbox().length===0);
     await page.waitForFunction(()=>window.__pdfCalls.length===1);
   }catch(e){
     console.error('SYNC_LOGIN_DIAGNOSTIC',JSON.stringify({browser:name,actions:actions.map(x=>x.action),errors,view:await page.evaluate(dir=>({online:navigator.onLine,session:!!moitDirSession(dir),directBusy:!!window.__moitDirectSubmitBusy,syncBusy:_outboxSyncRunning,modal:document.getElementById('dirCloudPinGateModal').classList.contains('hidden'),pinError:document.getElementById('dirPinGateError').textContent,queue:getOfflineOutbox().map(x=>({attempted:x.attempted,error:x.lastErrorCode,review:x.needsReview,baseRevision:x.payload.baseRevision,hasUrl:!!x.webhookUrl,scopeMatches:x.directorate===dir,nextRetryAt:x.nextRetryAt})),pdf:window.__pdfCalls.length}),dir)}));
     throw e;
   }
   check(committed.has(first.operationId),'automatic submission after login');
   check(actions.filter(x=>x.action==='report_upsert'&&x.op===first.operationId).length===1,'exactly one write');
   check(await page.evaluate(()=>window.__pdfCalls[0].token===undefined),'PDF payload excludes session');
   const authN=actions.filter(x=>x.action==='verify_dir_pin').length;
   check(await page.evaluate(dir=>window.promptCloudPinBeforeSubmit(dir,'reuse'),dir)===true,'local session reuse');
   check(actions.filter(x=>x.action==='verify_dir_pin').length===authN,'no second auth request');
   // Create an independent immutable synthetic queued operation. Lose its reply after commit.
   const next={...first,operationId:'OP-LOST-'+name,visitDate:'2026-12-02',key:dir+'|2026-12-02',payload:{...first.payload,operationId:'OP-LOST-'+name,visitDate:'2026-12-02'},attempted:false};
   drop=true;
   await seedDurably(page,[next]);
   // No manual processOfflineOutbox call: durable-save completion wakes the scheduler.
   await page.waitForFunction(()=>getOfflineOutbox()[0]?.attempted===true&&!_outboxSyncRunning);
   check(committed.has(next.operationId),'reply lost after synthetic commit');
   const retryDue=await page.evaluate(()=>getOfflineOutbox()[0]?.nextRetryAt);
   check(Number.isFinite(retryDue)&&retryDue>0,'retry deadline persisted');
   await page.evaluate(()=>{scheduleMoitSync(0);window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('pageshow'));});
   try{await page.waitForFunction(()=>getOfflineOutbox().length===0,null,{timeout:30000});}
   catch(e){console.error('LOST_RECEIPT_DIAGNOSTIC',JSON.stringify({browser:name,actions:actions.filter(x=>x.op===next.operationId).map(x=>x.action),view:await page.evaluate(dir=>({now:Date.now(),deadline:moitSyncWakeup.deadline(),session:!!moitDirSession(dir),syncBusy:_outboxSyncRunning,lockPending:moitQueueLockPending,hasLease:!!moitQueueLease,queue:getOfflineOutbox().map(x=>({attempted:x.attempted,review:x.needsReview,error:x.lastErrorCode,retry:x.nextRetryAt}))}),dir)}));throw e;}
   await page.waitForFunction(()=>window.__pdfCalls.length===2);
   check(actions.filter(x=>x.action==='report_upsert'&&x.op===next.operationId).length===1,'journal reconciles without reupload');
   check(actions.some(x=>x.action==='operation_status'&&x.op===next.operationId),'status queried after loss');
   check(await page.evaluate(()=>window.__pdfCalls[1].visitDate==='2026-12-02'),'PDF bound to queued snapshot');
   // NET-10/12: live browser request reset before the synthetic service commits.
   // A conflicting queue entry must not block this independent operation.
   const retry={...first,operationId:'OP-PRECOMMIT-'+name,visitDate:'2026-12-03',key:dir+'|2026-12-03',payload:{...first.payload,operationId:'OP-PRECOMMIT-'+name,visitDate:'2026-12-03'},attempted:false};
   const conflict={...first,operationId:'OP-REVIEW-'+name,visitDate:'2026-12-04',key:dir+'|2026-12-04',payload:{...first.payload,operationId:'OP-REVIEW-'+name,visitDate:'2026-12-04'},attempted:true,needsReview:true,lastErrorCode:'EVIDENCE_OWNER_MISMATCH'};
   failBeforeCommit=true;await seedDurably(page,[conflict,retry]);
   await page.waitForFunction(op=>getOfflineOutbox().some(x=>x.operationId===op&&x.attempted&&x.nextRetryAt>0)&&!_outboxSyncRunning,retry.operationId);
   check(!committed.has(retry.operationId),'connection reset before commit');
   await ctx.setOffline(true);
   check(await page.evaluate(op=>getOfflineOutbox().some(x=>x.operationId===op),retry.operationId),'queue survives interrupted connection');
   await ctx.setOffline(false);
   await page.waitForFunction(op=>!getOfflineOutbox().some(x=>x.operationId===op),retry.operationId,{timeout:30000});
   check(committed.has(retry.operationId),'automatic retry after connection reset');
   check(actions.filter(x=>x.op===retry.operationId&&x.action==='report_upsert').length===2,'same operation retried after journal NOT_FOUND');
   check(actions.some(x=>x.op===retry.operationId&&x.action==='operation_status'),'journal read precedes retry');
   check(await page.evaluate(op=>getOfflineOutbox().length===1&&getOfflineOutbox()[0].operationId===op,conflict.operationId),'independent conflict preserved');
   check(!actions.some(x=>x.op===conflict.operationId&&x.action==='report_upsert'),'permanent conflict never resent');
   await waitQueueIdle(page);
   // Same Send button must resume the durable operation, not allocate a new ID.
   const manualDate='2026-12-05';
   const digest=await page.evaluate(async date=>{document.getElementById('visitDateInput').value=date;return moitFormDigest(collectFullFormState());},manualDate);
   const manual={...first,operationId:'OP-SAME-SEND-'+name,visitDate:manualDate,key:dir+'|'+manualDate,payload:{...first.payload,operationId:'OP-SAME-SEND-'+name,visitDate:manualDate},attempted:false,formDigest:digest,nextRetryAt:Date.now()+600000};
   await seedDurably(page,[manual]);
   await waitQueueIdle(page);
   await page.locator('#sendToGsBtn').evaluate(b=>b.click());
   await page.waitForFunction(op=>!getOfflineOutbox().some(x=>x.operationId===op),manual.operationId,{timeout:30000});
   check(committed.has(manual.operationId),'same Send click resumes saved operation');
   check(actions.filter(x=>x.action==='report_upsert'&&x.op===manual.operationId).length===1,'same Send uses original ID exactly once');
   check(await page.evaluate(()=>getOfflineOutbox().length===0),'no duplicate queue entry');
   await waitQueueIdle(page);
   // Session rejected by backend; queue survives and waits for new authentication.
   const last={...next,operationId:'OP-EXPIRED-'+name,payload:{...next.payload,operationId:'OP-EXPIRED-'+name},attempted:false};
   authRejected=true;
   await seedDurably(page,[last]);
   try{
     await page.waitForFunction(({dir,op})=>!moitDirSession(dir)&&!_outboxSyncRunning&&getOfflineOutbox().some(x=>x.operationId===op&&x.lastErrorCode==='AUTH_REQUIRED'),{dir,op:last.operationId},{polling:100,timeout:25000});
   }catch(e){
     console.error('EXPIRED_SESSION_DIAGNOSTIC',JSON.stringify({browser:name,actions:actions.slice(-12).map(x=>({action:x.action,op:x.op})),view:await page.evaluate(dir=>({session:!!moitDirSession(dir),deadline:moitSyncWakeup.deadline(),pending:moitQueueLockPending,lease:!!moitQueueLease,dispatching:moitSyncDispatching,rows:getOfflineOutbox().map(x=>({op:x.operationId,error:x.lastErrorCode,attempted:x.attempted}))}),dir)}));throw e;
   }
   check(!committed.has(last.operationId),'expired session does not commit');
   check(await page.evaluate(()=>getOfflineOutbox().length===1),'expired auth preserves queue');
   check(await page.evaluate(()=>!JSON.stringify(localStorage).includes('fixture-sync-session')),'no session persisted');
   // Reload keeps durable queue, not authentication. No automatic cloud write without session.
   await waitQueueIdle(page);
   await page.reload({waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>typeof processOfflineOutbox==='function'&&getOfflineOutbox().length===1);
   check(await page.evaluate(dir=>!moitDirSession(dir),dir),'reload needs authentication');
   await page.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease,null,{polling:100,timeout:20000});
   check(await page.evaluate(async()=>{const r=await moitReadQueueRecord();return JSON.parse(r.raw).length===1&&localStorage.getItem(OFFLINE_OUTBOX_KEY)===MOIT_QUEUE_MARKER;}),'durable record survives reload');
   // Real IndexedDB lease fallback: force absence of Web Locks in a second page.
   const other=await ctx.newPage();
   const nav=[];other.on('framenavigated',f=>{if(f===other.mainFrame())nav.push(new URL(f.url()).pathname);});other.on('pageerror',e=>errors.push(String(e)));
   await other.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
   await other.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   try{await other.waitForFunction(()=>document.readyState==='complete'&&typeof moitQueueLoaded!=='undefined'&&moitQueueLoaded&&!window.__moitOutboxCorrupt&&typeof navigator.locks==='undefined',null,{timeout:20000});}
   catch(e){console.error('FALLBACK_STARTUP_NAV',JSON.stringify({browser:name,nav,errors}));throw e;}
   check(await other.evaluate(()=>getOfflineOutbox().length===1),'second tab loads same durable queue without Web Locks');
   await waitQueueIdle(page);
   const owner=await page.evaluate(()=>moitAcquireQueueLease());
   check(!!owner,'lease acquired');
   try{
     check(await other.evaluate(async()=>{let ran=false;await moitWithOutboxLock(()=>{ran=true;},{manual:false});return !ran;}),'fallback excludes concurrent tab');
     check(await other.evaluate(async()=>{const r=await moitReadQueueRecord();try{await moitWriteQueueRecord({...r,revision:r.revision+1},r.revision,'wrong-owner');return false;}catch(_){return true;}}),'fenced transaction rejects foreign owner');
   }finally{await page.evaluate(owner=>moitRenewQueueLease(owner,true),owner);}
   await waitQueueIdle(other);
   check(await other.evaluate(async()=>{let ran=false;await moitWithOutboxLock(()=>{ran=true;},{manual:true});return ran;}),'fallback acquires after release');
   check(await other.evaluate(async()=>{let secondRan=false,ownerPreserved=false;await Promise.all([moitWithOutboxLock(async()=>{const owner=moitQueueLease;await new Promise(r=>setTimeout(r,80));ownerPreserved=!!owner&&owner===moitQueueLease;},{manual:false}),moitWithOutboxLock(()=>{secondRan=true;},{manual:false})]);return ownerPreserved&&!secondRan;}),'same-tab fallback preserves lease ownership');
   await other.close();
   check(errors.length===0,name+' no page errors: '+errors.join('; '));
   console.log('Phase2 real browser PASS',name,checks);
   await ctx.close();
  }finally{await browser.close();}
 }
 console.log('PHASE2_BROWSER_ASSERTIONS='+checks);
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
