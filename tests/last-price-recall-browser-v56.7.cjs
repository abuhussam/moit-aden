'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const dist=path.resolve('hosting-dist'),allowed=new Set(fs.readdirSync(dist)),output='smart-entry-acceptance';
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!allowed.has(p)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript':p.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,p)));});

// Read authoritative records directly from IndexedDB, not an app status flag or mirror.
async function primaryRecords(page){
 return page.evaluate(async()=>{const db=await new Promise((ok,no)=>{const q=indexedDB.open('MOIT_P1_PRIMARY_DRAFT_V1',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});try{return await new Promise((ok,no)=>{const tx=db.transaction(['drafts','conflicts'],'readonly'),a=tx.objectStore('drafts').getAll(),b=tx.objectStore('conflicts').getAll();tx.oncomplete=()=>ok({drafts:a.result,conflicts:b.result});tx.onabort=()=>no(tx.error);});}finally{db.close();}});
}
async function waitPrimary(page,fn){let last;for(let i=0;i<100;i++){last=await primaryRecords(page);if(fn(last))return last;await page.waitForTimeout(100);}throw Error('primary persistence assertion: '+JSON.stringify(last?.drafts?.map(x=>({scope:x.scope,revision:x.revision}))));}
const activeState=(r,dir,date)=>{const d=r.drafts.find(x=>x.scope===JSON.stringify([dir,date]));return d?JSON.parse(d.raw):null;};
const rawPrice=(r)=>String(JSON.parse(r.raw).prices.f1||'').replaceAll(',','');
async function archiveHas(page,values){await page.waitForFunction(async values=>{let db;try{db=await new Promise((ok,no)=>{const q=indexedDB.open('MOIT_P1_DRAFT_ARCHIVE_V1',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});const rows=await new Promise((ok,no)=>{const q=db.transaction('copies','readonly').objectStore('copies').getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});return values.every(v=>rows.some(r=>{try{return JSON.parse(r.raw).prices?.f1===v;}catch(_){return false;}}));}catch(_){return false;}finally{db?.close();}},values,{timeout:15000});}
async function settled(page){await page.waitForFunction(()=>!window.__moitP1MutationBusy&&!window.__moitP1ArchiveBusy);}
async function injectPrimaryFailure(page,alsoArchive=false){await page.evaluate(alsoArchive=>{window.__p1FixtureTx=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(...args){if(this.name==='MOIT_P1_PRIMARY_DRAFT_V1'||(alsoArchive&&this.name==='MOIT_P1_DRAFT_ARCHIVE_V1'))throw new DOMException('fixture quota','QuotaExceededError');return window.__p1FixtureTx.apply(this,args);};},alsoArchive);}
async function restorePrimaryFailure(page){await page.evaluate(()=>{if(window.__p1FixtureTx){IDBDatabase.prototype.transaction=window.__p1FixtureTx;delete window.__p1FixtureTx;}});}

(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;fs.mkdirSync(output,{recursive:true});
 const results=[],failures=[];
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();
 try{for(const width of [360,390,1366]){
 const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:width===1366?'reduce':'no-preference'});
 const posts=[],errors=[],dialogs=[];let records=[],responseMode='full',delay=0,allowConfirm=true,revision='',stage='startup';
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(req.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();
  if(req.method()==='POST'&&u.hostname==='script.google.com'){
   let body;try{body=JSON.parse(req.postData()||'{}');}catch(_){return route.abort();}
   posts.push({action:body.action,dir:body.directorate||null,days:body.days,authenticated:body.sessionToken==='fixture-recall',stage});
   if(body.action==='verify_dir_pin'&&body.directorate==='المعلا'&&body.pin==='2468')return route.fulfill({json:{status:'success',valid:true,directorate:'المعلا',sessionToken:'fixture-recall',expiresAt:Date.now()+3600000}});
   if(body.action!=='read_data'||body.directorate!=='المعلا'||body.sessionToken!=='fixture-recall')return route.fulfill({json:{status:'error',code:'AUTH_REQUIRED'}});
   // Explicit independent GET-to-POST read used for the concurrency test.
   // Legitimate background reads are valid reads, not authentication errors.
   if(String(body.days)==='30')return route.fulfill({json:{status:'success',reports:[],evidenceRows:[]}});
   if(delay)await new Promise(r=>setTimeout(r,delay));
   const rows=responseMode==='truncated'&&String(body.days)==='60'?records.slice(0,1):records;
   return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(body.days),truncated:responseMode==='truncated'&&String(body.days)==='60'},reports:rows,evidenceRows:[]}}).catch(()=>{});
  }
  return route.abort();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>{dialogs.push(d.type());return allowConfirm&&d.type()==='confirm'?d.accept():d.dismiss();});
 const $=id=>page.locator('#'+id),btn=$('moit567RecallPrices'),status=$('moit567RecallStatus');
 const values=()=>page.locator('.price-input').evaluateAll(a=>Object.fromEntries(a.map(x=>[x.dataset.priceId,parseNumStrict(x.value,{nonNegative:true}).value])));
 const nonPrices=()=>page.evaluate(()=>{const {prices,reportExtra,...rest}=collectFullFormState();return rest;});
 const scope=async(date='2026-12-10')=>page.evaluate(date=>{const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value=date;d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));moitRememberDirSession('المعلا',{status:'success',valid:true,sessionToken:'fixture-recall',directorate:'المعلا',expiresAt:Date.now()+3600000});},date);
 const reset=async date=>{await page.evaluate(date=>{const s=collectFullFormState();s.prices={};s.reportExtra={priceCatalogRevision:MoitAnalytics.PRICE_CATALOG_REVISION};s.visitDate=date;applyFullFormState(s);},date);await scope(date);};
 const waitDone=()=>page.waitForFunction(()=>!document.getElementById('moit567RecallPrices').disabled&&['success','error'].includes(document.getElementById('moit567RecallPrices').dataset.phase),null,{timeout:65000});
 const settleStartup=async()=>{await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);await page.waitForTimeout(2100);};
 try{
 await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});await settleStartup();
 stage='full-recall';await scope();await page.locator('[data-filter="prices"]').click();
 const ids=await page.locator('.price-input').evaluateAll(a=>a.map(x=>x.dataset.priceId));
 revision=await page.evaluate(()=>MoitAnalytics.PRICE_CATALOG_REVISION);
 const expected=Object.fromEntries(ids.map((id,i)=>[id,10000+i*100]));
 const cloud=(date,prices,rev=1)=>({directorate:'المعلا',visitDate:date,reportId:'R-'+date,revision:rev,prices,extraDataJson:JSON.stringify({priceCatalogRevision:revision}),gasRows:[{agent:'never copy',qty:999}],notes:'never copy',usdBuy:999});
 records=[cloud('2026-12-07',expected)];delay=1200;
 const priorState=await nonPrices(),initial=await values();
 await btn.scrollIntoViewIfNeeded();await btn.click();await page.waitForFunction(()=>document.getElementById('moit567RecallPrices').dataset.phase==='loading');
 assert.equal(await btn.isDisabled(),true);assert.equal(await page.evaluate(()=>window.__moitPriceRecallBusy),true);
 const anim=await btn.locator('.moit-recall-icon').evaluate(el=>getComputedStyle(el).animationName);assert.equal(anim,width===1366?'none':'moitRecallSpin','LP20 reduced motion respected');
 await page.screenshot({path:output+'/'+name+'-'+width+'-recall-loading.png'});
 await page.evaluate(()=>document.getElementById('moit567RecallPrices').click());
 // Reproduce the exact failed interaction: another authenticated legacy
 // background read during a pending 60-day price request.
 const bg=await page.evaluate(async()=>{const url=document.querySelector('meta[name=moit-v54-production-endpoint]').content;const r=await fetch(url+'?days=30',{method:'GET'});return (await r.json()).status;});
 assert.equal(bg,'success','parallel legacy read authenticated');
 await waitDone();assert.equal(await page.evaluate(()=>!!moitDirSession('المعلا')),true,'valid session survives parallel reads');
 assert.match(await status.innerText(),/89 صنفًا مرصودًا/);
 assert.deepEqual(await values(),expected,'LP01 LP02 LP04 exact 89 SKUs');assert.deepEqual(await nonPrices(),priorState,'LP13 LP14 LP17 no other field or cloud identity changed');assert.equal(posts.filter(p=>p.action==='read_data'&&String(p.days)==='60').length,1,'LP10 one recall read');assert.equal(posts.filter(p=>p.action==='read_data'&&String(p.days)==='30').length,1,'parallel background read verified');
 const metric=await page.evaluate(()=>window.__moit567RecallMeasurement);assert.equal(metric.count,89);assert.ok(metric.applyMs<1000,'bounded local apply (200ms target measured)');await page.screenshot({path:output+'/'+name+'-'+width+'-recall-loaded.png'});
 const geo=await btn.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left>=0,right:r.right<=innerWidth};});assert.equal(geo.left&&geo.right,true,'LP19 viewport fit');
 assert.equal(await page.locator('.moit567-recall-source').first().innerText(),'آخر رصد 2026-12-07');
 stage='undo';await $('moit567Undo').click();assert.deepEqual(await values(),initial,'LP15 undo');
 delay=0;await btn.click();await waitDone();assert.deepEqual(await values(),expected);
 const first=page.locator('.price-input').first(),second=page.locator('.price-input').nth(1);
 await first.fill('30001');await second.fill('30002');
 // Use the real mandatory-update gate and per-tab handoff, not just an
 // ordinary reload. The full worker lifecycle is separately exercised.
 await page.waitForFunction(()=>window.moitPrepareMandatoryUpdate?.()===true,null,{timeout:30000});
 const handoff=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('MOIT_MANDATORY_DISTRICT_DRAFT_V1')));
 assert.equal(handoff.state.reportExtra.priceRecallV1.sources[ids[0]].date,'2026-12-07','LP16 provenance in update handoff');
 stage='handoff';await page.reload({waitUntil:'load'});await settleStartup();
 assert.equal((await values())[ids[0]],30001,'LP07 manual edit durable');assert.equal((await values())[ids[1]],30002);assert.equal((await values())[ids[2]],expected[ids[2]]);
 assert.match(await page.locator('.moit567-recall-source').first().innerText(),/2026-12-07.*تم تعديل السعر/,'LP16 provenance restored after handoff');
 await scope();await page.locator('[data-filter="prices"]').click();
 stage='date-carry';const oldPrices=await values();await $('visitDateInput').focus();await $('visitDateInput').fill('2026-12-11');await $('visitDateInput').press('Tab');await settled(page);await waitPrimary(page,r=>!!activeState(r,'المعلا','2026-12-11'));
 assert.deepEqual(await values(),oldPrices,'LP06 price-only date carry');assert.equal(await $('visitDateInput').inputValue(),'2026-12-11');
 assert.equal(activeState(await primaryRecords(page),'المعلا','2026-12-11').visitDate,'2026-12-11');
 assert.equal(await page.evaluate(()=>window.__loadedCloudReportId||''),'');
 const dialogStart=dialogs.length;await btn.click();await waitDone();assert.deepEqual(await values(),expected,'LPF17/37 one-click replacement');assert.equal(dialogs.length,dialogStart,'no confirm');assert.equal(await $('moit567RecallReplace').count(),0);
 await $('moit567Undo').click();assert.deepEqual(await values(),oldPrices);
 await context.setOffline(true);await btn.click();assert.match(await status.innerText(),/لا يوجد اتصال/);assert.deepEqual(await values(),oldPrices);await context.setOffline(false);
 stage='partial';await reset('2026-12-12');responseMode='full';records=[cloud('2026-12-09',{[ids[0]]:1234,[ids[1]]:0}),cloud('2026-10-01',{[ids[1]]:2345})];const readBefore=posts.length;
 await btn.click();await waitDone();const p=await values();assert.equal(p[ids[0]],1234);assert.equal(p[ids[1]],null,'LPF11 no older fallback');assert.equal(p[ids[2]],null);assert.deepEqual(posts.slice(readBefore).map(x=>String(x.days)),['60'],'LPF32 partial day no expansion');
 stage='truncated';responseMode='truncated';records=[cloud('2026-12-03',expected),cloud('2026-12-10',{[ids[0]]:4321})];const truncStart=posts.length;await btn.click();await waitDone();assert.equal((await values())[ids[0]],4321);assert.equal((await values())[ids[1]],null);assert.deepEqual(posts.slice(truncStart).map(x=>String(x.days)),['60','all'],'LPF13 expand incomplete coverage');
 stage='quota';await reset('2026-12-13');await page.evaluate(()=>{window.__recallSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('moit_v567_scoped_draft_v1_'))throw new DOMException('fixture quota','QuotaExceededError');return window.__recallSet.call(this,k,v);};});
 responseMode='full';records=[cloud('2026-12-09',expected)];const beforeQuota=await values();
 await injectPrimaryFailure(page);try{await btn.click();await waitDone();assert.match(await status.innerText(),/تعذر حفظ/);assert.deepEqual(await values(),beforeQuota,'LP12 rollback');}
 finally{await restorePrimaryFailure(page);await page.evaluate(()=>{Storage.prototype.setItem=window.__recallSet;delete window.__recallSet;});}
 // Missing session must use the existing PIN dialog; do not make a
 // history request until authentication succeeds.
 stage='auth';await reset('2026-12-14');delay=0;await page.evaluate(()=>moitClearDirSession('المعلا',moitDirSession('المعلا')));
 const authStart=posts.length;await btn.click();await $('dirCloudPinGateModal').waitFor({state:'visible'});assert.equal(posts.length,authStart);
 await $('dirPinGateCancelBtn').click();await waitDone();assert.match(await status.innerText(),/توثيق جلسة/);assert.equal(posts.length,authStart);
 await btn.click();await $('dirCloudPinGateModal').waitFor({state:'visible'});await $('dirPinGateInput').fill('2468');await $('dirPinGateConfirmBtn').click();await waitDone();
 assert.deepEqual(await values(),expected,'LP11 real PIN gate restores authorized read');
 assert.deepEqual(posts.slice(authStart).map(x=>x.action),['verify_dir_pin','read_data'],'PIN verification only, no other section request');
 // Empty history must not clear valid current prices.
 stage='empty';await reset('2026-12-15');records=[];const emptyBefore=await values();await btn.click();await waitDone();assert.match(await status.innerText(),/لا توجد أسعار/);assert.deepEqual(await values(),emptyBefore,'empty history safe');
 stage='stale-scope';await reset('2026-12-16');records=[cloud('2026-12-09',expected)];delay=1200;await btn.click();await page.waitForFunction(()=>window.__moitPriceRecallBusy);
 await page.evaluate(()=>{const d=document.getElementById('directorateSelect');d.value='صيرة (كريتر)';d.dispatchEvent(new Event('change',{bubbles:true}));});
 const changed=await values();await page.waitForTimeout(1400);assert.deepEqual(await values(),changed,'LP05 late response rejected');assert.equal(await page.evaluate(()=>!!window.__moitPriceRecallBusy),false);
 assert.equal(posts.filter(p=>!['read_data','verify_dir_pin'].includes(p.action)).length,0,'LP22 no send/AI');assert.equal(errors.length,0,JSON.stringify(errors));
 results.push({browser:name,width,...metric,requests:posts.length});console.log('PASS last-price recall '+name+' '+width+' '+JSON.stringify(metric));
 }catch(e){
  const state=await page.evaluate(()=>({directorate:document.getElementById('directorateSelect')?.value,date:document.getElementById('visitDateInput')?.value,phase:document.getElementById('moit567RecallPrices')?.dataset.phase,status:document.getElementById('moit567RecallStatus')?.textContent,busy:!!window.__moitPriceRecallBusy,session:typeof moitDirSession==='function'&&!!moitDirSession(document.getElementById('directorateSelect')?.value),fields:document.querySelectorAll('.price-input').length})).catch(()=>null);
  const diagnostic={browser:name,width,stage,error:String(e),stack:String(e.stack||''),state,posts,errors};
  failures.push(diagnostic);console.error('RECALL_ACCEPTANCE_FAILURE '+JSON.stringify(diagnostic));
  await page.screenshot({path:output+'/'+name+'-'+width+'-recall-failure.png',timeout:5000}).catch(()=>{});
 }finally{await context.close();}
 }}finally{await browser.close();}
 }}finally{await new Promise(r=>server.close(r));}
 fs.writeFileSync(path.join(output,'last-price-recall-results.json'),JSON.stringify({results,failures,scope:'synthetic authenticated read; not live Apps Script',realGeminiCalls:0,productionWrites:0},null,2));
 console.log(JSON.stringify({passedConfigurations:results.length,failedConfigurations:failures.length},null,2));if(failures.length||results.length!==6)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
