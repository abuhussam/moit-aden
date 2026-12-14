'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const dist=path.resolve('hosting-dist'),allowed=new Set(fs.readdirSync(dist));
const legacyDist=process.env.MOIT_V566_DIST?path.resolve(process.env.MOIT_V566_DIST):null;
const legacyAllowed=legacyDist?new Set(fs.readdirSync(legacyDist)):new Set();
const server=http.createServer((req,res)=>{let n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';const old=n.startsWith('legacy/');if(old)n=n.slice(7);const d=old?legacyDist:dist,a=old?legacyAllowed:allowed;if(req.method!=='GET'||!d||!a.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(d,n)));});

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

async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 fs.mkdirSync('smart-entry-acceptance',{recursive:true});
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();
  try{for(const width of [360,1366]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   const errors=[],posts=[];
   await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET')posts.push(r.method()+' '+u.origin);if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();return route.abort();});
   const page=await context.newPage();let acceptConfirm=false;page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>acceptConfirm&&d.type()==='confirm'?d.accept():d.dismiss());
   try{
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&document.querySelector('#moit567PriceCount')?.textContent?.includes('89 غير مرصودة'));
   const fields=page.locator('.price-input');
   assert.equal(await fields.count(),89);
   const first=fields.nth(0),second=fields.nth(1);
   await first.fill('١٬٠٠٠');await first.press('Enter');
   assert.equal(await second.evaluate(e=>document.activeElement===e),true,'Enter goes to next price');
   await second.press('Shift+Enter');assert.equal(await first.evaluate(e=>document.activeElement===e),true);
   await first.locator('..').locator('.price-step-btn').last().click();
   await page.waitForFunction(()=>document.querySelector('.price-input').value==='1,100');
   assert.equal(await first.inputValue(),'1,100');
   await page.locator('#loadYesterdayPricesBtn').click();
   assert.equal(await first.inputValue(),'1,100','historical reference cannot overwrite today');
   await page.locator('#moit567PriceFilter').selectOption('observed');
   await page.waitForFunction(()=>document.querySelector('#moit567PriceCount').textContent.includes('1 مرصودة'));
   assert.equal(await second.isVisible(),false,'missing prices filtered');
   await page.locator('#moit567PriceFilter').selectOption('all');
   assert.equal(await second.isVisible(),true,'no deletion by filter');
   await second.fill('1,2');await page.locator('#moit567PriceFilter').selectOption('invalid');assert.equal(await second.isVisible(),true);
   await page.locator('#moit567PriceFilter').selectOption('all');await second.fill('');
   await page.locator('[data-filter="prices"]').click();
   await page.evaluate(()=>{
     const dir=document.getElementById('directorateSelect');dir.value='المعلا';
     document.getElementById('visitDateInput').value='2026-12-10';
     const event=new Event('change',{bubbles:true});dir.dispatchEvent(event);
   });
   const doPaste=async text=>{
     // Exercise the app's actual paste event handler with an explicit browser
     // clipboard payload; untrusted ClipboardEvent constructors can omit data.
     const result=await first.evaluate((el,text)=>{
       const dt=new DataTransfer();dt.setData('text/plain',text);
       const ev=new Event('paste',{bubbles:true,cancelable:true});
       Object.defineProperty(ev,'clipboardData',{value:dt});
       const readback=ev.clipboardData.getData('text/plain');
       el.dispatchEvent(ev);
       return {readback,cancelled:ev.defaultPrevented};
     },text);
     assert.equal(result.readback,text,'browser test clipboard fixture carries the full pasted content');
     assert.equal(result.cancelled,true,'multiline paste consumed by application handler');
   };
   const before=await first.inputValue();
   await first.focus();
   await page.locator('#moit567OpenPaste').click();
   await page.locator('#moit567PasteInput').fill('2000\n3000');
   await page.locator('#moit567PastePrepare').click();
   const debug=await page.evaluate(()=>({dir:document.getElementById('directorateSelect').value,date:document.getElementById('visitDateInput').value,hidden:document.getElementById('moit567PasteReview').hidden,preview:document.getElementById('moit567PasteText').textContent,toast:document.getElementById('toastText').textContent,visible:[...document.querySelectorAll('.price-input')].filter(x=>x.getClientRects().length).length,first:document.querySelector('.price-input').dataset.priceId}));
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),true,JSON.stringify({debug,errors}));
   assert.equal(await first.inputValue(),before,'preview does not modify');
   await page.locator('#moit567PasteApply').click();
   assert.equal(await first.inputValue(),'2000');assert.equal(await second.inputValue(),'3000');
   await page.locator('#moit567Undo').click();
   assert.equal(await first.inputValue(),before);assert.equal(await second.inputValue(),'');
   await page.locator('#moit567OpenPaste').click();
   await page.locator('#moit567PasteInput').fill('4000\n=1+1');
   await page.locator('#moit567PastePrepare').click();
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),false);
   assert.equal(await first.inputValue(),before);
   await page.locator('#moit567PasteClose').click();
   // Direct multiline paste must also be handled, independently of the explicit panel.
   await first.focus();await doPaste('2100\n3100');
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),true,'direct paste preview');
   const geometry=await page.evaluate(()=>{
     const panel=document.getElementById('moit567PasteReview'),btn=document.getElementById('moit567PasteApply'),r=btn.getBoundingClientRect();
     const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
     return {portal:panel.parentElement===document.body,fixed:getComputedStyle(panel).position==='fixed',visible:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,hit:btn===hit||btn.contains(hit),focus:document.activeElement===btn};
   });
   assert.deepEqual(geometry,{portal:true,fixed:true,visible:true,hit:true,focus:true},'paste confirmation remains actionable in viewport');
   await page.screenshot({path:'smart-entry-acceptance/'+name+'-'+width+'-paste-preview.png'});
   await page.keyboard.press('Escape');
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),false,'Escape cancels preview');
   assert.equal(await first.evaluate(e=>document.activeElement===e),true,'cancel restores source focus');
   assert.equal(await first.inputValue(),before);
   await doPaste('2100\n3100');
   await page.locator('#moit567PasteCancel').click();
   assert.equal(await first.inputValue(),before);
   await first.focus();await doPaste('2100\n3100');
   await page.locator('#moit567PriceFilter').selectOption('observed');
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),false,'filter change cancels stale preview');
   await page.locator('#moit567PriceFilter').selectOption('all');
   // A06: two historical dates, only an explicitly checked and observed item
   // is accepted; a different district and today's historical values are excluded.
   const secondId=await second.getAttribute('data-price-id'),thirdId=await fields.nth(2).getAttribute('data-price-id');
   await page.evaluate(({secondId,thirdId})=>{
     const row=(directorate,visitDate,prices)=>({state:{directorate,visitDate,prices,reportExtra:{priceCatalogRevision:MoitAnalytics.PRICE_CATALOG_REVISION}}});
     localStorage.setItem('moit_aden_saved_history_v1',JSON.stringify([row('المعلا','2026-12-09',{[secondId]:2400}),row('المعلا','2026-12-08',{[thirdId]:3500}),row('صيرة (كريتر)','2026-12-09',{[thirdId]:9999}),row('المعلا','2026-12-10',{[thirdId]:8888})]));
   },{secondId,thirdId});
   await page.locator('#loadYesterdayPricesBtn').click();
   const secondPrior=second.locator('xpath=ancestor::td').locator('.moit567-prior'),thirdPrior=fields.nth(2).locator('xpath=ancestor::td').locator('.moit567-prior');
   assert.match(await secondPrior.innerText(),/2026-12-09.*2,400/);assert.match(await thirdPrior.innerText(),/2026-12-08.*3,500/);
   assert.equal(await second.inputValue(),'');assert.equal(await fields.nth(2).inputValue(),'');
   await second.locator('xpath=ancestor::td').locator('.moit567-prior-check').check();
   acceptConfirm=true;await page.locator('#moit567ConfirmPrior').click();acceptConfirm=false;
   assert.equal(await second.inputValue(),'2400');assert.equal(await fields.nth(2).inputValue(),'');
   assert.equal(await first.inputValue(),before);
   // A16: failed durable batch must not silently replace accepted prices.
   await first.focus();await page.locator('#moit567OpenPaste').click();await page.locator('#moit567PasteInput').fill('4000\n5000');
   await page.locator('#moit567PastePrepare').click();await page.locator('#moit567PasteReview').waitFor({state:'visible'});
   await page.evaluate(()=>{window.__fixtureStorageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('moit_v567_scoped_draft_v1_'))throw new DOMException('fixture quota','QuotaExceededError');return window.__fixtureStorageSet.call(this,k,v);};});
   await injectPrimaryFailure(page);try{await page.locator('#moit567PasteApply').click();await settled(page);assert.equal(await first.inputValue(),before);assert.equal(await second.inputValue(),'2400');assert.match(await page.locator('#moit567SaveStatus').innerText(),/فشل حفظ التعديل|لم يؤكد الحفظ/);
     await restorePrimaryFailure(page);
     const durable=activeState(await primaryRecords(page),'المعلا','2026-12-10');
     assert(durable,'primary record retained');assert.equal(Number(String(durable.prices.f1).replaceAll(',','')),Number(before.replaceAll(',','')));assert.equal(Number(String(durable.prices[secondId]).replaceAll(',','')),2400);}
   finally{await restorePrimaryFailure(page);await page.evaluate(()=>{Storage.prototype.setItem=window.__fixtureStorageSet;delete window.__fixtureStorageSet;});}
   if(await page.locator('#moit567PasteBox').isVisible())await page.locator('#moit567PasteClose').click();
   await page.screenshot({path:'smart-entry-acceptance/'+name+'-'+width+'-prices.png'});
   await page.locator('[data-filter="gas"]').click();
   const row=page.locator('#gasTbody tr').first(),qty=row.locator('.gas-qty');
   await row.locator('[data-moit567-qty="100"]').click();assert.equal(await qty.inputValue(),'100');
   await row.locator('[data-moit567-qty="150"]').click();assert.equal(await qty.inputValue(),'150','preset replaces instead of accumulating');
   await qty.press('Enter');assert.equal(await page.locator('#gasTbody .gas-qty').nth(1).evaluate(e=>document.activeElement===e),true);
   await page.evaluate(()=>{
      getGasAgentsForDirectorate=()=>[{name:'وكيل تجريبي واحد',addr:'عنوان تجريبي',phone:'770000001',source:'central',agentId:'TEST1'},{name:'وكيل تجريبي اثنان',addr:'عنوان ثان',phone:'770000002',source:'local'}];
      const st=document.getElementById('gasStationSelect');st.value=[...st.options].find(o=>o.value).value;
      const station=st.value;
      window.moit567ReadCloudHistory=dir=>[{directorate:dir,visitDate:'2026-12-08',reportId:'TEST-PREV',revision:1,gasStation:station,gasRows:[{agent:'وكيل تجريبي واحد',phone:'770000001',qty:999,status:'موقف'},{agent:'وكيل تجريبي اثنان',phone:'770000099',qty:888},{agent:'مجهول',qty:100}]}];
   });
   await page.locator('#moit567OpenAgents').click();
   const options=page.locator('#moit567AgentOptions input');assert.equal(await options.count(),2);
   await page.locator('#moit567PreviousAgents').click();
   assert.equal(await options.nth(0).isChecked(),true,'matched previous identity');
   assert.equal(await options.nth(1).isChecked(),false,'phone conflict is not guessed');
   assert.match(await page.locator('#moit567AgentStatus').innerText(),/2 يحتاج مطابقة/);
   await options.nth(1).check();
   await page.locator('#moit567AddAgents').click();
   const appended=page.locator('#gasTbody tr').last();assert.equal(await appended.locator('.gas-agent').inputValue(),'وكيل تجريبي اثنان');
   assert.equal(await appended.locator('.gas-phone').inputValue(),'770000002');assert.equal(await appended.locator('.gas-qty').inputValue(),'');
   const priorAgent=page.locator('#gasTbody tr').nth((await page.locator('#gasTbody tr').count())-2);
   assert.equal(await priorAgent.locator('.gas-qty').inputValue(),'');assert.equal(await priorAgent.locator('.gas-status').inputValue(),'صرف طبيعي','old stopped status not copied');
   await page.locator('#moit567OpenAgents').click();assert.equal(await page.locator('#moit567AgentOptions input:disabled').count(),2);await page.locator('#moit567CancelAgents').click();
   await page.screenshot({path:'smart-entry-acceptance/'+name+'-'+width+'-gas.png'});
   await page.locator('[data-filter="violations"]').click();
   await page.locator('#moit567QuickViolationType').selectOption('v2');
   await page.locator('#moit567QuickViolation').click();
   assert.equal(await page.locator('[data-viol-id="v2"]').inputValue(),'1');
   assert.equal(await page.evaluate(()=>document.activeElement.matches('.log-firm')),true,'opens existing violation detail');
   await page.keyboard.type('Fixture firm');
   await page.locator('#moit567ReviewJump').click();
   assert.equal(await page.locator('#moit567Review').isVisible(),true);
   assert.equal(await page.locator('#moit567ReviewRows button').count(),6);
   await page.locator('#moit567Tools summary').click();
   assert.equal(await page.locator('#exportExcelBtn').isVisible(),true);
   await page.locator('#moit567Tools summary').click();
   // Two pages in one browser context save divergent drafts. Reload must
   // recover the writer-specific snapshot rather than the last global pointer.
   await page.locator('[data-filter="prices"]').click();await first.fill('12345');await waitPrimary(page,r=>activeState(r,'المعلا','2026-12-10')?.prices.f1==='12345');
   const other=await context.newPage();other.on('pageerror',e=>errors.push(String(e)));
   await other.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await other.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
   await other.waitForFunction(()=>document.querySelector('#directorateSelect').value==='المعلا'&&document.querySelector('#visitDateInput').value==='2026-12-10');
   await other.locator('.price-input').first().fill('54321');
   const both=await waitPrimary(page,r=>activeState(r,'المعلا','2026-12-10')?.prices.f1==='12345'&&r.conflicts.some(x=>x.scope===JSON.stringify(['المعلا','2026-12-10'])&&!x.resolvedAt&&rawPrice(x)==='54321'));
   assert(both.drafts.length&&both.conflicts.length,'both writers durable in primary and conflict stores');
   await page.waitForFunction(()=>document.getElementById('moit567SaveStatus').textContent.includes('تبويب آخر'));
   assert.equal(await page.evaluate(()=>window.moit567CheckDraftConflict()),false,'concurrent conflict requires explicit review');
   assert.equal(await page.locator('#moit567DraftPanel').isVisible(),true);
   await page.locator('#moit567DraftClose').click();
   // Do not simulate an unsafe forced close: wait for confirmed active snapshot and drained writes.
   await page.waitForFunction(()=>{const s=window.moitP1RecoveryStatus?.();return s&&s.confirmed&&!s.dirty&&!s.primaryPending&&!s.legacyPending&&!s.archivePending&&!s.mutationBusy&&!s.archiveBusy;},null,{timeout:30000});
   console.log('PASS both writers durable; active writer ready for safe reload');
   await page.reload({waitUntil:'domcontentloaded',timeout:60000});
   await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
   await page.waitForFunction(()=>Number(document.querySelector('.price-input').value.replaceAll(',',''))===12345);assert.equal(Number((await page.locator('.price-input').first().inputValue()).replaceAll(',','')),12345,'tab-specific reload');
   await other.close();
   // Model a still-open pre-v56.7 tab that writes only the legacy key.
   // Do not use a v56.7 save helper to produce this fixture.
   const legacyTab=await context.newPage();
   // Same-origin legacy-only writer, with no current-app storage listeners.
   await legacyTab.route(origin+'/legacy-fixture',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Legacy pointer fixture</title>'}));
   await legacyTab.goto(origin+'/legacy-fixture',{waitUntil:'load',timeout:60000});
   await legacyTab.evaluate(()=>{
     const raw=JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2'));
     raw.prices.f1='65432';raw._savedAtIso=new Date().toISOString();
     localStorage.setItem('moit_aden_last_saved_report_v2',JSON.stringify(raw));
   });
   await page.waitForFunction(()=>document.getElementById('moit567SaveStatus').textContent.includes('تبويب آخر'));
   assert.equal(await page.evaluate(()=>window.moit567CheckDraftConflict()),false,'legacy pointer conflict blocks sending');
   await archiveHas(page,['65432']);
   await page.locator('#moit567DraftClose').click();
   await page.locator('.price-input').first().fill('12346');
   await archiveHas(page,['65432']);
   // An unresolved quota error must veto actual mandatory-update handoff.
   // Keep two distinct old writes and recover both after quota is restored.
   await page.evaluate(()=>{window.__fixtureStorageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('moit_v567_scoped_draft_v1_'))throw new DOMException('fixture quota','QuotaExceededError');return window.__fixtureStorageSet.call(this,k,v);};});
   await injectPrimaryFailure(page,true);try{
     for(const value of ['65433','65434']){
       await legacyTab.evaluate(value=>{const raw=JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2'));raw.prices.f1=value;raw._savedAtIso=new Date().toISOString();localStorage.setItem('moit_aden_last_saved_report_v2',JSON.stringify(raw));},value);
       await page.waitForFunction(()=>document.getElementById('moit567SaveStatus').textContent.includes('تعذر حفظ نسخة التعارض'));
     }
     assert.equal(await page.evaluate(()=>window.moitPrepareMandatoryUpdate()),false,'automatic navigation cannot discard pending legacy conflict');
   }finally{await restorePrimaryFailure(page);await page.evaluate(()=>{Storage.prototype.setItem=window.__fixtureStorageSet;delete window.__fixtureStorageSet;});}
   await page.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease);
   // Explicitly resolve the previous live conflict before allowing a confirmed primary handoff.
   await page.evaluate(()=>window.moitPrepareMandatoryUpdate());await archiveHas(page,['65433','65434']);
   await page.locator('#moit567DraftOpen').click();acceptConfirm=true;await page.locator('#moit567DraftKeep').click();await settled(page);acceptConfirm=false;
   await page.waitForFunction(()=>window.moitPrepareMandatoryUpdate()===true,null,{timeout:30000});
   await page.evaluate(()=>sessionStorage.removeItem('MOIT_MANDATORY_DISTRICT_DRAFT_V1')); // test invoked gate without navigation
   await legacyTab.close();
   // A03: actual browser keyboard traversal across the complete catalog.
   if(width===1366){
     await page.locator('[data-filter="prices"]').click();
     const all=page.locator('.price-input');await all.first().focus();
     for(let i=0;i<89;i++){
       const field=all.nth(i);
       assert.equal(await field.evaluate(e=>document.activeElement===e),true,'keyboard focus '+i);
       await field.fill(String(16000+i));
       if(i<88)await field.press('Enter');
     }
     const persisted=activeState(await waitPrimary(page,r=>{const s=activeState(r,'المعلا','2026-12-10');return s&&Object.values(s.prices).some(v=>Number(String(v).replaceAll(',',''))===16088);}), 'المعلا','2026-12-10');
     for(const [i,id] of (await all.evaluateAll(els=>els.map(e=>e.dataset.priceId))).entries())assert.equal(Number(String(persisted.prices[id]).replaceAll(',','')),16000+i);
   }
   if(width===1366&&legacyDist){
     // Exact v56.6 staged UI and assets, same origin, real save handlers.
     // Service workers are blocked for this coexistence test so each page
     // remains on its own version; lifecycle is tested separately.
     const old=await context.newPage();old.on('pageerror',e=>errors.push(String(e)));
     try{
       await old.goto(origin+'/legacy/index.html',{waitUntil:'load',timeout:60000});
       await old.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof collectFullFormState==='function'&&moitQueueLoaded);
       assert.equal(await old.locator('#moit567PriceFilter').count(),0,'actual baseline UI, not a simulated old writer');
       assert.notEqual(await old.locator('meta[name="moit-build-id"]').getAttribute('content'),await page.locator('meta[name="moit-build-id"]').getAttribute('content'));
       await old.evaluate(()=>{const d=document.getElementById('directorateSelect');d.value='المعلا';document.getElementById('visitDateInput').value='2026-12-10';d.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.tab-btn[data-filter="prices"]').click();});
       await old.locator('.price-input').first().fill('67891');
       await archiveHas(page,['67891']);
       await page.locator('.price-input').first().fill('67892');
       await archiveHas(page,['67891']);
       assert.equal(await old.locator('.price-input').first().inputValue(),'67891','old page is not overwritten');
       console.log('PASS '+name+' exact v56.6/v56.7 coexistence with actual UI saves');
     }finally{await old.close();}
     // Retention stress: 90 synthetic date scopes with immutable independent
     // copies, actual UI write/reload, no deletion of earlier snapshots.
     const retention=await page.evaluate(()=>{
       const prefix='moit_v567_scoped_draft_v1_',base=JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')),records=[];
       for(let i=0;i<90;i++){
         const day=new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),key=prefix+encodeURIComponent(base.directorate)+'|'+day+'|retention-fixture';
         const raw=JSON.stringify({...base,visitDate:day,_savedAtIso:day+'T00:00:00Z'});
         localStorage.setItem(key,raw);records.push([key,raw]);
       }
       return {records,bytes:records.reduce((n,[k,v])=>n+2*(k.length+v.length),0)};
     });
     try{
       await page.locator('.price-input').first().fill('67893');
       await waitPrimary(page,r=>[...r.drafts,...r.conflicts].some(x=>rawPrice(x)==='67893'));await page.reload({waitUntil:'load',timeout:60000});
       await page.waitForFunction(()=>Number((document.querySelector('.price-input')?.value||'').replaceAll(',',''))===67893);
       assert.equal(Number((await page.locator('.price-input').first().inputValue()).replaceAll(',','')),67893,'retention workload restores new edit');
       assert.equal(await page.evaluate(records=>records.every(([k,v])=>localStorage.getItem(k)===v),retention.records),true,'90 independent historical snapshots unchanged');
       console.log('PASS '+name+' retention 90 scopes '+retention.bytes+' estimated UTF-16 bytes');
     }finally{await page.evaluate(records=>records.forEach(([k])=>localStorage.removeItem(k)),retention.records);}
     const isolated=await browser.newContext({serviceWorkers:'block'});
     try{
       await isolated.route('**/*',route=>{const r=route.request(),u=new URL(r.url());return r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))?route.continue():route.abort();});
       const fresh=await isolated.newPage();await fresh.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
       await fresh.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
       assert.equal((await primaryRecords(fresh)).drafts.some(x=>rawPrice(x)==='67893'),false,'separate browser profile cannot read another profile recovery data');
       console.log('PASS '+name+' separate browser profile isolation (not shared profile user authentication)');
     }finally{await isolated.close();}
   }
   assert.deepEqual(posts,[],'manual entry must not make network POSTs');
   assert.deepEqual(errors,[],'no browser exceptions');
   console.log('PASS '+name+' '+width+' keyboard, filter, reference, gas and network isolation');
   }finally{await context.close();}
  }}finally{await browser.close();}
 }
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
