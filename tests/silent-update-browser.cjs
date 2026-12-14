'use strict';
// Actual Service Worker lifecycle in Chromium and Firefox; synthetic forms and API.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium,firefox}=require('playwright');
const root=path.resolve(__dirname,'..'), dist=path.join(root,'hosting-dist'), base='a1e8fe5f2190b70a5681799d56ded1fecc83bf9d', OLD='925a05bade555d06';
const distManifest=JSON.parse(fs.readFileSync(path.join(dist,'moit-build.json'))),core=Object.keys(distManifest.files);
const productionRef='104eb2a18df544cd0a3090096901c5e2c3a8fb52',exactOldDist=process.env.MOIT_V565_DIST?path.resolve(process.env.MOIT_V565_DIST):null;
const exactOldManifest=exactOldDist?JSON.parse(fs.readFileSync(path.join(exactOldDist,'moit-build.json'))):null;
const productionId=exactOldManifest?.id||'9e87f77ffa2e6860';
const oldWorker=execFileSync('git',['show',base+':sw.js'],{cwd:root,encoding:'utf8'}),oldUpdater=execFileSync('git',['show',base+':auto-update-v54.js'],{cwd:root,encoding:'utf8'});
const newWorker=fs.readFileSync(path.join(root,'sw.js'),'utf8'),newUpdater=fs.readFileSync(path.join(root,'auto-update-v54.js'),'utf8');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const deployedWorker=execFileSync('git',['show',productionRef+':sw.js'],{cwd:root,encoding:'utf8'}),deployedUpdater=execFileSync('git',['show',productionRef+':auto-update-v54.js'],{cwd:root,encoding:'utf8'});
// Use the exact staged historical application when supplied by the release
// gate. Older standalone callers retain the historical-updater fixture.
function actualBuild(id,previous=false){
 if(previous&&exactOldDist){
  assert.equal(id,exactOldManifest.id);
  const d=Object.fromEntries([...core,'sw.js','moit-build.json'].map(p=>[p,fs.readFileSync(path.join(exactOldDist,p))]));
  for(const p of core)assert.equal(hash(d[p]),exactOldManifest.files[p],'exact historical asset '+p);
  return d;
 }
 const d=Object.fromEntries(core.map(p=>[p,fs.readFileSync(path.join(dist,p))]));
 d['auto-update-v54.js']=Buffer.from(previous?deployedUpdater:newUpdater);d['sw.js']=Buffer.from(previous?deployedWorker:newWorker);
 const sri=crypto.createHash('sha256').update(d['auto-update-v54.js']).digest('base64');
 for(const p of ['index.html','ops.html']){
  const html=d[p].toString('utf8').replaceAll(distManifest.id,id);
  const updated=html.replace(/(src="\.\/auto-update-v54\.js\?moit_build=[a-f0-9]{16}" integrity="sha256-)[^"]+/,(_,prefix)=>prefix+sri);
  assert.ok(updated.includes('auto-update-v54.js?moit_build='+id+'" integrity="sha256-'+sri+'"'),'actual built updater SRI');d[p]=Buffer.from(updated);
 }
 d['moit-build.json']=Buffer.from(JSON.stringify({id,files:Object.fromEntries(core.map(p=>[p,hash(d[p])]))}));return d;
}
function build(id,legacy=false){
 const d=Object.fromEntries(core.map(p=>[p,fs.readFileSync(path.join(dist,p))]));
 for(const p of ['index.html','ops.html'])d[p]=Buffer.from('<!doctype html><html><head><meta name="moit-build-id" content="'+id+'"><script src="./auto-update-v54.js?moit_build='+id+'"></script></head><body><input id="draft"><div id="value">'+id+'</div></body></html>');
 d['analytics-v54.js']=Buffer.from('window.fixtureBuild="'+id+'";');d['auto-update-v54.js']=Buffer.from(legacy?oldUpdater:newUpdater);
 d['sw.js']=Buffer.from(legacy?oldWorker.replaceAll('__MOIT_BUILD_ID__',id):newWorker);
 d['moit-build.json']=Buffer.from(JSON.stringify({id,files:Object.fromEntries(core.map(p=>[p,hash(d[p])]))}));return d;
}
let state,checks=[],failures=[];
const server=http.createServer((req,res)=>{
 const requestUrl=new URL(req.url,'http://localhost'),p=requestUrl.pathname.slice(1)||'index.html';
 // Local HTTP fixture is deliberately isolated from any live Google endpoint.
 if(req.method==='POST'&&p==='__fixture__/ops'){
  let raw='';req.setEncoding('utf8');req.on('data',x=>raw+=x);req.on('end',()=>{
   let d;try{d=JSON.parse(raw)}catch(_){res.writeHead(400);res.end();return;}
   state.opsActions??=[];state.opsActions.push(String(d.action||''));
   let body;
   if(d.action==='admin_verify_pin')body=d.adminPin==='2468'?{status:'success',valid:true,sessionToken:'fixture-session'}:{status:'error',code:'INVALID_ADMIN_PIN'};
   else if(d.sessionToken!=='fixture-session')body={status:'error',code:'AUTH_REQUIRED'};
   else if(d.action==='read_data')body={status:'success',schemaVersion:'v53-integrity',reports:[],fxObservations:[],evidenceRows:[],campaignRows:[],campaigns:[],exclusions:[],syncMeta:{days:d.days||'all'}};
   else if(d.action==='agent_registry_read')body={status:'success',enabled:true,rows:[],centralWriteContract:'gas-agent-v2'};
   else body={status:'error',code:'FIXTURE_READ_ONLY'};
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));
  });return;
 }
 if(req.method==='POST'&&p==='api/save'){state.posts++;req.resume();setTimeout(()=>{res.writeHead(200);res.end('OK')},2500);return}
 if(req.method!=='GET'||!state.files[p]){res.writeHead(404);return res.end()}
 const legacyScript=p==='sw.js'&&state.legacyCanonical===true&&!requestUrl.searchParams.has('moit_worker');
 const original=legacyScript?Buffer.from(deployedWorker):state.files[p];
 const data=state.corrupt===p?Buffer.concat([original,Buffer.from('CORRUPT')]):original;
 if(p==='sw.js'){
  state.workerTrace??=[];state.workerTrace.push({at:Date.now(),url:req.url,sha256:hash(data),revision:legacyScript?'silent-v4':data.includes(Buffer.from("WORKER_REV='silent-v6'"))?'silent-v6':'historical',legacyScript});
 }
 if(state.slowTrace&&['moit-build.json','index.html','sw.js'].includes(p)){
  const trace=state.slowTrace,tag={path:p,worker:requestUrl.searchParams.get('moit_verify_worker'),generation:requestUrl.searchParams.get('moit_verify_generation')},started=Date.now();
  trace.push({event:'request',...tag,at:started});res.on('finish',()=>trace.push({event:'finish',...tag,at:Date.now(),elapsedMs:Date.now()-started}));res.on('close',()=>{if(!res.writableFinished)trace.push({event:'aborted',...tag,at:Date.now(),elapsedMs:Date.now()-started});});
 }
 res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript':p.endsWith('.json')?'application/json':'image/png','Cache-Control':'no-store'});if(state.delayAsset===p){res.write(data.subarray(0,Math.min(256,data.length)));setTimeout(()=>res.end(data.subarray(Math.min(256,data.length))),9500);}else res.end(data);
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function run(name,engine,origin){
 let browser;const check=(v,label)=>{assert.ok(v,name+': '+label);checks.push(name+': '+label);console.log('PASS '+name+' '+label)};
 const meta=p=>p.locator('meta[name="moit-build-id"]').getAttribute('content');
 const set=(id,bad=null)=>{state.files=build(id);state.corrupt=bad};
 const asset=(p,id)=>p.evaluate(async id=>(await fetch('/analytics-v54.js?moit_build='+id)).text(),id);
 const open=async(c,p='/')=>{const x=await c.newPage();const response=await x.goto(origin+p,{waitUntil:'load',timeout:25000});console.log('NAV',name,p,'build',await meta(x),'viaWorker',response?.fromServiceWorker());return x};
 const workerId=async page=>page.evaluate(()=>new Promise(resolve=>{const w=navigator.serviceWorker.controller;if(!w)return resolve(null);const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();resolve(null)},500);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data?.worker||null)};w.postMessage({type:'MOIT_WORKER_ID'},[ch.port2])}));
 const awaitWorker=async(page,id)=>{const until=Date.now()+20000;let actual;do{actual=await workerId(page);if(actual===id)return;await pause(100)}while(Date.now()<until);assert.equal(actual,id,name+' controller identity did not converge')};
 try{
 state={files:build(OLD,true),corrupt:null,posts:0};browser=await engine.launch({headless:true});const c=await browser.newContext();
 const a=await open(c);await a.evaluate(async()=>{await navigator.serviceWorker.ready});await a.reload();await a.waitForFunction(()=>!!navigator.serviceWorker.controller);check(await meta(a)===OLD,'legacy actual worker installed and controlling');
 await a.locator('#draft').fill('legacy dirty');
 await a.evaluate(async()=>{localStorage.setItem('report','protected');sessionStorage.setItem('draft','session');await new Promise(r=>{const q=indexedDB.open('report-db',1);q.onupgradeneeded=()=>q.result.createObjectStore('records');q.onsuccess=()=>{const t=q.result.transaction('records','readwrite');t.objectStore('records').put('evidence','a');t.oncomplete=()=>{q.result.close();r()}}})});
 const other=await open(c,'/ops.html');await other.locator('#draft').fill('ops dirty');
 await a.evaluate(()=>{window.saveResult=null;void fetch('/api/save',{method:'POST',body:'report'}).then(r=>r.text()).then(v=>window.saveResult=v)});
 for(let i=0;i<20&&!state.posts;i++)await pause(50);check(state.posts===1,'delayed synthetic save started');
 const id='1111111111111111';set(id);await a.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
 await a.waitForFunction(async id=>{const r=await navigator.serviceWorker.getRegistration();const x=await caches.match(location.origin+'/__moit_internal__/latest',{cacheName:'moit-aden-update-meta-v2'});return r.active?.state==='activated'&&!!x&&(await x.json()).id===id},id,{timeout:25000});
 await awaitWorker(a,'silent-v6');await awaitWorker(other,'silent-v6');
 check(await workerId(a)==='silent-v6'&&await workerId(other)==='silent-v6','verified new worker controls both old documents without reload');
 const n=await open(c,'/ops.html');await n.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.includes('moit_worker=silent-v6'),null,{timeout:25000});check(await meta(n)===id,'new page uses verified build despite two dirty legacy tabs');check(await n.locator('#moitBuildBadge,#moitSwUpdateBar,#moitSwUpdateLock').count()===0,'no version badge, update banner or overlay on new build');check(await workerId(n)==='silent-v6','new page actually controlled by new worker');
 check(await a.locator('#draft').inputValue()==='legacy dirty'&&await other.locator('#draft').inputValue()==='ops dirty','legacy dirty forms preserved');check((await asset(a,OLD)).includes(OLD),'legacy versioned resource retained');
 await a.waitForFunction(()=>window.saveResult==='OK');check(state.posts===1,'delayed POST completed exactly once');
 check(await n.evaluate(()=>localStorage.getItem('report'))==='protected'&&await a.evaluate(()=>sessionStorage.getItem('draft'))==='session','localStorage and sessionStorage preserved');
 check(await n.evaluate(()=>new Promise(r=>{const q=indexedDB.open('report-db',1);q.onsuccess=()=>{const x=q.result.transaction('records').objectStore('records').get('a');x.onsuccess=()=>{q.result.close();r(x.result)}}}))==='evidence','IndexedDB preserved');
 await n.locator('#draft').fill('new dirty');await n.evaluate(()=>{window.sessionSentinel=123;window.controllerChanges=0;navigator.serviceWorker.addEventListener('controllerchange',()=>window.controllerChanges++)});
 const workerHash=hash(state.files['sw.js']);
 set('aaaaaaaaaaaaaaaa');
 const verification=await n.evaluate(()=>window.MoitUpdate54.verify());check(verification.state==='ready'&&verification.remote==='aaaaaaaaaaaaaaaa'&&verification.current===id,'explicit verification stages new build without reloading dirty tab');
 check(await n.locator('#draft').inputValue()==='new dirty','manual recovery preserves open draft');
 await n.evaluate(async()=>{const c=await caches.open('moit-aden-gh-aaaaaaaaaaaaaaaa');await c.put(location.origin+'/analytics-v54.js',new Response('corrupt-cache'));});
 const repaired=await n.evaluate(()=>window.MoitUpdate54.verify());check(repaired.state==='ready'&&(await asset(n,'aaaaaaaaaaaaaaaa')).includes('aaaaaaaaaaaaaaaa'),'manual recovery rehashes and repairs cached resource');
 set('bbbbbbbbbbbbbbbb','analytics-v54.js');const rejected=await n.evaluate(()=>window.MoitUpdate54.verify());check(rejected.state==='fallback'&&rejected.verified==='aaaaaaaaaaaaaaaa','manual recovery rejects invalid remote build');

 for(let i=2;i<=6;i++){const v=String(i).repeat(16);set(v);check(hash(state.files['sw.js'])===workerHash,'unchanged worker bytes '+v);await n.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});const x=await open(c);check(await meta(x)===v,'navigation latest '+v);check((await asset(n,id)).includes(id),'older versioned asset '+v);check(await n.evaluate(()=>window.sessionSentinel)===123&&await n.locator('#draft').inputValue()==='new dirty','no forced reload '+v);await x.close()}
 check(await n.evaluate(()=>window.controllerChanges)===0,'five rapid application releases did not replace controller');
 const simultaneous=await Promise.all([open(c,'/'),open(c,'/ops.html')]);check((await Promise.all(simultaneous.map(meta))).every(v=>v==='6666666666666666'),'simultaneous district/ops navigation stays on verified build');await Promise.all(simultaneous.map(p=>p.close()));
 set('7777777777777777','analytics-v54.js');let x=await open(c,'/ops.html');check(await meta(x)==='6666666666666666','corrupt build rejected, last verified fallback');await x.close();
 await c.setOffline(true);x=await open(c,'/ops.html');check(await meta(x)==='6666666666666666','offline navigation fallback');await x.close();await c.setOffline(false);
 set('8888888888888888');x=await open(c,'/ops.html');check(await meta(x)==='8888888888888888','reconnect latest verified build');await x.close();
 set('3333333333333333');x=await open(c,'/ops.html');check(await meta(x)==='3333333333333333','rollback to earlier compatible generation');await x.close();
 check(await a.locator('#draft').inputValue()==='legacy dirty','legacy session survived all deployments');check(await n.locator('#moitSwUpdateBar').count()===0,'no update banner after multiple deployments');// A page with the new safety gate updates automatically without user refresh.
 const mandatory=await open(c,'/');const oldId=await meta(mandatory);
 await mandatory.bringToFront();
 set('9999999999999999');
 await mandatory.evaluate(()=>{Object.defineProperty(navigator,'connection',{configurable:true,value:{effectiveType:'2g',saveData:true}});window.moitPrepareMandatoryUpdate=()=>false;});
 // The first discovery must be automatic, too: no enforce(), refresh or
 // simulated user navigation. The page's normal scheduler discovers it.
 try{await mandatory.waitForFunction(()=>window.MoitUpdate54?.status().pending==='9999999999999999'&&window.MoitUpdate54.status().reason==='PAGE_SAFETY_GATE',null,{timeout:20000});}
 catch(e){console.error('MANDATORY_DISCOVERY_TIMEOUT',name,await mandatory.evaluate(()=>({status:window.MoitUpdate54?.status(),visibility:document.visibilityState,online:navigator.onLine,controlled:!!navigator.serviceWorker.controller})).catch(()=>null));throw e;}
 const staged=await mandatory.evaluate(()=>window.MoitUpdate54.status());
 console.log('MANDATORY_STAGED',name,JSON.stringify(staged));
 check(staged.pending==='9999999999999999'&&staged.phase==='pending'&&staged.reason==='PAGE_SAFETY_GATE','new release actually staged and blocked by unsaved work');
 check(await meta(mandatory)===oldId,'mandatory update respects unsaved page gate');
 check(staged.interval===120000,'slow-link discovery interval is two minutes');
 await mandatory.evaluate(()=>{window.moitPrepareMandatoryUpdate=()=>true;});
 // No explicit enforce, navigation or refresh after opening the gate.
 // Wait for the actual served build, not only the reload-request marker.
 try{await mandatory.waitForFunction(()=>document.querySelector('meta[name="moit-build-id"]')?.content==='9999999999999999',null,{timeout:15000});}
 catch(e){console.error('MANDATORY_TIMEOUT',name,await mandatory.evaluate(()=>({status:window.MoitUpdate54?.status(),visibility:document.visibilityState,online:navigator.onLine,marker:sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')})).catch(()=>null));throw e;}
 check(await meta(mandatory)==='9999999999999999','mandatory local tick applies verified release automatically even on slow link');
 check(await mandatory.evaluate(()=>JSON.parse(sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')).to)==='9999999999999999','actual automatic reload handoff marker survives navigation');
 await mandatory.close();
 await c.close();
 }catch(e){failures.push({browser:name,error:String(e).slice(0,1500)});console.error(name,e)}finally{if(browser)await browser.close()}
}
// Real application pages and exact v56.5 updater: never mock either page gate.
// The only synthetic dependency is the backend; there are no live writes or AI calls.
async function actualUpgrade(name,engine,origin){
 let browser;
 const check=(v,label)=>{assert.ok(v,name+': '+label);checks.push(name+': '+label);console.log('PASS '+name+' '+label)};
 const meta=p=>p.locator('meta[name="moit-build-id"]').getAttribute('content');
 try{
 browser=await engine.launch({headless:true});
 for(const type of ['district','ops']){
  state={files:actualBuild(productionId,true),corrupt:null,posts:0};const c=await browser.newContext({viewport:{width:1024,height:768}});
  try{
   // Install transport adapter BEFORE application's real fetch/auth wrappers.
   // Use a real local HTTP response, independent of cross-engine SW routing.
   await c.addInitScript(()=>{
    try{Object.defineProperty(navigator,'connection',{configurable:true,value:{effectiveType:'4g',downlink:10,saveData:false}})}catch(_){}
    const nativeFetch=window.fetch.bind(window);
    window.fetch=(input,init)=>{
     const u=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.href);
     if(u.hostname==='script.google.com'){
      if(u.protocol!=='https:'||!u.pathname.startsWith('/macros/s/')||!u.pathname.endsWith('/exec')||String(init?.method||'GET').toUpperCase()!=='POST')return Promise.reject(Error('FIXTURE_FORBIDDEN_GOOGLE_REQUEST'));
      return nativeFetch(new URL('/__fixture__/ops',location.origin).href,init);
     }
     return nativeFetch(input,init);
    };
   });
   await c.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin===origin&&req.method()==='GET')return route.continue();
    if(req.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();
    if(u.origin===origin&&u.pathname==='/__fixture__/ops'&&req.method()==='POST')return route.continue();
    return route.abort();
   });
   // Record identities at the actual lifecycle event, including regressions
   // which can be missed by a single successful handshake before publication.
   await c.addInitScript(()=>{
    if(!navigator.serviceWorker)return;
    const log=()=>{try{const k='MOIT_TEST_CONTROLLER_TRACE',rows=JSON.parse(sessionStorage.getItem(k)||'[]');rows.push({at:Date.now(),url:navigator.serviceWorker.controller?.scriptURL||null});sessionStorage.setItem(k,JSON.stringify(rows.slice(-100)));}catch(_){}};
    navigator.serviceWorker.addEventListener('controllerchange',log);log();
   });
   const page=await c.newPage(),pageErrors=[],failedRequests=[];page.on('pageerror',e=>pageErrors.push(String(e).slice(0,220)));page.on('requestfailed',req=>{const u=new URL(req.url());failedRequests.push({path:u.origin===origin?u.pathname:u.hostname,error:req.failure()?.errorText});});await page.goto(origin+(type==='district'?'/index.html':'/ops.html'),{waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&typeof window.moitPrepareMandatoryUpdate==='function',null,{timeout:60000});
   check(await meta(page)===productionId,'actual '+type+' starts on deployed v56.5');
   let before=null;
   if(type==='district'){
    await page.waitForFunction(()=>typeof collectFullFormState==='function'&&moitQueueLoaded&&!window.__moitOutboxCorrupt&&!moitQueueLockPending&&!moitQueueLease,null,{timeout:30000});
    before=await page.evaluate(()=>{document.getElementById('notesTextarea').value='مسودة ميدانية غير مرسلة — تحديث تلقائي';return collectFullFormState();});
   }else{
    await page.locator('#opsFullLockOverlay').waitFor({state:'visible'});
    await page.locator('#opsEntryPinInput').fill('2468');
    await page.locator('#opsEntryUnlockBtn').click();
    try{
     await page.waitForFunction(()=>window.__moitOpsToken==='fixture-session'&&document.getElementById('opsFullLockOverlay').classList.contains('hidden'),null,{timeout:30000});
    }catch(e){
     console.error('REAL_OPS_AUTH_FAILURE',name,JSON.stringify({actions:state.opsActions||[],errors:pageErrors,failedRequests:failedRequests.slice(-15),page:await page.evaluate(()=>({auth:!!window.__moitOpsToken,entryError:document.getElementById('opsEntryPinErr')?.textContent,entryDisabled:document.getElementById('opsEntryUnlockBtn')?.disabled,ready:document.readyState,visible:document.visibilityState,lock:!document.getElementById('opsFullLockOverlay')?.classList.contains('hidden')})).catch(()=>null)}));throw e;
    }
    check((state.opsActions||[]).filter(a=>a==='admin_verify_pin').length===1,'real ops login completed through one isolated HTTP auth request');
    const expectedDays=await page.locator('#opsSyncDaysSelect').inputValue();
    await page.waitForFunction(days=>window.__OPS_SYNC_META?.days===days,expectedDays,{timeout:30000});
    check((state.opsActions||[]).includes('read_data'),'real ops session synchronized through actual authenticated read');
   }
   // The existing production scheduler is already running before publication.
   await page.waitForFunction(()=>window.MoitUpdate54?.status().reason==='CURRENT',null,{timeout:60000});
   const next=type==='district'?'c1c1c1c1c1c1c1c1':'d1d1d1d1d1d1d1d1';state.files=actualBuild(next);
   try{await page.waitForFunction(id=>document.querySelector('meta[name="moit-build-id"]')?.content===id&&typeof window.MoitUpdate54?.status==='function',next,{timeout:100000});}
   catch(e){console.error('REAL_UPGRADE_TIMEOUT',name,type,await page.evaluate(()=>({status:window.MoitUpdate54?.status(),online:navigator.onLine,visibility:document.visibilityState,gate:typeof window.moitPrepareMandatoryUpdate,dialogs:[...document.querySelectorAll('[aria-modal="true"],[id$="Modal"],dialog[open]')].filter(e=>e.getClientRects().length&&!e.hidden&&!e.classList.contains('hidden')).map(e=>e.id)})).catch(()=>null));throw e;}
   const applied=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')||'null'));
   check(applied?.from===productionId&&applied.to===next,'real '+type+' upgrades from v56.5 without user refresh');
   if(type==='ops'){
    await page.locator('#opsFullLockOverlay').waitFor({state:'visible'});
    check(await page.evaluate(()=>!window.__moitOpsToken),'ops auto update preserves existing authentication policy');
    console.log('OPS_UPDATE_ACTIONS '+name+' '+JSON.stringify(state.opsActions||[]));
    check((state.opsActions||[]).every(a=>['admin_verify_pin','read_data','agent_registry_read'].includes(a)),'ops migration produced no mutation or AI request: '+JSON.stringify(state.opsActions||[]));
   }
   if(type==='district'){
    await page.waitForFunction(()=>document.getElementById('notesTextarea')?.value==='مسودة ميدانية غير مرسلة — تحديث تلقائي',null,{timeout:30000});
    const after=await page.evaluate(()=>collectFullFormState());
    check(JSON.stringify(after)===JSON.stringify(before),'real district full draft survives actual automated navigation');
   }
   await page.waitForFunction(()=>!!document.getElementById('moitReleaseStatus'),null,{timeout:20000});
   check((await page.locator('#moitReleaseStatus').textContent()).includes(next.slice(0,8)),'passive status displays applied build '+type);
   // Wait for normal registration of the new worker, never call registration.update().
   await page.waitForFunction(async()=>{const w=navigator.serviceWorker.controller;if(!w||!w.scriptURL.includes('moit_worker=silent-v6'))return false;return new Promise(resolve=>{const ch=new MessageChannel(),t=setTimeout(()=>{ch.port1.close();resolve(false)},1000);ch.port1.onmessage=e=>{clearTimeout(t);ch.port1.close();resolve(e.data?.protocol===6&&e.data?.worker==='silent-v6'&&e.data?.assetTimeoutMs===120000)};w.postMessage({type:'MOIT_WORKER_ID'},[ch.port2])})},null,{timeout:60000});
   if(type==='district'){
    await page.waitForFunction(()=>window.MoitUpdate54?.status().reason==='CURRENT',null,{timeout:60000});
    // The test is an active, visible field-worker scenario. RAF polling
    // can be suspended in Chromium during navigation or backgrounding.
    // Poll on wall-clock time; do not extend the original acceptance limit.
    await page.bringToFront();
    const slow='c2c2c2c2c2c2c2c2';state.files=actualBuild(slow);state.delayAsset='index.html';state.slowTrace=[];
    const started=Date.now(),samples=[];
    const snapshot=()=>page.evaluate(async()=>{
      const w=navigator.serviceWorker.controller,reg=await navigator.serviceWorker.getRegistration();
      const status=window.MoitUpdate54?.status();
      const latest=await caches.match(location.origin+'/__moit_internal__/latest',{cacheName:'moit-aden-update-meta-v2'});
      const staged=await caches.match(location.origin+'/__moit_internal__/verified',{cacheName:'moit-aden-gh-c2c2c2c2c2c2c2c2'});
      return {build:document.querySelector('meta[name="moit-build-id"]')?.content,status,ready:document.readyState,visibility:document.visibilityState,online:navigator.onLine,controller:!!w,controllerURL:w?.scriptURL||null,workerState:reg?.active?.state,activeURL:reg?.active?.scriptURL||null,installingURL:reg?.installing?.scriptURL||null,waitingURL:reg?.waiting?.scriptURL||null,controllerTrace:JSON.parse(sessionStorage.getItem('MOIT_TEST_CONTROLLER_TRACE')||'[]'),latest:latest?(await latest.json()).id:null,staged:!!staged,gate:{queueLoaded:typeof moitQueueLoaded!=='undefined'&&moitQueueLoaded,corrupt:!!window.__moitOutboxCorrupt,lease:typeof moitQueueLease!=='undefined'&&!!moitQueueLease,lock:typeof moitQueueLockPending!=='undefined'&&!!moitQueueLockPending,sync:typeof _outboxSyncRunning!=='undefined'&&!!_outboxSyncRunning,pdf:typeof pdfExportInFlight!=='undefined'&&!!pdfExportInFlight,preview:typeof previewBuilding!=='undefined'&&!!previewBuilding},dialogs:[...document.querySelectorAll('[aria-modal="true"],[id$="Modal"],dialog[open]')].filter(e=>e.getClientRects().length&&!e.hidden&&!e.classList.contains('hidden')).map(e=>e.id)};
    });
    let sampling=false;const timer=setInterval(async()=>{if(sampling)return;sampling=true;try{samples.push({elapsedMs:Date.now()-started,...await snapshot()});}catch(_){samples.push({elapsedMs:Date.now()-started,navigation:true});}finally{sampling=false;}},5000);
    try{
      await page.waitForFunction(id=>document.querySelector('meta[name="moit-build-id"]')?.content===id,slow,{timeout:150000,polling:1000});
    }catch(e){
      console.error('SLOW_REAL_UPGRADE_TIMEOUT',name,JSON.stringify({elapsedMs:Date.now()-started,samples,network:state.slowTrace,workerTrace:state.workerTrace,pageErrors,failedRequests:failedRequests.slice(-15)}));
      throw e;
    }finally{
      clearInterval(timer);
      fs.mkdirSync('smart-entry-acceptance',{recursive:true});
      fs.writeFileSync('smart-entry-acceptance/'+name+'-slow-update-trace.json',JSON.stringify({exactHistoricalBuild:!!exactOldDist,elapsedMs:Date.now()-started,samples,network:state.slowTrace,workerTrace:state.workerTrace},null,2));
    }
    check(await meta(page)===slow,'actual district automatic update survives 9.5-second asset body delay');
    check(state.slowTrace.some(x=>x.event==='finish'&&x.path==='index.html'&&x.worker==='silent-v6'&&x.generation===slow&&x.elapsedMs>=9000),'actual completed delayed body belongs to revision six and expected generation');
    check(!state.slowTrace.some(x=>x.event==='aborted'&&x.path==='index.html'&&x.worker==='silent-v6'&&x.generation===slow&&x.elapsedMs<120000),'no premature cancellation of revision-six asset');
    await page.waitForFunction(()=>document.getElementById('notesTextarea')?.value==='مسودة ميدانية غير مرسلة — تحديث تلقائي',null,{timeout:30000});
    check(JSON.stringify(await page.evaluate(()=>collectFullFormState()))===JSON.stringify(before),'slow update preserves full real draft again');
    // Deterministic old-controller regression: a legacy registration of the
    // canonical URL receives stale v4 bytes, while the protocol URL receives
    // current v6 bytes. The modern page must recover by itself even BEFORE
    // a new release exists. Never manually trigger its recovery.
    state.delayAsset=null;state.legacyCanonical=true;
    const traceStart=Date.now();
    await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});});
    await page.waitForFunction(at=>JSON.parse(sessionStorage.getItem('MOIT_TEST_CONTROLLER_TRACE')||'[]').some(x=>x.at>=at&&x.url?.endsWith('/sw.js')),traceStart,{timeout:60000,polling:250});
    await page.waitForFunction(async()=>{
     const w=navigator.serviceWorker.controller;if(!w?.scriptURL.includes('moit_worker=silent-v6'))return false;
     return new Promise(resolve=>{const ch=new MessageChannel(),t=setTimeout(()=>{ch.port1.close();resolve(false)},1000);ch.port1.onmessage=e=>{clearTimeout(t);ch.port1.close();resolve(e.data?.protocol===6&&e.data?.worker==='silent-v6'&&w===navigator.serviceWorker.controller);};w.postMessage({type:'MOIT_WORKER_ID'},[ch.port2]);});
    },null,{timeout:60000,polling:250});
    check(state.workerTrace.some(x=>x.at>=traceStart&&x.legacyScript&&x.revision==='silent-v4')&&state.workerTrace.some(x=>x.at>=traceStart&&x.url.includes('moit_worker=silent-v6')&&x.revision==='silent-v6'),'actual stale canonical worker recovered via stable protocol URL');
    check(JSON.stringify(await page.evaluate(()=>collectFullFormState()))===JSON.stringify(before),'worker recovery preserves exact current draft without navigation');
    const third='c3c3c3c3c3c3c3c3';state.files=actualBuild(third);state.delayAsset='index.html';state.slowTrace=[];
    await page.waitForFunction(id=>document.querySelector('meta[name="moit-build-id"]')?.content===id,third,{timeout:150000,polling:1000});
    check(state.slowTrace.some(x=>x.event==='finish'&&x.path==='index.html'&&x.worker==='silent-v6'&&x.generation===third&&x.elapsedMs>=9000),'recovered controller verifies a second delayed deployment');
    await page.waitForFunction(()=>document.getElementById('notesTextarea')?.value==='مسودة ميدانية غير مرسلة — تحديث تلقائي',null,{timeout:30000});
    check(JSON.stringify(await page.evaluate(()=>collectFullFormState()))===JSON.stringify(before),'second slow deployment preserves exact draft after stale-controller recovery');
    state.legacyCanonical=false;state.delayAsset=null;
    fs.writeFileSync('smart-entry-acceptance/'+name+'-worker-recovery.json',JSON.stringify({workerTrace:state.workerTrace,network:state.slowTrace,controllerTrace:await page.evaluate(()=>JSON.parse(sessionStorage.getItem('MOIT_TEST_CONTROLLER_TRACE')||'[]'))},null,2));
   }
  }finally{await c.close();}
 }
 }catch(e){failures.push({browser:name+' real UI',error:String(e).slice(0,1500)});console.error(name+' real UI',e)}finally{if(browser)await browser.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://localhost:'+server.address().port;try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){await run(name,engine,origin);await actualUpgrade(name,engine,origin)}}finally{await new Promise(r=>server.close(r))}console.log(JSON.stringify({passed:checks.length,checks,failed:failures.length,failures,scope:'real browser Service Worker and synthetic forms/API; not authenticated production workflows',realGeminiCalls:0},null,2));if(failures.length)process.exitCode=1})().catch(e=>{console.error(e);process.exitCode=1});
