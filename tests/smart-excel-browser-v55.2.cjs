'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright'),XLSX=require('xlsx-js-style');
const dist=path.resolve('hosting-dist'),out=path.resolve('v552-excel-acceptance');fs.mkdirSync(out,{recursive:true});
const files=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1);if(req.method!=='GET'||!files.has(n)){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream'});res.end(fs.readFileSync(path.join(dist,n)));});
const lib=fs.readFileSync(require.resolve('xlsx-js-style/dist/xlsx.bundle.js'));
const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
const makeBytes=w=>XLSX.write(w,{bookType:'xlsx',type:'buffer',compression:true});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const results=[];
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();try{
   const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,serviceWorkers:'block'});
   const posts=[];await ctx.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(q.method()!=='GET'){let action='unknown';try{action=JSON.parse(q.postData()||'{}').action||'unknown';}catch(_){}posts.push(action);return r.abort();}if(u.origin===origin)return r.continue();if(u.pathname.endsWith('/xlsx.bundle.js'))return r.fulfill({contentType:'application/javascript',body:lib});return r.abort();});
   const page=await ctx.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(String(e)));
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:90000});
   await page.waitForFunction(()=>window.MoitSmartExcelPriceEngine&&document.querySelectorAll('.price-input').length===89&&window.XLSX);
   // Existing startup read_data timers are scheduled at 1200/1800 ms. Drain them before
   // authenticating the fixture so their requests cannot overlap an Excel transaction.
   await page.waitForTimeout(2400);
   assert.deepEqual(posts,[],'startup without a session must not contact GAS');
   const seed=async dir=>page.evaluate(dir=>{
     const d=document.getElementById('directorateSelect');d.value=dir;document.getElementById('visitDateInput').value='2026-12-04';
     if(d.value!==dir)throw Error('FIXTURE_SCOPE');
     moitRememberDirSession(dir,{status:'success',valid:true,sessionToken:'synthetic-'+dir,directorate:dir,expiresAt:Date.now()+600000});
     for(const p of document.querySelectorAll('.price-input'))p.value='';
     document.getElementById('notesTextarea').value='حقل غير سعري ثابت';
     return {items:getAllCommoditiesCatalog().map(x=>({id:x.id,name:x.name,unit:x.unit})),report:collectFullFormState()};
   },dir);
   const download=async()=>{const [d]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('#v552PriceTemplateBtn').click()]);assert.equal(await d.failure(),null);const b=fs.readFileSync(await d.path());await page.waitForFunction(()=>!MoitVisual551.busy());return b;};
   const choose=async b=>{await page.evaluate(()=>{document.getElementById('v552PriceStatus').textContent='';});const [f]=await Promise.all([page.waitForEvent('filechooser',{timeout:30000}),page.locator('#v552PriceImportBtn').click()]);await f.setFiles({name:'fixture.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:b});await page.waitForFunction(()=>!MoitVisual551.busy()&&document.getElementById('v552PriceStatus').textContent.length>0);};
   const get=()=>page.evaluate(()=>({state:collectFullFormState(),count:document.getElementById('kpiPricedCount').textContent,draft:JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')||'null'),text:document.getElementById('v552PriceStatus').textContent}));
   for(const [j,dir] of dirs.entries()){
     const fixture=await seed(dir);
     // Session-ready schedules the existing outbox check; the test has no pending reports.
     await page.waitForTimeout(900);
     const preExcelPosts=posts.length,b=await download(),w=XLSX.read(b,{type:'buffer'}),ws=w.Sheets['أسعار السلع'];
     assert.equal(w.SheetNames.length,2);assert.equal(XLSX.utils.decode_range(ws['!ref']).e.r,91);
     for(const [i,p] of fixture.items.entries()){const row=i+4;assert.equal(ws['E'+row].v,p.id);assert.equal(ws['B'+row].v,p.name);assert.equal(ws['C'+row].v,p.unit);assert.ok(ws['D'+row]?.v==null||ws['D'+row].v==='');ws['D'+row]={t:'n',v:20000+j*10000+i*7+0.25};}
     const filled=makeBytes(w);if(j===0){fs.writeFileSync(path.join(out,name+'-ui-empty.xlsx'),b);fs.writeFileSync(path.join(out,name+'-ui-filled.xlsx'),filled);}
     if(j===dirs.length-1)await ctx.setOffline(true);
     await choose(filled);const actual=await get();
     assert.match(actual.text,/تم استيراد أسعار 89 صنفًا/);
     assert.equal(actual.count,'89');assert.equal(actual.state.directorate,dir);assert.equal(actual.state.visitDate,'2026-12-04');
     for(const [i,p] of fixture.items.entries()){const v=20000+j*10000+i*7+0.25;assert.equal(Number(actual.state.prices[p.id]),v,p.id);assert.equal(Number(actual.draft.prices[p.id]),v,p.id+' draft');}
     for(const k of ['gasRows','violations','actions','logRows','seizRows','poultryWeights','poultryStatus','notes','usdSell','usdBuy','sarSell','sarBuy'])assert.deepEqual(actual.state[k],fixture.report[k],k+' unchanged');
     assert.deepEqual(posts.slice(preExcelPosts),[],'no server POST during template or import ('+name+' / '+dir+')');
     await choose(filled);assert.match((await get()).text,/تم استيراد أسعار 0 صنفًا/);
     if(j===dirs.length-1){
       const wrong=XLSX.read(filled,{type:'buffer'});wrong.Sheets['_MOIT_META'].B2={t:'s',v:dirs[0]};await choose(makeBytes(wrong));const rejected=await get();assert.match(rejected.text,/مديرية أخرى/);assert.deepEqual(rejected.state.prices,actual.state.prices);await ctx.setOffline(false);
     }
     results.push({browser:name,directorate:dir,prices:89,status:'PASS',offline:j===dirs.length-1});
   }
   for(const [w,h] of [[360,640],[390,844],[768,1024],[1440,900]]){await page.setViewportSize({width:w,height:h});const g=await page.evaluate(()=>{const x=document.getElementById('v552PriceTemplateBtn').getBoundingClientRect(),y=document.getElementById('v552PriceImportBtn').getBoundingClientRect();return {x:x.left,y:y.left,right:Math.max(x.right,y.right),width:document.documentElement.clientWidth};});assert.ok(g.x>=0&&g.y>=0&&g.right<=g.width+2,JSON.stringify(g));}
   await page.setViewportSize({width:390,height:844});await page.locator('#v552PriceTemplateBtn').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,name+'-editor.png')});
   assert.deepEqual(pageErrors,[]);console.log('PASS '+name+' actual district UI 8 scopes, 712 unique-price checks, repeat import and warm offline import');
   await ctx.close();
  }finally{await browser.close();}
 }}finally{await new Promise(r=>server.close(r));}
 fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify({status:'PASS',results,scope:'Synthetic authenticated sessions; real UI and file downloads, warm offline only; no actual GAS or Gemini'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
