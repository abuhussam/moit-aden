'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium,firefox}=require('playwright');
const dist=path.resolve('hosting-dist'),out='district-premium-acceptance';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||path.basename(name)!==name||!fs.existsSync(path.join(dist,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,name)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const browser=await engine.launch();try{for(const width of [390,1366]){
const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:width===1366?'reduce':'no-preference'});
try{
const posts=[];let records=[];
await ctx.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(req.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();
if(req.method()==='POST'&&u.hostname==='script.google.com'){const b=req.postDataJSON();posts.push(b.action);if(b.action==='agent_registry_read'&&b.directorate==='المعلا')return route.fulfill({json:{status:'success',enabled:true,rows:[],centralWriteContract:'gas-agent-v2'}});if(b.action==='verify_dir_pin')return route.fulfill({json:{status:'success',valid:true,directorate:'المعلا',sessionToken:'fixture-recall',expiresAt:Date.now()+3600000}});if(b.action==='read_data'){if(String(b.days)==='60')await new Promise(r=>setTimeout(r,800));return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(b.days),truncated:false},reports:String(b.days)==='60'?records:[],evidenceRows:[]}});}return route.fulfill({json:{status:'error',code:'UNSUPPORTED_FIXTURE_ACTION'}});}return route.abort();});
const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss());
await p.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);await p.waitForTimeout(2100);
await p.evaluate(()=>{const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2026-12-13';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));moitRememberDirSession('المعلا',{status:'success',valid:true,sessionToken:'fixture-recall',directorate:'المعلا',expiresAt:Date.now()+3600000});});
await p.locator('[data-filter="prices"]').click();const recall=p.locator('#moit567RecallPrices');
const ids=await p.locator('.price-input').evaluateAll(a=>a.map(x=>x.dataset.priceId)),rev=await p.evaluate(()=>MoitAnalytics.PRICE_CATALOG_REVISION);
records=[{directorate:'المعلا',visitDate:'2026-12-12',reportId:'R-FIXTURE',revision:1,prices:Object.fromEntries(ids.map((id,i)=>[id,10000+i])),extraDataJson:JSON.stringify({priceCatalogRevision:rev})}];
assert.match(await recall.innerText(),/تعبئة ذكية/);await recall.click();await p.waitForFunction(()=>document.getElementById('moit567RecallPrices').dataset.phase==='loading');
assert.equal(await recall.getAttribute('aria-busy'),'true');assert.match(await recall.innerText(),/جارٍ جلب/);await recall.screenshot({path:path.join(out,name+'-'+width+'-recall-loading.png')});
await p.waitForFunction(()=>document.getElementById('moit567RecallPrices').dataset.phase==='success'&&!document.getElementById('moit567RecallPrices').disabled);
assert.match(await recall.innerText(),/تمت تعبئة الأسعار بنجاح/);assert.equal(await p.locator('.price-input').first().evaluate(e=>parseNumStrict(e.value,{nonNegative:true}).value),10000);
await recall.screenshot({path:path.join(out,name+'-'+width+'-recall-success.png')});
await p.locator('[data-filter="violations"]').click();
const row=p.locator('#logTbody tr').first(),input=row.locator('.log-photo-input'),btn=row.locator('.log-photo-btn'),status=row.locator('.moit-evidence-status');
assert(!/اختياري/.test(await p.locator('#logTbody').evaluate(e=>e.closest('table').tHead.textContent)));assert(!/اختياري/.test(await btn.getAttribute('title')));
const data=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=40;c.height=40;const x=c.getContext('2d');x.fillStyle='#087f79';x.fillRect(0,0,40,40);return c.toDataURL('image/png').split(',')[1];});
const good={name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
await p.evaluate(()=>{const real=compressImageFileToDataUrl;compressImageFileToDataUrl=(...args)=>setTimeout(()=>real(...args),350);});
await input.setInputFiles(good);
await p.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='processing');
assert.equal(await btn.isDisabled(),true);assert.equal(await btn.getAttribute('aria-busy'),'true');assert.match(await status.innerText(),/جارٍ ضغط وتجهيز/);
await btn.screenshot({path:path.join(out,name+'-'+width+'-photo-processing.png')});
await p.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='ready');
assert.equal(await row.locator('.log-thumbs-wrap img').count(),1);assert.match(await status.innerText(),/محلياً/);assert.equal(await btn.isDisabled(),false);
await input.setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('invalid image')});
await p.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='error');assert.equal(await btn.isDisabled(),false);assert.equal(await row.locator('.log-thumbs-wrap img').count(),1);
await input.setInputFiles([good,good]);await p.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='complete');assert.equal(await row.locator('.log-thumbs-wrap img').count(),2);assert.equal(await btn.isDisabled(),true);assert.match(await status.innerText(),/2\/2/);
await row.locator('.moit-evidence-control').screenshot({path:path.join(out,name+'-'+width+'-photo-complete.png')});
await row.locator('.remove-one-photo').first().click();assert.equal(await row.locator('.log-thumbs-wrap img').count(),1);assert.equal(await btn.isDisabled(),false);
assert.equal(await p.evaluate(()=>document.querySelector('#logTbody tr')._photos.length),1);
// The centralized agent registry adds one read-only request to recent main.
assert(posts.every(x=>['verify_dir_pin','read_data','agent_registry_read'].includes(x)),'no production writes or AI: '+JSON.stringify(posts));assert.deepEqual(errors,[]);
await row.locator('.remove-one-photo').first().click();
await p.evaluate(()=>{const real=compressImageFileToDataUrl;let count=0;compressImageFileToDataUrl=(...args)=>++count===2?setTimeout(()=>real(...args),1200):real(...args);});
await input.setInputFiles([good,good]);
await p.waitForFunction(()=>{const tr=document.querySelector('#logTbody tr');const s=JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')||'null');return !!tr._photoWork&&tr._photos.length===1&&s?.logRows.find(r=>r.violationId===tr._violationId)?.photos.length===1;});
assert.equal(await row.locator('.log-thumbs-wrap img').count(),1,'first image visible and saved while second is processing');
await p.evaluate(()=>document.getElementById('sendToGsBtn').click());
await p.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='complete');
assert.equal(await row.locator('.log-thumbs-wrap img').count(),2);
assert.equal(await p.evaluate(()=>{const tr=document.querySelector('#logTbody tr');return JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')).logRows.find(r=>r.violationId===tr._violationId).photos.length;}),2);
await row.locator('.remove-one-photo').first().click();
await p.evaluate(()=>{window.__evidenceSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('moit_v567_scoped_draft_v1_'))throw new DOMException('fixture quota','QuotaExceededError');return window.__evidenceSet.call(this,k,v);};});
try{
 await input.setInputFiles(good);
 await p.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='error');
 assert.match(await status.innerText(),/لم يؤكد الحفظ/);
 assert.equal(await p.evaluate(()=>{const tr=document.querySelector('#logTbody tr');return tr._photos.length===2&&tr._photoSaveUnconfirmed===true;}),true);
}finally{await p.evaluate(()=>{Storage.prototype.setItem=window.__evidenceSet;delete window.__evidenceSet;});}
assert.equal(await p.evaluate(()=>districtReportReviewSave()),true);
assert.equal(await p.evaluate(()=>document.querySelector('#logTbody tr')._photoSaveUnconfirmed),false);
await p.reload({waitUntil:'load'});await p.waitForFunction(()=>{const tr=document.querySelector('#logTbody tr');return tr?._photos?.length===2&&!moitEvidenceOutstanding()&&!tr._photoSaveUnconfirmed;});
assert(posts.every(x=>['verify_dir_pin','read_data','agent_registry_read'].includes(x)),'no production writes or AI: '+JSON.stringify(posts));assert.deepEqual(errors,[]);
console.log('PASS progressive preview, immediate draft save, submit gate, quota failure, recovery after reload '+name+' '+width);
console.log('PASS premium controls '+name+' '+width+' actual image processing, error recovery, two-photo cap, recall success');
}finally{await ctx.close();}}}finally{await browser.close();}}}finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
