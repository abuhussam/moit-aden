'use strict';
// Exercise the extracted ZIP, not hosting-dist. Real IDB and real photo input.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{chromium,firefox}=require('playwright');
const origin=process.argv[2],out='v3-final-closure-evidence';assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(origin));fs.mkdirSync(out,{recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const wait=async(page)=>page.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89&&typeof districtReportReviewSave==='function'&&moitQueueLoaded&&!window.__moitOutboxCorrupt,null,{timeout:60000});
const durable=page=>page.waitForFunction(()=>MoitV3Primary.isCurrentDurable(collectFullFormState()),null,{timeout:30000,polling:100});
async function run(name,engine){
 const browser=await engine.launch(),ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const errors=[],outbound=[],cycles=[],views=[],photos=[];let page,stage='start';
 try{
 await ctx.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(q.method()==='GET'&&u.origin===origin)return r.continue();outbound.push({method:q.method(),host:u.hostname});return r.abort();});
 page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 await page.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load',timeout:60000});await wait(page);
 const initial=await page.evaluate(async()=>{
  const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2026-12-14';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));
  document.getElementById('notesTextarea').value='اختبار الحزمة المعزولة';
  [...document.querySelectorAll('.price-input')].forEach((e,i)=>e.value=i===0?'':i===1?'0':String(1000+i)+'.25');
  const row=document.querySelector('#logTbody tr');row._evidenceOwner=MoitReportIntegrity.scope(d.value,v.value);row.querySelector('.log-firm').value='منشأة تجريبية';row.querySelector('.log-type').value='مخالفة اختبار';
  if(!await districtReportReviewSave())throw Error('INITIAL_SAVE');
  return {tab:MoitV3Primary.info().tabId,state:collectFullFormState()};
 });
 assert.equal(Object.keys(initial.state.prices).length,89);assert(Object.values(initial.state.prices).includes('0'));
 stage='real-photo-input';await page.locator('[data-filter="violations"]').click();
 const files=[];
 for(const [width,height,seed] of [[4000,3000,123],[6000,4000,456]]){
  const raw=await page.evaluate(async({width,height,seed})=>{
   const tile=document.createElement('canvas');tile.width=tile.height=256;const g=tile.getContext('2d'),a=g.createImageData(256,256);for(let i=0;i<a.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a.data[i]=seed>>>24;a.data[i+1]=seed>>>16&255;a.data[i+2]=seed>>>8&255;a.data[i+3]=255;}g.putImageData(a,0,0);
   const c=document.createElement('canvas');c.width=width;c.height=height;const x=c.getContext('2d');x.fillStyle=x.createPattern(tile,'repeat');x.fillRect(0,0,width,height);x.fillStyle='white';x.fillRect(40,40,width/2,200);x.fillStyle='black';x.font='90px Arial';x.fillText('SYNTHETIC '+width+' x '+height,80,160);
   const data=c.toDataURL('image/jpeg',.85).split(',')[1];c.width=c.height=tile.width=tile.height=1;return data;
  },{width,height,seed});
  const buffer=Buffer.from(raw,'base64');files.push({name:'synthetic-'+width+'.jpg',mimeType:'image/jpeg',buffer});photos.push({width,height,sourceBytes:buffer.length,sourceSha256:hash(buffer)});
 }
 const t=Date.now();await page.locator('#logTbody tr').first().locator('.log-photo-input').setInputFiles(files);
 await page.waitForFunction(()=>document.querySelector('#logTbody .log-photo-btn').dataset.photoPhase==='complete'&&!moitEvidenceOutstanding(),null,{timeout:60000});await durable(page);
 let expected=await page.evaluate(()=>collectFullFormState());assert.equal(expected.logRows[0].photos.length,2);assert.notEqual(expected.logRows[0].photos[0],expected.logRows[0].photos[1]);
 assert.equal(await page.evaluate(()=>moitEvidenceDurableRow(document.querySelector('#logTbody tr'),document.querySelector('#logTbody tr')._photos)),true);
 for(let i=0;i<2;i++){const raw=Buffer.from(expected.logRows[0].photos[i].split(',')[1],'base64');photos[i].storedBytes=raw.length;photos[i].storedSha256=hash(raw);}console.log('FINAL_REAL_PHOTOS '+name+' '+JSON.stringify({elapsedMs:Date.now()-t,photos}));
 stage='50-cycles';let priorGeneration=await page.evaluate(()=>MoitV3Primary.info().headGeneration);
 const cdp=name==='chromium'?await ctx.newCDPSession(page):null;
 for(let i=0;i<50;i++){
  const notes='دورة قبول '+i,started=Date.now();await page.evaluate(notes=>{const e=document.getElementById('notesTextarea');e.value=notes;e.dispatchEvent(new Event('input',{bubbles:true}));},notes);await durable(page);
  expected=await page.evaluate(()=>collectFullFormState());const saved=await page.evaluate(()=>({status:MoitV3Primary.info(),core:MoitV3Primary.performanceStats(),legacy:MoitV3Primary.legacySources()}));
  assert(saved.status.confirmed&&!saved.status.dirty&&!saved.status.pending);assert.equal(saved.status.headGeneration,priorGeneration+1);priorGeneration=saved.status.headGeneration;assert.equal(expected.notes,notes);assert.deepEqual(saved.legacy,[]);assert(saved.core.core.cacheEntries<=48&&saved.core.core.cacheBytes<=8*1024*1024,'bounded image decode cache');
  const rec={cycle:i,ms:Date.now()-started,generation:priorGeneration,cacheEntries:saved.core.core.cacheEntries,cacheBytes:saved.core.core.cacheBytes};
  if(i%5===4){if(cdp){await cdp.send('HeapProfiler.collectGarbage');rec.heap=await cdp.send('Runtime.getHeapUsage');}await page.reload({waitUntil:'load'});await wait(page);await durable(page);assert.deepEqual(await page.evaluate(()=>collectFullFormState()),expected);assert.equal(await page.evaluate(()=>MoitV3Primary.info().tabId),initial.tab);}
  cycles.push(rec);
 }
 stage='five-width-visual';
 for(const width of [360,390,412,768,1366]){
  await page.setViewportSize({width,height:900});await page.locator('[data-filter="prices"]').click();
  const metric=await page.evaluate(()=>({dir:getComputedStyle(document.documentElement).direction,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,prices:document.querySelectorAll('.price-input').length,confirmed:MoitV3Primary.info().confirmed,controls:['moit567RecallPrices','openCloudHistoryBtn','saveInternalBtn','moit567DraftOpen'].map(id=>{const e=document.getElementById(id);return {id,exists:!!e,disabled:!!e?.disabled,text:e?.textContent?.trim()};})}));
  assert.equal(metric.dir,'rtl');assert.equal(metric.prices,89);assert(metric.confirmed);assert(metric.controls.every(x=>x.exists&&!x.disabled));
  await page.locator('#moit567RecallPrices').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/'+name+'-'+width+'-prices.png'});
  await page.locator('#moit567DraftOpen').evaluate(e=>e.click());await page.waitForFunction(()=>!document.getElementById('moit567DraftPanel').hidden&&document.querySelectorAll('#moit567DraftList button').length>0);
  await page.screenshot({path:out+'/'+name+'-'+width+'-drafts.png'});await page.locator('#moit567DraftClose').evaluate(e=>e.click());
  views.push({width,...metric,reviewed:false});
 }
 stage='blocked-network';assert.deepEqual(await page.evaluate(()=>getOfflineOutbox()),[]);assert.equal(outbound.filter(x=>x.method==='POST').length,0,'unexpected POST attempt');assert.deepEqual(errors,[]);
 console.log('FINAL_CLOSURE_PASS '+name+' 50 saves, 10 exact reloads, two distinct large images, five widths; visual human review pending');
 return {browser:name,version:browser.version(),cycles,views,photos,outbound,errors,passed:true,limitations:['no production writes','heap sample Chromium only; no leak certification from a single series','visual captures require human review','protected buttons presence only; functional contracts separate']};
 }catch(e){const diagnostic=await page?.evaluate(()=>({status:window.MoitV3Primary?.info(),notes:document.getElementById('notesTextarea')?.value,photo:document.querySelector('#logTbody .log-photo-btn')?.dataset.photoPhase})).catch(()=>null);await page?.screenshot({path:out+'/'+name+'-failure.png'}).catch(()=>{});console.error('FINAL_CLOSURE_FAILURE '+name+' '+JSON.stringify({stage,error:String(e),diagnostic,errors,outbound}));return {browser:name,stage,error:String(e),diagnostic,cycles,views,photos,outbound,errors,passed:false};}
 finally{await ctx.close();await browser.close();}
}
(async()=>{const results=[];for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){results.push(await run(name,engine));fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({sourceSha:process.env.GITHUB_SHA,results},null,2));}assert(results.every(x=>x.passed),'closure preview test failed');})().catch(e=>{console.error(e);process.exitCode=1});
