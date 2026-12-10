'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks'),{chromium,firefox}=require('playwright');
const dirs={baseline:path.resolve(process.env.MOIT_V566_DIST||''),candidate:path.resolve('hosting-dist')};
assert.ok(process.env.MOIT_V566_DIST,'exact v56.6 staged build is mandatory');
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
 const start=performance.now();
 if(kind==='baseline'){
   for(let i=0;i<pairs.length;i++)await fields.nth(i).fill(String(pairs[i][1]));
 }else{
   await fields.first().focus();await page.locator('#moit567OpenPaste').click();
   await page.locator('#moit567PasteInput').fill(pairs.map(([id,value])=>id+'\t'+value).join('\n'));
   await page.locator('#moit567PastePrepare').click();
   await page.locator('#moit567PasteReview').waitFor({state:'visible'});
   await page.locator('#moit567PasteApply').click();
 }
 const elapsed=performance.now()-start;
 const snapshot=await page.evaluate(()=>({state:collectFullFormState(),durable:JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')||'null')}));
 const numeric=v=>Number(String(v).replaceAll(',',''));
 for(const [id,value] of pairs){assert.equal(numeric(snapshot.state.prices[id]),value,'form '+id);assert.equal(numeric(snapshot.durable?.prices[id]),value,'durable '+id);}
 // The same synchronous input-dispatch workload on both releases; not a
 // claim about the duration of actual human field work.
 const samples=await page.evaluate(()=>Array.from({length:30},(_,i)=>{const el=document.querySelectorAll('.price-input')[i],t=performance.now();el.value=String(12500+i*25);el.dispatchEvent(new Event('input',{bubbles:true}));return performance.now()-t;}));
 assert.deepEqual(posts,[],'no network writes');assert.deepEqual(errors,[],'no JS errors');
 return {engine,kind,elapsedMs:elapsed,dispatchP95Ms:p95(samples),ids};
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
     const base=await run(browser,name,origins.baseline,'baseline'),next=await run(browser,name,origins.candidate,'candidate');
     assert.deepEqual(next.ids,base.ids,'catalog order is unchanged');
     results.push({engine:name,baselineMs:base.elapsedMs,candidateBatchMs:next.elapsedMs,batchImprovementPct:100*(1-next.elapsedMs/base.elapsedMs),baselineDispatchP95Ms:base.dispatchP95Ms,candidateDispatchP95Ms:next.dispatchP95Ms});
   }finally{await browser.close();}
 }
 fs.mkdirSync('smart-entry-acceptance',{recursive:true});
 const report={scope:'Automated 89-item fixture: baseline sequential input vs candidate Excel clipboard batch; same exact staged catalog. Not a human time study.',results};
 fs.writeFileSync('smart-entry-acceptance/performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 for(const r of results){assert.ok(r.batchImprovementPct>=50,'batch speed target '+r.engine);assert.ok(r.candidateDispatchP95Ms<=100,'manual input P95 target '+r.engine);}
 }finally{await Promise.all(Object.values(servers).map(s=>new Promise(r=>s.close(r))));}
})().catch(e=>{console.error(e);process.exitCode=1;});
