'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),http=require('node:http');
const {chromium,firefox}=require('playwright');
const DIR='صيرة (كريتر)', DATE='2026-12-01';
const stats=a=>{assert(a.length>0);const s=[...a].sort((x,y)=>x-y);return {n:s.length,p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1]};};
const dist=[process.argv[2],process.argv[3]].map(x=>path.resolve(x||'missing-dist'));
for(const d of dist)assert(fs.existsSync(path.join(d,'index.html')),'missing hosting build '+d);
function serve(root){
 const allow=new Set(fs.readdirSync(root));
 return http.createServer((req,res)=>{
  const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(req.method!=='GET'||!allow.has(n)||!fs.statSync(path.join(root,n)).isFile()){res.writeHead(404);return res.end();}
  const mime=n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':n.endsWith('.png')?'image/png':'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,n)));
 });
}
async function run(engine,origin,name){
 const browser=await engine.launch({headless:true});
 const result={startup:[],price:[],pricePaint:[],session:[],save:[],fill:[],send:[],durableSend:[],longTasks:[],longTaskMs:[],heapDelta:[],warnings:[],storageReads:[],errors:[],startupTraces:[],libraryReady:[]};
 try{
  for(let pass=0;pass<5;pass++){
   const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
   const posts=[];
   try{
    await ctx.route('**/*',route=>{
     const req=route.request(),u=new URL(req.url());
     if(u.origin===origin&&req.method()==='GET')return route.continue();
     if(req.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();
     if(req.method()==='POST')posts.push(u.hostname);
     return route.abort();
    });
    await ctx.addInitScript(()=>{
     window.__perfLong=[];window.__perfLongSupported=typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('longtask');
     if(window.__perfLongSupported)new PerformanceObserver(l=>window.__perfLong.push(...l.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});
    });
    const page=await ctx.newPage();page.on('pageerror',e=>result.errors.push(String(e)));page.on('dialog',d=>d.type()==='prompt'?d.accept('اختبار'):d.accept());
    await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
    await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===81&&typeof window.collectFullFormState==='function'&&moitQueueLoaded&&!window.__moitOutboxCorrupt);
    result.startup.push(await page.evaluate(()=>performance.now()));
    result.startupTraces.push(await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return {domInteractive:n.domInteractive,domContentLoaded:n.domContentLoadedEventEnd,load:n.loadEventEnd,resources:performance.getEntriesByType('resource').map(r=>({name:r.name.split('?')[0],start:r.startTime,duration:r.duration,bytes:r.transferSize}))};}));
    await page.evaluate(({dir,date})=>{
     const sel=document.getElementById('directorateSelect');sel.value=dir;sel.dispatchEvent(new Event('change'));document.getElementById('visitDateInput').value=date;
     const inputs=[...document.querySelectorAll('.price-input')],ids=inputs.map(x=>x.dataset.priceId);
     const historical=Array.from({length:25},(_,i)=>({state:{directorate:dir,visitDate:'2026-11-'+String(30-i).padStart(2,'0'),prices:Object.fromEntries(ids.map((id,j)=>[id,1000+j*10])),notes:'x'.repeat(2048)}}));
     localStorage.setItem('moit_aden_saved_history_v1',JSON.stringify(historical));
     localStorage.setItem('moit_aden_saved_reports_v1',JSON.stringify(historical));
     inputs.forEach((x,i)=>x.value=String(1000+i*10));
     recalculateKPIs();evaluateAllPriceGuards();
    },{dir:DIR,date:DATE});
    // Let initialization timers settle before the interactive workload.
    await page.waitForTimeout(2200);
    await page.waitForFunction(()=>!!window.XLSX&&typeof window.html2canvas==='function'&&!!window.jspdf?.jsPDF&&!!window.pdfjsLib&&typeof window.html2pdf==='function',null,{timeout:25000});
    result.libraryReady.push(await page.evaluate(()=>({observedAt:performance.now(),resources:performance.getEntriesByType('resource').filter(r=>/xlsx\.bundle|html2canvas\.min|jspdf\.umd|pdf\.min|html2pdf\.bundle/.test(r.name)).map(r=>({name:r.name,start:r.startTime,duration:r.duration,bytes:r.transferSize}))})));
    const cdp=name==='chromium'?await ctx.newCDPSession(page):null;
    const heap=async()=>{if(!cdp)return null;await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize;};
    const before=await heap();
    const measured=await page.evaluate(async({dir,pass})=>{
     const out={price:[],pricePaint:[],session:[],save:[],fill:[],warnings:[],storageReads:0};
     const fields=[...document.querySelectorAll('.price-input')];
     const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const now=()=>performance.now();
     const start=now();
     const get=Storage.prototype.getItem;
     Storage.prototype.getItem=function(k){if(['moit_aden_saved_history_v1','moit_aden_saved_reports_v1','moit_aden_last_saved_report_v2','moit_aden_last_saved_report_v1','moit_aden_cloud_baseline_v1'].includes(k)||String(k).startsWith('moit_aden_radar_reference_v1_'))out.storageReads++;return get.call(this,k);};
     try{
      for(let i=0;i<40;i++){
       const el=fields[i%fields.length];el.value=String(i%4===0?1000000:1200+i);
       const t=now();el.dispatchEvent(new Event('input',{bubbles:true}));out.price.push(now()-t);await frame();out.pricePaint.push(now()-t);
       if(document.getElementById('kpiPricedCount').textContent.trim()!=='81')throw Error('priced KPI changed');
      }
     }finally{Storage.prototype.getItem=get;}
     out.warnings=getActivePriceGuardWarnings().map(w=>({id:w.id,val:w.val,reason:w.reason,suggest:w.suggest}));
     // Snapshot application uses the real full-state adapter, not a mock DOM.
     const snapshot=window.collectFullFormState();
     for(let i=0;i<6;i++){
      const t=now();window.applyFullFormState(snapshot);out.fill.push(now()-t);
      const state=window.collectFullFormState();
      if(JSON.stringify(state.prices)!==JSON.stringify(snapshot.prices)) {
       // The restore adapter intentionally formats numbers; compare numeric content.
       for(const k of Object.keys(snapshot.prices))if(parseNum(state.prices[k])!==parseNum(snapshot.prices[k]))throw Error('restore changed price '+k);
      }
     }
     // Actual save control plus readback of the primary local snapshot.
     for(let i=0;i<6;i++){
      const t=now();document.getElementById('saveInternalBtn').click();out.save.push(now()-t);
      const saved=JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')||'null');
      if(!saved||saved.directorate!==dir||Object.keys(saved.prices).length!==81)throw Error('local save not durable');
     }
     // Synthetic session issuance; real reuse path must avoid a server round trip.
     moitRememberDirSession(dir,{status:'success',valid:true,directorate:dir,sessionToken:'perf-fixture-'+pass,expiresAt:Date.now()+600000});
     for(let i=0;i<20;i++){const t=now();if(await window.promptCloudPinBeforeSubmit(dir,'perf fixture')!==true)throw Error('session reuse failed');out.session.push(now()-t);}
     moitClearDirSession(dir,'perf-fixture-'+pass);
     await frame();
     out.start=start;out.end=now();return out;
    },{dir:DIR,pass});
    for(const k of ['price','pricePaint','session','save','fill'])result[k].push(...measured[k]);
    result.warnings.push(measured.warnings);result.storageReads.push(measured.storageReads);
    const after=await heap();if(before!==null)result.heapDelta.push(after-before);
    const long=await page.evaluate(({start,end})=>window.__perfLongSupported?window.__perfLong.filter(x=>x.start>=start&&x.start<=end):null,measured);
    if(long){result.longTasks.push(long.length);result.longTaskMs.push(long.reduce((s,x)=>s+x.duration,0));}
    // Reset anomalous prices so normal validation cannot block the offline test.
    await page.evaluate(()=>{document.querySelectorAll('.price-input').forEach((x,i)=>x.value=String(1000+i*10));recalculateKPIs();evaluateAllPriceGuards();});
    await ctx.setOffline(true);
    await page.waitForFunction(()=>!moitQueueLease&&!moitQueueLockPending&&!_outboxSyncRunning&&!window.__moitDirectSubmitBusy&&!window.__moitOutboxCancelling);
    const send=await page.evaluate(async()=>{
     const t=performance.now();document.getElementById('sendToGsBtn').click();
     let acknowledged=null;
     while(performance.now()-t<10000){
      if(acknowledged===null&&(window.__moitDirectSubmitBusy||getOfflineOutbox().length))acknowledged=performance.now()-t;
      if(getOfflineOutbox().length){const r=await moitReadQueueRecord();if(JSON.parse(r.raw).length===1)return {ack:acknowledged,durable:performance.now()-t};}
      await new Promise(r=>setTimeout(r,5));
     }
     throw Error('offline send failed durable readback');
    });
    result.send.push(send.ack);result.durableSend.push(send.durable);
    assert(!posts.length,'unexpected external POST '+posts.join(','));
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
 assert(!result.errors.length,'browser errors '+result.errors.join('; '));
 const summary={};for(const k of ['startup','price','pricePaint','session','save','fill','send','durableSend','storageReads'])summary[k]=stats(result[k]);
 return {summary,longTasks:result.longTasks,longTaskMs:result.longTaskMs,heapDelta:result.heapDelta,warnings:result.warnings,startupTraces:result.startupTraces,libraryReady:result.libraryReady};
}
async function main(){
 const servers=dist.map(serve);await Promise.all(servers.map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));
 const urls=servers.map(s=>'http://127.0.0.1:'+s.address().port);
 const evidence={},failures=[];
 try{
  for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
   const before=await run(engine,urls[0],name),after=await run(engine,urls[1],name);
   evidence[name]={before,after};
   const gate=(ok,msg)=>{if(!ok)failures.push(name+': '+msg);};
   gate(JSON.stringify(before.warnings)===JSON.stringify(after.warnings),'warning semantics changed');
   for(const [k,limit] of Object.entries({price:100,pricePaint:100,session:100,save:500,fill:1000,send:150}))gate(after.summary[k].p95<limit,k+' P95 >= '+limit+' ms');
   gate(after.summary.startup.p95<=before.summary.startup.p95*.7,'startup improvement below 30%');
   gate(after.summary.storageReads.p95<before.summary.storageReads.p95,'historical source read count not improved');
   if(name==='chromium'){
    gate(before.longTasks.length===5&&after.longTasks.length===5,'long task measurement unavailable');
    gate(after.longTasks.reduce((a,b)=>a+b,0)<=before.longTasks.reduce((a,b)=>a+b,0)*.5,'long task count improvement below 50%');
   }
   // Post-GC delta is a diagnostic, not proof of zero memory leaks.
   fs.writeFileSync('v548-performance.json',JSON.stringify({evidence,failures,memoryLeak:'NOT PROVEN',realGAS:'NOT RUN',physicalDevices:'NOT RUN'},null,2));
   console.log(name,JSON.stringify({before:before.summary,after:after.summary,failures}));
  }
  if(failures.length)throw Error(failures.join('; '));
 }finally{await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
