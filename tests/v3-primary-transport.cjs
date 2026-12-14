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
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch({headless:true});
 try{const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const actions=[],committed=new Map(),errors=[];let drop=true;
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===origin&&req.method()==='GET')return route.continue();
  if(u.hostname!=='script.google.com'||req.method()!=='POST')return route.abort();
  let d;try{d=JSON.parse(req.postData()||'{}');}catch(_){return route.abort();}
  actions.push({action:d.action,op:d.operationId});
  const send=j=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(j)});
  if(d.action==='verify_dir_pin')return send({status:'success',valid:true,sessionToken:token,directorate:dir,expiresAt:Date.now()+600000});
  if(d.sessionToken!==token||d.directorate&&d.directorate!==dir)return send({status:'error',code:'AUTH_REQUIRED'});
  if(d.action==='report_head')return send({status:'success',found:false,directorate:d.directorate,visitDate:d.visitDate,revision:0});
  if(d.action==='operation_status'){const r=committed.get(d.operationId);return send(r?{status:'success',found:true,state:'COMMITTED',operationId:r.operationId,reportId:r.reportId,revision:r.revision,payloadHash:r.payloadHash,receipt:r}:{status:'success',found:false,state:'NOT_FOUND'});}
  if(d.action==='report_upsert'){assert(!committed.has(d.operationId),'duplicate server write');const r={status:'success',state:'COMMITTED',operationId:d.operationId,directorate:d.directorate,visitDate:d.visitDate,reportId:'REP-'+d.operationId,revision:d.baseRevision+1,payloadHash:fixtureHash(d),auditLogged:true,evidenceFailedCount:0};committed.set(d.operationId,r);if(drop){drop=false;return route.abort();}return send(r);}
  if(d.action==='read_data')return send({status:'success',reports:[],evidenceRows:[],campaigns:[],campaignRows:[]});
  if(d.action==='agent_registry_read')return send({status:'success',enabled:true,rows:[]});
  return send({status:'error',code:'UNKNOWN_ACTION'});
 });
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.type()==='prompt'?d.accept('اختبار'):d.accept());
 const ready=()=>page.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&moitQueueLoaded&&!window.__moitOutboxCorrupt);
 await page.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load'});await ready();
 await page.evaluate(async({dir,date})=>{const sel=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');sel.value=dir;v.value=date;sel._moitPreviousScope=dir;v._moitPreviousScope=date;sel.dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('notesTextarea').value='offline immutable fixture';if(!await districtReportReviewSave())throw Error('SAVE');},{dir,date});
 await ctx.setOffline(true);
 await page.locator('#sendToGsBtn').evaluate(b=>b.click());
 await page.waitForFunction(()=>getOfflineOutbox().length===1);
 const first=await page.evaluate(()=>getOfflineOutbox()[0]);
 check(!first.attempted&&!first.payload.sessionToken,'durable offline request');
 check(await page.evaluate(p=>moitCanonicalReportHash(p),first.payload)===fixtureHash(first.payload),'canonical hash agreement');
 check(!actions.some(x=>x.action==='report_upsert'),'offline no write');
 // Restart before authentication: pinned source and outbox must both survive.
 await ctx.setOffline(false);await page.reload({waitUntil:'load'});await ready();
 check(await page.evaluate(op=>getOfflineOutbox()[0]?.operationId===op,first.operationId),'same operation after reload');
 check(await page.evaluate(()=>document.getElementById('notesTextarea').value==='offline immutable fixture'),'draft restored');
 // Simulate a newer local edit while an older report is awaiting its receipt.
 await page.evaluate(async()=>{document.getElementById('notesTextarea').value='newer unsent edit';if(!await districtReportReviewSave())throw Error('SAVE');window.moitDownloadCommittedPdf=async()=> 'failed';window.__receiptAborts=0;window.__receiptFaultEnabled=true;const add=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(...args){if(this.name==='receipts'&&window.__receiptFaultEnabled){window.__receiptAborts++;this.transaction.abort();return undefined;}return add.apply(this,args);};});
 await page.evaluate(dir=>{void window.promptCloudPinBeforeSubmit(dir,'اختبار التوثيق')},dir);
 await page.locator('#dirPinGateInput').fill('2468');await page.locator('#dirPinGateConfirmBtn').click();
 await page.waitForFunction(()=>getOfflineOutbox()[0]?.attempted===true&&!_outboxSyncRunning);
 check(committed.has(first.operationId),'server committed; reply lost');
 await page.waitForFunction(()=>window.__receiptAborts>0&&!_outboxSyncRunning,null,{timeout:45000});
 check(await page.evaluate(op=>getOfflineOutbox().some(x=>x.operationId===op),first.operationId),'receipt abort keeps exact queue operation');
 check(await page.evaluate(async()=> (await MoitV3Primary.listReceipts()).length===0),'aborted ledger empty');
 await page.evaluate(()=>{window.__receiptFaultEnabled=false;scheduleMoitSync(0);});
 await page.waitForFunction(()=>getOfflineOutbox().length===0,null,{timeout:60000});
 check(actions.filter(x=>x.action==='report_upsert'&&x.op===first.operationId).length===1,'no duplicate write after lost reply and ledger failure');
 check(actions.filter(x=>x.action==='operation_status'&&x.op===first.operationId).length>=2,'same operation reconciled via journal');
 check(await page.evaluate(async op=>(await MoitV3Primary.listReceipts()).some(r=>r.operationId===op),first.operationId),'verified ledger committed before removal');
 check(await page.evaluate(()=>document.getElementById('notesTextarea').value==='newer unsent edit'),'newer edit preserved');
 check(!errors.length,'no unhandled page errors');
 console.log('PRIMARY_TRANSPORT_PASS '+name+' offline, reload, lost reply, ledger abort, same-operation retry, newer edit retained');
 await ctx.close();
 }finally{await browser.close();}
 }}finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
