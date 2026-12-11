'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks'),{chromium,firefox}=require('playwright');
const dirs={baseline:path.resolve(process.env.MOIT_V566_DIST||''),preFix:path.resolve(process.env.MOIT_V567_PRE_FIX_DIST||''),candidate:path.resolve('hosting-dist')};
assert.ok(process.env.MOIT_V566_DIST,'exact v56.6 staged build is mandatory');
assert.ok(process.env.MOIT_V567_PRE_FIX_DIST,'exact failed v56.7 staged build is mandatory');
const results=[];
function serverFor(dist){
 const allowed=new Set(fs.readdirSync(dist));
 return http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!allowed.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,n)));});
}
const p95=a=>a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1];
async function run(browser,engine,origin,kind){
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block'});const posts=[],errors=[];
 try{
 await ctx.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET')posts.push(r.method());if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();return route.abort();});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
 await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof collectFullFormState==='function'&&moitQueueLoaded);
 await page.evaluate(()=>{const dir=document.getElementById('directorateSelect');dir.value='المعلا';document.getElementById('visitDateInput').value='2026-12-10';dir.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.tab-btn[data-filter="prices"]').click();});
 const fields=page.locator('.price-input');
 const ids=await fields.evaluateAll(els=>els.map(e=>e.dataset.priceId));
 assert.equal(ids.length,89);assert.equal(new Set(ids).size,89);
 const pairs=ids.map((id,i)=>[id,12000+i*25]);
 // Separate browser click dispatch from actionability/scroll overhead.
 await page.evaluate(()=>{
   window.__moitPerfClick={};
   window.addEventListener('click',e=>{if(e.target.closest?.('#moit567PasteApply'))window.__moitPerfClick.start=performance.now();},true);
   window.addEventListener('click',e=>{if(e.target.closest?.('#moit567PasteApply'))window.__moitPerfClick.end=performance.now();});
 });
 const phaseMs={},start=performance.now();
 if(kind==='baseline'){
   for(let i=0;i<pairs.length;i++)await fields.nth(i).fill(String(pairs[i][1]));
 }else{
   // Direct clipboard route: the complete Excel range is pasted into the
   // active price field, then the same visible review is explicitly confirmed.
   // Synthetic clipboard payload is used only for browser portability; the
   // actual production event handler and save path are exercised.
   await fields.first().focus();
   phaseMs.focus=performance.now()-start;
   const payload=pairs.map(([id,value])=>id+'\t'+value).join('\n');
   const pasteStart=performance.now();
   const handled=await fields.first().evaluate((el,text)=>{
     const dt=new DataTransfer();dt.setData('text/plain',text);
     const ev=new Event('paste',{bubbles:true,cancelable:true});
     Object.defineProperty(ev,'clipboardData',{value:dt});
     const t=performance.now();el.dispatchEvent(ev);
     return {handled:ev.defaultPrevented,dispatchMs:performance.now()-t};
   },payload);
   phaseMs.pasteRoundTrip=performance.now()-pasteStart;
   phaseMs.pasteHandler=handled.dispatchMs;
   assert.equal(handled.handled,true,'actual clipboard handler accepted the range');
   const previewStart=performance.now();
   await page.locator('#moit567PasteReview').waitFor({state:'visible'});
   phaseMs.previewWait=performance.now()-previewStart;
   const clickStart=performance.now();
   await page.locator('#moit567PasteApply').click();
   phaseMs.clickRoundTrip=performance.now()-clickStart;
 }
 const elapsed=performance.now()-start;
 if(kind!=='baseline'){
   const e=await page.evaluate(()=>window.__moitPerfClick);
   phaseMs.clickHandler=Number.isFinite(e.start)&&Number.isFinite(e.end)?e.end-e.start:null;
   phaseMs.clickOutsideHandler=phaseMs.clickHandler===null?null:Math.max(0,phaseMs.clickRoundTrip-phaseMs.clickHandler);
 }
 const snapshot=await page.evaluate(()=>({state:collectFullFormState(),durable:JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')||'null')}));
 const numeric=v=>Number(String(v).replaceAll(',',''));
 for(const [id,value] of pairs){assert.equal(numeric(snapshot.state.prices[id]),value,'form '+id);assert.equal(numeric(snapshot.durable?.prices[id]),value,'durable '+id);}
 // The same synchronous input-dispatch workload on both releases; not a
 // claim about the duration of actual human field work.
 const samples=await page.evaluate(()=>Array.from({length:30},(_,i)=>{const el=document.querySelectorAll('.price-input')[i],t=performance.now();el.value=String(12500+i*25);el.dispatchEvent(new Event('input',{bubbles:true}));return performance.now()-t;}));
 assert.deepEqual(posts,[],'no network writes');assert.deepEqual(errors,[],'no JS errors');
 return {engine,kind,elapsedMs:elapsed,dispatchP95Ms:p95(samples),phaseMs,ids};
 }finally{await ctx.close();}
}
(async()=>{
 const servers=Object.fromEntries(Object.entries(dirs).map(([k,d])=>[k,serverFor(d)]));
 try{
 await Promise.all(Object.values(servers).map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));
 const origins=Object.fromEntries(Object.entries(servers).map(([k,s])=>[k,'http://127.0.0.1:'+s.address().port]));
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
   const browser=await engine.launch();
   try{
     // Six independent fresh contexts per version with balanced ordering;
     // retain all samples including the exact previously failing candidate.
     const samples={baseline:[],preFix:[],candidate:[]};
     const orders=[['baseline','preFix','candidate'],['preFix','candidate','baseline'],['candidate','baseline','preFix'],['baseline','candidate','preFix'],['preFix','baseline','candidate'],['candidate','preFix','baseline']];
     for(const order of orders){
       const trial={};
       for(const kind of order)trial[kind]=await run(browser,name,origins[kind],kind);
       assert.deepEqual(trial.candidate.ids,trial.baseline.ids,'catalog order is unchanged');
       assert.deepEqual(trial.preFix.ids,trial.baseline.ids,'pre-fix catalog is unchanged');
       for(const kind of order)samples[kind].push(trial[kind]);
     }
     const median=a=>{const s=a.slice().sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
     const elapsedOf=kind=>median(samples[kind].map(x=>x.elapsedMs));
     const baselineMs=elapsedOf('baseline'),preFixBatchMs=elapsedOf('preFix'),candidateBatchMs=elapsedOf('candidate');
     const phasesOf=kind=>Object.fromEntries(Object.keys(samples[kind][0].phaseMs).map(key=>{
       const v=samples[kind].map(x=>x.phaseMs[key]).filter(Number.isFinite);return [key,v.length?median(v):null];
     }));
     results.push({engine:name,baselineMs,preFixBatchMs,candidateBatchMs,batchImprovementPct:100*(1-candidateBatchMs/baselineMs),improvementVsPreFixPct:100*(1-candidateBatchMs/preFixBatchMs),baselineDispatchP95Ms:Math.max(...samples.baseline.map(x=>x.dispatchP95Ms)),candidateDispatchP95Ms:Math.max(...samples.candidate.map(x=>x.dispatchP95Ms)),baselineActions:89,candidateActions:3,preFixPhases:phasesOf('preFix'),candidatePhases:phasesOf('candidate'),baselineSamples:samples.baseline.map(({ids,...r})=>r),preFixSamples:samples.preFix.map(({ids,...r})=>r),candidateSamples:samples.candidate.map(({ids,...r})=>r)});
   }finally{await browser.close();}
 }
 fs.mkdirSync('smart-entry-acceptance',{recursive:true});
 const report={scope:'Automated 89-item fixture: baseline sequential input vs candidate direct Excel clipboard batch with mandatory preview/confirmation; same exact staged catalog, median of six balanced independent runs per version, exact failed pre-fix included, separate focus/paste/preview/confirmation timings and all samples retained. The explicit clipboard panel remains covered separately by functional acceptance. Not a human time study.',results};
 fs.writeFileSync('smart-entry-acceptance/performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 for(const r of results){assert.ok(r.batchImprovementPct>=50,'batch speed target '+r.engine);assert.ok(r.candidateDispatchP95Ms<=100,'manual input P95 target '+r.engine);}
 }finally{await Promise.all(Object.values(servers).map(s=>new Promise(r=>s.close(r))));}
})().catch(e=>{console.error(e);process.exitCode=1;});
