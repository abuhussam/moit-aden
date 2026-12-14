'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const roots={base:path.resolve(process.argv[2]||'baseline-src/hosting-dist'),head:path.resolve('hosting-dist')},out='v3-storage-baseline';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),[,tag,file='index.html']=url.pathname.split('/');const root=roots[tag];if(req.method!=='GET'||!root||!file||path.basename(file)!==file||!fs.existsSync(path.join(root,file))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'application/javascript':file.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,file)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch(),results=[];
try{for(let cycle=0;cycle<3;cycle++){for(const tag of cycle%2?['head','base']:['base','head']){for(const count of [0,2,10,20]){
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});let posts=0;
 try{
 await ctx.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(req.method()==='GET'&&u.origin===origin&&u.pathname.startsWith('/'+tag+'/'))return route.continue();if(req.method()==='POST')posts++;return route.abort();});
 const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 const start=Date.now();await p.goto(origin+'/'+tag+'/index.html',{waitUntil:'load'});await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof districtReportReviewSave==='function');const openingMs=Date.now()-start;
 const m=await p.evaluate(async count=>{
  const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2026-12-14';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));
  const c=document.createElement('canvas');c.width=96;c.height=96;const g=c.getContext('2d');g.fillStyle='#087f79';g.fillRect(0,0,96,96);const photo=c.toDataURL('image/jpeg',.65);
  const log=document.getElementById('logTbody');while(log.children.length<Math.ceil(count/2))appendLogRow();
  for(let i=0;i<Math.ceil(count/2);i++){const row=log.children[i];row._evidenceOwner=MoitReportIntegrity.scope(d.value,v.value);row.querySelector('.log-firm').value='fixture-'+i;row.querySelector('.log-type').value='fixture';row._photos=[photo,photo].slice(0,Math.min(2,count-i*2));}
  const actual=collectFullFormState().logRows.reduce((n,r)=>n+(r.photos||[]).length,0);if(actual!==count)throw Error('fixture photo count mismatch '+actual);
  const notes=document.getElementById('notesTextarea'),times=[];
  for(let i=0;i<20;i++){notes.value='fixture edit '+i;const t=performance.now();if(districtReportReviewSave()!==true)throw Error('baseline save failed');times.push(performance.now()-t);}
  const inventory=()=>{const rows=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),v=localStorage.getItem(k);rows.push({keyClass:k.startsWith('moit_v567_scoped_draft_v1_')?'moit_v567_scoped_draft_v1_*':k,utf16Bytes:2*(k.length+v.length)});}return {entries:rows,utf16Bytes:rows.reduce((n,r)=>n+r.utf16Bytes,0)};};
  const beforeHistory=inventory();
  for(let i=0;i<25;i++){notes.value='fixture history '+i;document.getElementById('saveInternalBtn').click();}
  const history=JSON.parse(localStorage.getItem('moit_aden_saved_history_v1')||'[]');if(history.length!==25)throw Error('manual history count '+history.length);
  const afterHistory=inventory(),estimate=navigator.storage?.estimate?await navigator.storage.estimate():null;
  const databases=indexedDB.databases?await indexedDB.databases():null;
  return {times,beforeHistory,afterHistory,estimate,databases,historyCount:history.length,photoCount:actual,jpegBytes:atob(photo.split(',')[1]).length};
 },count);
 assert.equal(posts,0,'unexpected POST blocked by fixture');
 const sorted=[...m.times].sort((a,b)=>a-b),result={tag,cycle,count,openingMs,p50:sorted[Math.ceil(sorted.length*.5)-1],p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1),...m};results.push(result);fs.writeFileSync(path.join(out,'raw.json'),JSON.stringify({browser:browser.version(),cpuThrottle:4,scope:'synthetic original district page, synchronous save only, no production calls; not G7 full performance gate',results},null,2));console.log(tag+' cycle '+cycle+' photos '+count+' p95 '+result.p95+' ms LS '+m.afterHistory.utf16Bytes);
 }finally{await ctx.close();}
}}}}finally{await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
