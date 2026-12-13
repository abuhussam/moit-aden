'use strict';
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync('index.html','utf8'),core=source.match(/\/\/ BEGIN P1_PRIMARY_STORE\n([\s\S]*?)\/\/ END P1_PRIMARY_STORE/)[1];
const dist=path.resolve('hosting-dist'),allowed=new Set(fs.readdirSync(dist)),fixture='<!doctype html><meta charset="utf-8"><script>'+core+'\n</script>';
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1);if(n==='fixture'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fixture);}if(req.method!=='GET'||!allowed.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,n)));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{browser=await chromium.launch();const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:393,height:851}});
 await ctx.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 const p=await ctx.newPage();await p.goto(origin+'/fixture');
 const result=await p.evaluate(async()=>{
   const ok=(v,m)=>{if(!v)throw Error(m);},s={directorate:'التواهي',visitDate:'2026-12-13',prices:{f1:'100',f2:null,f3:0},gasRows:[{a:1,b:2}],logRows:[],seizRows:[]};
   const first=await MoitP1Primary.commit(s,0),scope=first.scope;ok(first.status==='saved'&&first.revision===1,'initial');
   const same=await MoitP1Primary.commit({...s,prices:{f3:0,f2:null,f1:'100'},_savedAtIso:'different'},0);
   ok(same.status==='unchanged'&&same.revision===1,'timestamp/key order dedup');
   const changed={...s,prices:{...s.prices,f2:''}};
   const second=await MoitP1Primary.commit(changed,1);ok(second.revision===2,'revision');
   const conflict=await MoitP1Primary.commit({...s,prices:{...s.prices,f1:'777'}},1);
   ok(conflict.status==='conflict'&&(await MoitP1Primary.get(scope)).revision===2,'stale writer');
   const repeat=await MoitP1Primary.commit({...s,prices:{...s.prices,f1:'777'},_savedAt:'changed'},1);ok(repeat.id===conflict.id,'conflict dedup');
   const other=await MoitP1Primary.commit({...s,directorate:'المعلا'},0);ok(other.scope!==scope,'district isolation');
   const replaced=await MoitP1Primary.commit(s,2,{replace:true});ok(replaced.status==='saved'&&replaced.archivedId&&replaced.revision===3,'explicit replace archives old');
   const archive=await MoitP1Primary.conflict(replaced.archivedId);ok(JSON.parse(archive.raw).prices.f2==='','preserved empty');
   let n=0;try{for(;n<200;n++)localStorage.setItem('fill-'+n,'x'.repeat(65536));}catch(e){ok(e.name==='QuotaExceededError','quota');}
   ok(n<200,'quota actually reached');
   const third=await MoitP1Primary.commit({...s,prices:{...s.prices,f1:'333'}},3);ok(third.revision===4,'IDB independent of localStorage');
   const list=await MoitP1Primary.list();ok(list.drafts.length===2&&list.conflicts.length===2,'stable identity');
   return {scope,revision:third.revision,filled:n};
 });console.log('PASS P1-C01 exact dedup, revision CAS, conflict preservation, scope isolation, explicit replacement, real LocalStorage quota',JSON.stringify(result));
 for(let i=0;i<100;i++){await p.reload();const r=await p.evaluate(s=>MoitP1Primary.get(s),result.scope);assert.equal(r.revision,4);}console.log('PASS P1-C02 100 real reloads retain one scope and revision');
 const p2=await ctx.newPage();await p2.goto(origin+'/fixture');
 const res=await Promise.all([p,p2].map((q,i)=>q.evaluate(({scope,i})=>MoitP1Primary.get(scope).then(r=>MoitP1Primary.commit({...JSON.parse(r.raw),notes:'parallel '+i},4)),{scope:result.scope,i})));
 assert.equal(res.filter(r=>r.status==='saved').length,1);assert.equal(res.filter(r=>r.status==='conflict').length,1);console.log('PASS P1-C03 concurrent writers retain both versions');
 const app=await browser.newContext({serviceWorkers:'block',viewport:{width:393,height:851}});
 let posts=0;await app.route('**/*',r=>{const req=r.request();if(req.method()!=='GET')posts++;return req.method()==='GET'&&req.url().startsWith(origin+'/')?r.continue():r.abort();});
 const page=await app.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss());
 await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
 await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
 const dbRecord=async(dir,date)=>page.evaluate(async({dir,date})=>{const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('MOIT_P1_PRIMARY_DRAFT_V1',1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});try{return await new Promise((resolve,reject)=>{const tx=db.transaction('drafts','readonly'),q=tx.objectStore('drafts').get(JSON.stringify([dir,date]));q.onsuccess=()=>resolve(q.result||null);q.onerror=()=>reject(q.error);});}finally{db.close();}},{dir,date});
 const dirs=await page.locator('#directorateSelect option').evaluateAll(xs=>xs.map(x=>x.value).filter(Boolean));
 assert.equal(dirs.length,8);
 for(let i=0;i<dirs.length;i++){
   const dir=dirs[i],date='2026-12-13';
   await page.evaluate(({dir,date,i})=>{const d=document.getElementById('directorateSelect'),t=document.getElementById('visitDateInput');d.value=dir;t.value=date;const f=document.querySelector('.price-input');f.value=String(7000+i);f.dispatchEvent(new Event('input',{bubbles:true}));},{dir,date,i});
   let rec;for(let j=0;j<80;j++){await page.waitForTimeout(100);rec=await dbRecord(dir,date);if(rec&&JSON.parse(rec.raw).prices.f1===String(7000+i))break;}
   assert(rec&&JSON.parse(rec.raw).prices.f1===String(7000+i),'actual app draft '+dir+' '+JSON.stringify({errors,status:await page.locator('#moit567SaveStatus').innerText()}));
 }
 console.log('PASS P1-C04 all 8 district primary autosaves; no production requests');
 assert.equal(posts,0);assert.deepEqual(errors,[]);
 await app.close();await ctx.close();
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
