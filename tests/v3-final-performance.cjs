'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const roots={base:path.resolve(process.argv[2]),primary:path.resolve('hosting-dist')},out='v3-final-performance';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const [,tag,name='index.html']=new URL(req.url,'http://localhost').pathname.split('/'),root=roots[tag];if(req.method!=='GET'||!root||path.basename(name)!==name||!fs.existsSync(path.join(root,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,name)));});
const pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,b=await chromium.launch(),results=[],failures=[];
try{for(const cpu of [4,6])for(let cycle=0;cycle<3;cycle++)for(const mode of (cycle%2?['primary','base']:['base','primary'])){
 const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});let posts=0;
 try{await ctx.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(q.method()==='GET'&&u.origin===origin)return r.continue();if(q.method()==='POST')posts++;return r.abort();});
 const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
 const url=origin+'/'+mode+'/index.html'+(mode==='primary'?'?v3Primary=1':'');
 const t=Date.now();await p.goto(url,{waitUntil:'load'});await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof districtReportReviewSave==='function');
 if(mode==='primary')await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert);
 const openingMs=Date.now()-t;
 const setup=await p.evaluate(async mode=>{
 const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2026-12-14';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));
 // Two distinct, deterministic actual JPEGs, repeated across ten violations.
 // Use a bounded high-repetition fixture that fits the legacy browser quota.
 const c=document.createElement('canvas');c.width=64;c.height=64;const g=c.getContext('2d'),photos=[];
 for(let k=0;k<2;k++){g.fillStyle=k?'#b54521':'#087f79';g.fillRect(0,0,64,64);g.fillStyle='#fff';g.fillRect(8+k*12,8,24,24);photos.push(c.toDataURL('image/jpeg',.65));}
 const log=document.getElementById('logTbody');while(log.children.length<10)appendLogRow();
 for(let i=0;i<10;i++){const row=log.children[i];row._evidenceOwner=MoitReportIntegrity.scope(d.value,v.value);row.querySelector('.log-firm').value='fixture-'+i;row.querySelector('.log-type').value='fixture';row._photos=[...photos];}
 const state=collectFullFormState();if(state.logRows.reduce((n,r)=>n+(r.photos||[]).length,0)!==20)throw Error('20_PHOTOS_REQUIRED');
 if(!await districtReportReviewSave())throw Error('INITIAL_SAVE');
 return {jpegBytes:photos.map(x=>atob(x.split(',')[1]).length)};
 },mode);
 const stageBefore=mode==='primary'?await p.evaluate(()=>MoitV3Primary.performanceStats()):null;
 const times=[],visual=[],eventTimes=[];
 for(let i=0;i<20;i++){const m=await p.evaluate(async({mode,i})=>{const n=document.getElementById('notesTextarea'),start=performance.now();let eventMs=null;const listener=e=>{if(e.detail.phase==='DURABLE'&&!e.detail.pending&&!e.detail.dirty&&MoitV3Primary.isDurable(collectFullFormState()))eventMs??=performance.now()-start;};if(mode==='primary')window.addEventListener('moit-v3-primary-state',listener);n.value='edit '+i;n.dispatchEvent(new Event('input',{bubbles:true}));const frame=await new Promise(r=>requestAnimationFrame(()=>r(performance.now()-start)));
 if(mode==='primary'){const until=performance.now()+15000;while(!MoitV3Primary.isCurrentDurable(collectFullFormState())){if(performance.now()>until)throw Error('AUTOSAVE_NOT_DURABLE');await new Promise(r=>setTimeout(r,10));}}
 else if(!districtReportReviewSave())throw Error('LEGACY_SAVE_NOT_DURABLE');
 if(mode==='primary')window.removeEventListener('moit-v3-primary-state',listener);
 return {ms:performance.now()-start,frame,eventMs};},{mode,i});times.push(m.ms);visual.push(m.frame);eventTimes.push(m.eventMs);}
 const stageAfter=mode==='primary'?await p.evaluate(()=>MoitV3Primary.performanceStats()):null;
 const m=await p.evaluate(async mode=>{
 const n=document.getElementById('notesTextarea');for(let i=0;i<25;i++){n.value='history '+i;if(mode==='primary'){if(!await MoitV3Primary.saveCheckpoint(collectFullFormState(),'perf'))throw Error('CHECKPOINT');}else document.getElementById('saveInternalBtn').click();}
 const reportBytes=Object.keys(localStorage).filter(k=>/moit_aden_last_saved_report|moit_aden_saved_history|moit_v567_scoped_draft|MOIT_DIR_AUTODRAFT/.test(k)).reduce((a,k)=>a+new TextEncoder().encode(k+localStorage.getItem(k)).length,0);
 const idb=mode==='primary'?await MoitV3Primary.accounting():null,count=mode==='primary'?(await MoitV3Primary.listDrafts()).filter(x=>x.draftId.startsWith('checkpoint:')).length:JSON.parse(localStorage.getItem('moit_aden_saved_history_v1')||'[]').length;
 return {reportBytes,idb,count,state:collectFullFormState(),estimate:await navigator.storage.estimate()};
 },mode);
 assert.equal(m.count,25);assert.equal(posts,0);
 const start=Date.now();await p.reload({waitUntil:'load'});await p.waitForFunction(()=>document.getElementById('notesTextarea')?.value==='history 24'&&(!window.MoitV3Primary||!document.querySelector('main').inert));const restoreMs=Date.now()-start;
 assert.deepEqual(await p.evaluate(()=>collectFullFormState()),m.state,'exact reload of 20 photos');
 const {state,...metrics}=m,idbBytes=m.idb?Object.values(m.idb).reduce((n,x)=>n+x.jsonUtf8Bytes+x.blobBytes,0):0;
 const record={mode,cpu,cycle,openingMs,restoreMs,photoCount:20,historyCount:m.count,stageBefore,stageAfter,...setup,...metrics,idbBytes,times,visual,eventTimes,p50:pct(times,.5),p95:pct(times,.95),max:Math.max(...times),visualP95:pct(visual,.95)};results.push(record);console.log('FINAL_PERF '+JSON.stringify({mode,cpu,cycle,p95:record.p95,visualP95:record.visualP95,restoreMs,reportBytes:m.reportBytes,idbBytes,stageBefore,stageAfter}));
 }catch(e){failures.push({mode,cpu,cycle,error:String(e)});console.error('FINAL_PERF_FAILURE',failures.at(-1));}finally{await ctx.close();}
 }
 const pairs=[];for(const cpu of [4,6])for(let cycle=0;cycle<3;cycle++){const old=results.find(x=>x.mode==='base'&&x.cpu===cpu&&x.cycle===cycle),next=results.find(x=>x.mode==='primary'&&x.cpu===cpu&&x.cycle===cycle);if(!old||!next)continue;const reduction=1-(next.reportBytes+next.idbBytes)/old.reportBytes,lsReduction=1-next.reportBytes/old.reportBytes;
 const gates={storage:reduction>=.5,legacy:lsReduction>=.8,autosave:cpu!==4||next.p95<=500,visual:cpu!==4||next.visualP95<=100,restore:next.restoreMs<=old.restoreMs*1.1};pairs.push({cpu,cycle,reduction,lsReduction,gates});}
 fs.writeFileSync(path.join(out,'raw.json'),JSON.stringify({browser:b.version(),fixture:'20 JPEG references / two distinct synthetic JPEGs; 25 unique versions; 20 edits; three alternating cycles at CPU 4x and 6x; logical bytes, no production requests',results,pairs,failures},null,2));
 console.log('FINAL_PERF_GATES '+JSON.stringify(pairs));
 assert.equal(failures.length,0);assert.equal(pairs.length,6);assert(pairs.every(x=>Object.values(x.gates).every(Boolean)),'performance gate failed; raw evidence retained');
 }finally{await b.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
