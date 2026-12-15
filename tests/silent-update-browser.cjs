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
  state.workerTrace??=[];const row={at:Date.now(),url:req.url,sha256:hash(data),revision:data.includes(Buffer.from("WORKER_REV='silent-v6'"))?'silent-v6':data.includes(Buffer.from("WORKER_REV='silent-v4'"))?'silent-v4':'historical',legacyScript,finished:false};state.workerTrace.push(row);res.on('finish',()=>{row.finished=true;row.status=res.statusCode;});res.on('close',()=>{if(!res.writableFinished)row.aborted=true;});
 }
 // Capture complete generation-bound transport evidence, including installation
 // failures that occur before the old boolean-only activation probe can succeed.
 if(state.activationTrace&&(['sw.js','moit-build.json'].includes(p)||requestUrl.searchParams.has('moit_verify_worker'))){
  const row={path:p,worker:requestUrl.searchParams.get('moit_verify_worker'),generation:requestUrl.searchParams.get('moit_verify_generation'),script:requestUrl.searchParams.get('moit_worker'),sha256:hash(data),bytes:data.length,at:Date.now(),finished:false};
  state.activationTrace.push(row);
  res.on('finish',()=>{row.finished=true;row.status=res.statusCode;row.elapsedMs=Date.now()-row.at;});
  res.on('close',()=>{if(!res.writableFinished){row.aborted=true;row.elapsedMs=Date.now()-row.at;}});
 }
 if(state.slowTrace&&['moit-build.json','index.html','sw.js'].includes(p)){
  const trace=state.slowTrace,tag={path:p,worker:requestUrl.searchParams.get('moit_verify_worker'),generation:requestUrl.searchParams.get('moit_verify_generation')},started=Date.now();
  trace.push({event:'request',...tag,at:started});res.on('finish',()=>trace.push({event:'finish',...tag,at:Date.now(),elapsedMs:Date.now()-started}));res.on('close',()=>{if(!res.writableFinished)trace.push({event:'aborted',...tag,at:Date.now(),elapsedMs:Date.now()-started});});
 }
 res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript':p.endsWith('.json')?'application/json':'image/png','Cache-Control':'no-store'});if(state.delayAsset===p){res.write(data.subarray(0,Math.min(256,data.length)));setTimeout(()=>res.end(data.subarray(Math.min(256,data.length))),9500);}else res.end(data);
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// Await the resolved value, not the Promise returned inside waitForFunction.
// Preserve the existing timeout and reject false/null, even on the first poll.
async function pollResolved(probe,label,timeout=60000,interval=250){
 const end=Date.now()+timeout;let last=null;
 do{last=await probe();if(last)return last;if(Date.now()>=end)break;await pause(Math.min(interval,Math.max(0,end-Date.now())));}while(Date.now()<=end);
 throw Error('POLL_TIMEOUT '+label+' last='+JSON.stringify(last));
}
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
 await pollResolved(()=>a.evaluate(async id=>{const r=await navigator.serviceWorker.getRegistration();const x=await caches.match(location.origin+'/__moit_internal__/latest',{cacheName:'moit-aden-update-meta-v2'});return r.active?.state==='activated'&&!!x&&(await x.json()).id===id},id),'verified initial active generation',25000);
 await awaitWorker(a,'silent-v6');await awaitWorker(other,'silent-v6');
 check(await workerId(a)==='silent-v6'&&await workerId(other)==='silent-v6','verified new worker controls both old documents without reload');
 const n=await open(c,'/ops.html');await n.bringToFront();try{await pollResolved(()=>n.evaluate(async()=>{const w=navigator.serviceWorker.controller,r=await navigator.serviceWorker.getRegistration();return !!w&&w.state==='activated'&&new URL(w.scriptURL).searchParams.get('moit_worker')==='silent-v6'&&r?.active?.scriptURL===w.scriptURL;}),'new page stable protocol URL',25000);}catch(e){console.error('NEW_PAGE_ACTIVATION_FAILURE',name,JSON.stringify({status:await n.evaluate(()=>window.MoitUpdate54?.status()).catch(()=>null),workerTrace:state.workerTrace}));throw e;}check(await meta(n)===id,'new page uses verified build despite two dirty legacy tabs');check(await n.locator('#moitBuildBadge,#moitSwUpdateBar,#moitSwUpdateLock').count()===0,'no version badge, update banner or overlay on new build');check(await workerId(n)==='silent-v6','new page actually controlled by new worker');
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
  state={files:actualBuild(productionId,true),corrupt:null,posts:0,activationTrace:[]};const c=await browser.newContext({viewport:{width:1024,height:768}});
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
    // Observe native registration and lifecycle without replacing its result,
    // shortening its timeout, or making the page call the recovery API.
    const sw=navigator.serviceWorker,native=sw.register.bind(sw),trace=[];
    window.__moitInitialActivationTrace=trace;
    const note=(kind,details={})=>{trace.push({kind,at:Date.now(),...details});if(trace.length>100)trace.shift();};
    const watched=new WeakSet();
    const watch=w=>{if(!w||watched.has(w))return;watched.add(w);const record=()=>note('worker-state',{url:w.scriptURL,state:w.state});record();w.addEventListener('statechange',record);};
    const observe=r=>{if(!r)return;watch(r.installing);watch(r.waiting);watch(r.active);r.addEventListener('updatefound',()=>{note('updatefound');watch(r.installing);});};
    sw.register=async(url,options)=>{note('register',{url:new URL(url,location.href).href,ready:document.readyState});try{const r=await native(url,options);note('register-resolved',{active:r.active?.scriptURL||null,installing:r.installing?.scriptURL||null,waiting:r.waiting?.scriptURL||null});observe(r);return r;}catch(e){note('register-rejected',{error:e.name});throw e;}};
    sw.getRegistration().then(observe,()=>{});
    sw.addEventListener('controllerchange',()=>{watch(sw.controller);note('controllerchange',{url:sw.controller?.scriptURL||null,state:sw.controller?.state||null});});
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
   // Keep the same 60-second lifecycle deadline and 1-second handshake.
   // A visible page avoids background scheduling artifacts, but the native
   // registration, actual active worker and runtime protocol must still agree.
   await page.bringToFront();
   const activationSamples=[];let activationProof=null,activationError=null;
   try{
    activationProof=await pollResolved(async()=>{
     const proof=await page.evaluate(async()=>{
      const sw=navigator.serviceWorker,w=sw.controller,reg=await sw.getRegistration();
      const desc=x=>x?{url:x.scriptURL,state:x.state}:null;
      const sample={ready:document.readyState,visibility:document.visibilityState,online:navigator.onLine,controller:desc(w),active:desc(reg?.active),installing:desc(reg?.installing),waiting:desc(reg?.waiting),status:window.MoitUpdate54?.status()?.worker||null,answer:null,reason:''};
      if(!w||w.state!=='activated'||new URL(w.scriptURL).searchParams.get('moit_worker')!=='silent-v6'){sample.reason='controller-not-target-activated';return sample;}
      if(reg?.active?.scriptURL!==w.scriptURL||reg.active.state!=='activated'){sample.reason='registration-not-active';return sample;}
      sample.answer=await new Promise(resolve=>{const ch=new MessageChannel(),finish=v=>{clearTimeout(t);ch.port1.close();resolve(v);},t=setTimeout(()=>finish(null),1000);ch.port1.onmessage=e=>finish(e.data);try{w.postMessage({type:'MOIT_WORKER_ID'},[ch.port2]);}catch(_){finish(null);}});
      const a=sample.answer;
      sample.ok=w===sw.controller&&a?.protocol===6&&a?.worker==='silent-v6'&&a?.assetTimeoutMs===120000;
      sample.reason=sample.ok?'verified':'identity-mismatch-or-timeout';return sample;
     });
     activationSamples.push({at:Date.now(),...proof});return proof.ok?proof:false;
    },'initial activated protocol 6',60000);
    check(!!activationProof?.ok,'initial actual active protocol 6 '+type);
   }catch(e){activationError=String(e);throw e;}
   finally{
    const diagnostic={browser:name,type,expected:next,error:activationError,proof:activationProof,samples:activationSamples,registrations:await page.evaluate(()=>window.__moitInitialActivationTrace||[]).catch(()=>[]),controllerTrace:await page.evaluate(()=>JSON.parse(sessionStorage.getItem('MOIT_TEST_CONTROLLER_TRACE')||'[]')).catch(()=>[]),workerTrace:state.workerTrace||[],assets:state.activationTrace||[],pageErrors,failedRequests:failedRequests.slice(-20)};
    fs.mkdirSync('smart-entry-acceptance',{recursive:true});fs.writeFileSync('smart-entry-acceptance/'+name+'-'+type+'-initial-activation.json',JSON.stringify(diagnostic,null,2));
    console.log(activationError?'INITIAL_ACTIVATION_FAILURE':'INITIAL_ACTIVATION_PASS',name,type,JSON.stringify(activationError?{...diagnostic,samples:activationSamples.slice(-12)}:{proof:activationProof,registrations:diagnostic.registrations,networkCount:diagnostic.assets.length}));
   }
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
    // Prove execution of the stale controller BEFORE allowing automatic
    // recovery. Browser engines may reuse previously downloaded worker script
    // resources; a second HTTP request is not the same as controller recovery.
    // The test gate only delays calls to the real register(), never substitutes
    // a worker, calls the production recovery API, or changes the app's gate.
    state.delayAsset=null;state.legacyCanonical=true;
    const traceStart=Date.now(),traceIndex=(state.workerTrace||[]).length,expectedModernHash=hash(Buffer.from(newWorker)),expectedOldHash=hash(Buffer.from(deployedWorker));
    let oldIdentity=null,modernIdentity=null,proof=null,recoveryError=null;
    const probe=()=>page.evaluate(()=>({status:window.MoitUpdate54?.status(),calls:window.__moitWorkerTest?.calls||[],nonce:window.__moitWorkerTest?.nonce||null,trace:JSON.parse(sessionStorage.getItem('MOIT_TEST_CONTROLLER_TRACE')||'[]')}));
    const identify=(expected,protocol)=>pollResolved(()=>page.evaluate(async({expected,protocol})=>{
      const sw=navigator.serviceWorker,w=sw.controller;if(!w)return false;
      const url=new URL(w.scriptURL),match=expected==='legacy'?!url.search&&url.pathname.endsWith('/sw.js'):url.searchParams.get('moit_worker')==='silent-v6';
      if(!match||w.state!=='activated')return false;
      const reg=await sw.getRegistration();if(reg?.active?.scriptURL!==w.scriptURL)return false;
      const answer=await new Promise(resolve=>{const ch=new MessageChannel(),t=setTimeout(()=>{ch.port1.close();resolve(null)},1000);ch.port1.onmessage=e=>{clearTimeout(t);ch.port1.close();resolve(e.data);};try{w.postMessage({type:'MOIT_WORKER_ID'},[ch.port2]);}catch(_){clearTimeout(t);resolve(null);}});
      if(w!==sw.controller||answer?.protocol!==protocol||answer.worker!=='silent-v'+protocol||protocol===6&&answer.assetTimeoutMs!==120000)return false;
      return {url:w.scriptURL,activeURL:reg.active.scriptURL,state:w.state,...answer};
    },{expected,protocol}),'activated '+expected+' protocol '+protocol,60000,250);
    try{
      const nonce=await page.evaluate(()=>{
        const sw=navigator.serviceWorker,native=sw.register.bind(sw),calls=[];
        let release,held=true;const barrier=new Promise(r=>release=r);
        const nonce=crypto.randomUUID();
        window.__moitWorkerTest={nonce,calls,release:()=>{held=false;release();}};
        sw.register=async(url,options)=>{
          const absolute=new URL(url,location.href),target=absolute.searchParams.get('moit_worker')==='silent-v6';
          const call={url:absolute.href,target,at:Date.now(),held:target&&held};calls.push(call);
          if(call.held)await barrier;
          try{const result=await native(url,options);call.resolved=true;return result;}catch(e){call.error=e.name;throw e;}
        };
        return nonce;
      });
      // This is the sole injected legacy registration. All modern calls come
      // from the application's ordinary lifecycle recovery.
      await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});});
      oldIdentity=await identify('legacy',4);
      check(oldIdentity.protocol===4&&oldIdentity.worker==='silent-v4','actual legacy controller identity observed before recovery');
      await page.waitForFunction(()=>window.__moitWorkerTest.calls.some(x=>x.target&&x.held),null,{timeout:60000,polling:250});
      await page.evaluate(()=>window.__moitWorkerTest.release());
      modernIdentity=await identify('modern',6);
      await page.waitForFunction(()=>window.__moitWorkerTest.calls.some(x=>x.target&&x.held&&x.resolved),null,{timeout:60000,polling:250});
      const live=await probe(),requests=state.workerTrace||[],postFault=requests.slice(traceIndex);
      const oldResponses=requests.filter(x=>x.finished&&x.status===200&&new URL(x.url,origin).pathname==='/sw.js'&&!new URL(x.url,origin).search&&x.sha256===expectedOldHash&&x.revision==='silent-v4');
      const modernResponses=requests.filter(x=>x.finished&&x.status===200&&new URL(x.url,origin).searchParams.get('moit_worker')==='silent-v6');
      const freshModern=postFault.filter(x=>new URL(x.url,origin).searchParams.get('moit_worker')==='silent-v6');
      proof={traceStart,traceIndex,expectedOldHash,expectedModernHash,oldIdentity,modernIdentity,oldResponses:oldResponses.length,modernResponses:modernResponses.length,freshModernRequests:freshModern.length,modernRegistrationCalls:live.calls.filter(x=>x.target),sameDocument:live.nonce===nonce,controllerTrace:live.trace,workerStatus:live.status};
      // Mandatory proof: known exact source bytes served on both script
      // identities in this isolated context, actual v4 and v6 runtime
      // handshakes, automatic real registration, and unchanged document.
      // A new network fetch after the fault is diagnostic, not a browser API
      // contract. Do not substitute a cached URL string for runtime proof.
      check(oldResponses.length>0&&modernResponses.length>0&&modernResponses.every(x=>x.sha256===expectedModernHash&&x.revision==='silent-v6'),'served worker bytes match exact historical and current SHA-256');
      check(proof.sameDocument&&proof.modernRegistrationCalls.some(x=>x.held&&x.resolved)&&modernIdentity.protocol===6&&modernIdentity.state==='activated','actual stale canonical worker recovered via stable protocol URL');
      console.log('WORKER_RECOVERY_PROOF '+name+' '+JSON.stringify(proof));
      check(await meta(page)===slow&&JSON.stringify(await page.evaluate(()=>collectFullFormState()))===JSON.stringify(before),'worker recovery preserves exact current draft without navigation');
      const third='c3c3c3c3c3c3c3c3';state.files=actualBuild(third);state.delayAsset='index.html';state.slowTrace=[];
      await page.waitForFunction(id=>document.querySelector('meta[name="moit-build-id"]')?.content===id,third,{timeout:150000,polling:1000});
      check(state.slowTrace.some(x=>x.event==='finish'&&x.path==='index.html'&&x.worker==='silent-v6'&&x.generation===third&&x.elapsedMs>=9000),'recovered controller verifies a second delayed deployment');
      check(!state.slowTrace.some(x=>x.event==='aborted'&&x.path==='index.html'&&x.worker==='silent-v6'&&x.generation===third&&x.elapsedMs<120000),'second delayed deployment has no premature cancellation');
      await page.waitForFunction(()=>document.getElementById('notesTextarea')?.value==='مسودة ميدانية غير مرسلة — تحديث تلقائي',null,{timeout:30000});
      check(JSON.stringify(await page.evaluate(()=>collectFullFormState()))===JSON.stringify(before),'second slow deployment preserves exact draft after stale-controller recovery');
    }catch(e){recoveryError=String(e);console.error('WORKER_RECOVERY_FAILURE '+name+' '+JSON.stringify({error:recoveryError,oldIdentity,modernIdentity,proof,probe:await probe().catch(()=>null),workerTrace:state.workerTrace}));throw e;}
    finally{
      await page.evaluate(()=>window.__moitWorkerTest?.release()).catch(()=>{});
      fs.mkdirSync('smart-entry-acceptance',{recursive:true});
      fs.writeFileSync('smart-entry-acceptance/'+name+'-worker-recovery.json',JSON.stringify({proof,error:recoveryError,oldIdentity,modernIdentity,workerTrace:state.workerTrace,network:state.slowTrace,probe:await probe().catch(()=>null)},null,2));
      state.legacyCanonical=false;state.delayAsset=null;
    }
   }
  }finally{await c.close();}
 }
 }catch(e){failures.push({browser:name+' real UI',error:String(e).slice(0,1500)});console.error(name+' real UI',e)}finally{if(browser)await browser.close();}
}
// Reproduce a genuinely installed-but-waiting worker on both engines.
// This isolated fault fixture suppresses ONLY the install-time skipWaiting;
// the actual candidate message handler and page updater must recover it.
// Existing exact-production browser scenarios remain separate and unchanged.
async function waitingActivationFault(name,engine,origin,iteration=1){
 let browser,c,next,old,proof=null,error=null;const candidate='1212121212121212',negative=iteration===1;
 const check=(v,label)=>{assert.ok(v,name+' waiting '+iteration+': '+label);checks.push(name+' waiting '+iteration+': '+label);console.log('PASS '+name+' waiting '+iteration+' '+label);};
 const identity=page=>page.evaluate(()=>new Promise(resolve=>{
  const w=navigator.serviceWorker.controller;if(!w)return resolve(null);
  const ch=new MessageChannel(),t=setTimeout(()=>{ch.port1.close();resolve(null)},1000);
  ch.port1.onmessage=e=>{clearTimeout(t);ch.port1.close();resolve(e.data)};
  w.postMessage({type:'MOIT_WORKER_ID'},[ch.port2]);
 }));
 try{
  // The original v54.4.1 worker is fixed to its own CACHE and cannot stage
  // newer HTML on navigation. Use the exact deployed v56.5 protocol-4
  // worker/updater for this handoff scenario, with synthetic forms only.
  const incumbent=build(OLD);
  incumbent['sw.js']=Buffer.from(deployedWorker);
  incumbent['auto-update-v54.js']=Buffer.from(deployedUpdater);
  incumbent['moit-build.json']=Buffer.from(JSON.stringify({id:OLD,files:Object.fromEntries(core.map(p=>[p,hash(incumbent[p])]))}));
  state={files:incumbent,corrupt:null,posts:0,activationTrace:[],legacyCanonical:true};
  browser=await engine.launch({headless:true});c=await browser.newContext();
  old=await c.newPage();await old.goto(origin+'/index.html');await old.evaluate(()=>navigator.serviceWorker.ready);await old.reload();
  await pollResolved(()=>old.evaluate(async()=>{
   const w=navigator.serviceWorker.controller,r=await navigator.serviceWorker.getRegistration();
   return !!w&&w.state==='activated'&&r?.active===w&&!new URL(w.scriptURL).searchParams.has('moit_worker');
  }),'incumbent canonical active',25000);
  const before=await identity(old);
  check(before?.worker==='silent-v4'&&before.protocol===4,'exact deployed protocol-4 incumbent controls old page');
  assert.equal(await old.locator('meta[name="moit-build-id"]').getAttribute('content'),OLD);
  await old.locator('#draft').fill('preserved waiting fixture');
  await old.evaluate(()=>{sessionStorage.setItem('handoff-fixture','keep');window.__waitingDocumentSentinel='old-document';});
  state.files=build(candidate);
  const source=state.files['sw.js'].toString(),needle=" await self.skipWaiting();\n})()));\nself.addEventListener('activate'";
  assert.equal(source.split(needle).length,2,'isolated install fault anchor');
  state.files['sw.js']=Buffer.from(source.replace(needle," /* fixture: suppress only initial activation request */\n})()));\nself.addEventListener('activate'"));
  // Keep the canonical endpoint on exact v4. The incumbent stages the new
  // document but cannot itself install the faulted target via canonical URL.
  // The page alone registers the stable v6 URL and requests activation.
  next=await c.newPage();
  await next.addInitScript(({negative})=>{
   const native=ServiceWorker.prototype.postMessage;
   const trace=window.__moitWaitingTrace={blocked:negative,messages:[]};
   ServiceWorker.prototype.postMessage=function(message,transfer){
    if(message?.type==='MOIT_VERIFIED_ACTIVATION_V6'){
     const entry={at:Date.now(),url:this.scriptURL,state:this.state,controller:navigator.serviceWorker.controller?.scriptURL||null,protocol:message.protocol,worker:message.worker,ports:Array.isArray(transfer)?transfer.length:0,blocked:trace.blocked};
     trace.messages.push(entry);
     if(trace.blocked)return;
    }
    return native.apply(this,arguments);
   };
  },{negative});
  const response=await next.goto(origin+'/ops.html',{waitUntil:'load',timeout:25000});
  check(response?.fromServiceWorker()&&await next.locator('meta[name="moit-build-id"]').getAttribute('content')===candidate,'incumbent served candidate HTML through native SW navigation');
  // Negative control: suppress only handoff delivery, not the updater, native
  // registration or controller. The target must remain installed and waiting.
  if(negative){
   await pollResolved(()=>next.evaluate(async()=>{
    const r=await navigator.serviceWorker.getRegistration(),t=window.__moitWaitingTrace;
    return t.messages.some(x=>x.blocked)&&r?.waiting?.state==='installed'&&new URL(r.waiting.scriptURL).searchParams.get('moit_worker')==='silent-v6'&&navigator.serviceWorker.controller===r.active&&!new URL(r.active.scriptURL).searchParams.has('moit_worker');
   }),'negative handoff remains waiting',25000);
   await pause(1000);
   const stillWaiting=await next.evaluate(async()=>{
    const r=await navigator.serviceWorker.getRegistration();
    return r?.waiting?.state==='installed'&&navigator.serviceWorker.controller===r.active&&!new URL(r.active.scriptURL).searchParams.has('moit_worker');
   });
   check(stillWaiting,'disabled delivery cannot activate target or replace incumbent');
   // Restore normal delivery only; no manual postMessage, skipWaiting, update
   // or reload. The production updater must recover through its own retry.
   await next.evaluate(()=>{window.__moitWaitingTrace.blocked=false;});
  }
  proof=await pollResolved(()=>next.evaluate(async()=>{
   const w=navigator.serviceWorker.controller,r=await navigator.serviceWorker.getRegistration(),d=window.MoitUpdate54?.status().worker,t=window.__moitWaitingTrace;
   if(!w||w.state!=='activated'||new URL(w.scriptURL).searchParams.get('moit_worker')!=='silent-v6'||r?.active!==w||!(d?.activationAttempts>0))return false;
   const delivered=t.messages.filter(x=>!x.blocked);
   if(!delivered.some(x=>x.state==='installed'&&new URL(x.url).searchParams.get('moit_worker')==='silent-v6'&&x.controller&&!new URL(x.controller).searchParams.has('moit_worker')&&x.protocol===6&&x.worker==='silent-v6'&&x.ports===1))return false;
   const identity=await new Promise(resolve=>{const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();resolve(null)},1000);ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();resolve(e.data)};w.postMessage({type:'MOIT_WORKER_ID'},[ch.port2]);});
   return w===navigator.serviceWorker.controller&&identity?.protocol===6&&identity.worker==='silent-v6'&&identity.assetTimeoutMs===120000&&identity.manifestTimeoutMs===15000?{attempts:d.activationAttempts,identity,messages:t.messages,controller:w.scriptURL}:false;
  }),'forced waiting recovery',60000);
  check(!!proof,'real installed target recovered by updater handoff with active controller and strict identity');
  const manifest=JSON.parse(state.files['moit-build.json'].toString());
  const bytesVerified=await next.evaluate(async m=>{
   const c=await caches.open('moit-aden-gh-'+m.id);
   for(const [p,expected] of Object.entries(m.files)){
    const response=await c.match(new URL(p,location.origin+'/').href);if(!response)return false;
    const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
    if(actual!==expected)return false;
   }return true;
  },manifest);
  check(bytesVerified,'all installed generation bytes match candidate manifest');
  assert.equal(await old.locator('#draft').inputValue(),'preserved waiting fixture');
  assert.equal(await old.evaluate(()=>sessionStorage.getItem('handoff-fixture')),'keep');
  assert.equal(await old.evaluate(()=>window.__waitingDocumentSentinel),'old-document');
  assert.equal(await old.locator('meta[name="moit-build-id"]').getAttribute('content'),OLD);
  check(true,'old document, draft and session preserved without reload');
 }catch(e){error=String(e);failures.push({browser:name+' waiting fault '+iteration,error});console.error('WAITING_FAULT_FAILURE',name,iteration,e);}
 finally{
  const pageTrace=next?await next.evaluate(()=>({trace:window.__moitWaitingTrace,status:window.MoitUpdate54?.status(),build:document.querySelector('meta[name="moit-build-id"]')?.content})).catch(()=>null):null;
  fs.mkdirSync('district-transport-acceptance',{recursive:true});
  fs.writeFileSync('district-transport-acceptance/'+name+'-waiting-'+iteration+'.json',JSON.stringify({sourceSha:process.env.GITHUB_SHA||null,iteration,negative,error,proof,pageTrace,workerTrace:state?.workerTrace,activationTrace:state?.activationTrace},null,2));
  if(c)await c.close();if(browser)await browser.close();
 }
}

// Real primary cutover + SW handoff while a newer input is accepted during
// the release-ready event. This is a partial S08 subcase, not S08 certification.
async function primaryUpdate(name,engine,origin){
 let browser,c,page,initial=null,after=null,error=null;const check=(v,label)=>{assert.ok(v,name+': '+label);checks.push(name+': '+label);console.log('PASS '+name+' '+label)};
 const first='e1e1e1e1e1e1e1e1',next='e2e2e2e2e2e2e2e2',latest='تعديل أحدث عند التحديث التلقائي';
 try{
  state={files:actualBuild(first),corrupt:null,posts:0,workerTrace:[]};
  browser=await engine.launch({headless:true});c=await browser.newContext({viewport:{width:390,height:844}});
  await c.addInitScript(()=>{
   try{Object.defineProperty(navigator,'connection',{configurable:true,value:{effectiveType:'4g',downlink:10,saveData:false}})}catch(_){}
   const append=(kind,detail={})=>{try{const k='MOIT_TEST_PRIMARY_TIMELINE',rows=JSON.parse(sessionStorage.getItem(k)||'[]');rows.push({kind,at:Date.now(),...detail});sessionStorage.setItem(k,JSON.stringify(rows.slice(-100)));}catch(_){}};
   navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='MOIT_RELEASE_READY')append('release-broadcast',{id:e.data.id,marker:sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')});});
   window.addEventListener('beforeunload',()=>append('beforeunload',{inert:!!document.body?.inert,head:window.MoitV3Primary?.head(),status:window.MoitV3Primary?.info(),notes:document.getElementById('notesTextarea')?.value,marker:sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')}));

  });
  await c.route('**/*',route=>{const q=route.request(),u=new URL(q.url());return q.method()==='GET'&&u.origin===origin?route.continue():route.abort();});
  page=await c.newPage();await page.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&typeof districtReportReviewSave==='function'&&!!navigator.serviceWorker.controller&&navigator.serviceWorker.controller.scriptURL.includes('moit_worker=silent-v6')&&moitQueueLoaded&&!window.__moitOutboxCorrupt&&!moitQueueLockPending&&!moitQueueLease,null,{timeout:60000});
  await page.bringToFront();
  initial=await page.evaluate(async()=>{
   const dir=document.getElementById('directorateSelect'),date=document.getElementById('visitDateInput');dir.value='المعلا';date.value='2026-12-14';dir._moitPreviousScope=dir.value;date._moitPreviousScope=date.value;dir.dispatchEvent(new Event('change',{bubbles:true}));
   document.getElementById('notesTextarea').value='مسودة IndexedDB قبل التحديث';document.querySelector('.price-input').value='1234.50';
   const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const g=canvas.getContext('2d');g.fillStyle='#087f79';g.fillRect(0,0,64,64);
   const row=document.querySelector('#logTbody tr');row._evidenceOwner=MoitReportIntegrity.scope(dir.value,date.value);row.querySelector('.log-firm').value='منشأة اصطناعية';row.querySelector('.log-type').value='مخالفة اصطناعية';row._photos=[canvas.toDataURL('image/jpeg',.65)];
   if(!await districtReportReviewSave())throw Error('PRIMARY_UPDATE_INITIAL_SAVE');const st=collectFullFormState(),head=MoitV3Primary.head();
   if(!MoitV3Primary.isCurrentDurable(st)||!head)throw Error('PRIMARY_UPDATE_INITIAL_NOT_DURABLE');
   return {state:st,head,tab:MoitV3Primary.info().tabId};
  });
  await page.waitForFunction(()=>window.MoitUpdate54?.status().reason==='CURRENT',null,{timeout:60000});
  await page.evaluate(({next,latest})=>{
   const real=window.moitPrepareMandatoryUpdate;let injected=false;
   window.moitPrepareMandatoryUpdate=function(remote){
    if(remote!==next)return real.apply(this,arguments);
    if(!injected){
     injected=true;
     const notes=document.getElementById('notesTextarea');notes.value=latest;notes.dispatchEvent(new Event('input',{bubbles:true}));
    }
    const status=MoitV3Primary.info(),head=MoitV3Primary.head(),allowed=real.apply(this,arguments);
    const k='MOIT_TEST_PRIMARY_UPDATE',rows=JSON.parse(sessionStorage.getItem(k)||'[]');rows.push({at:Date.now(),status,head,allowed,notes:document.getElementById('notesTextarea').value,marker:sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')});sessionStorage.setItem(k,JSON.stringify(rows));
    return allowed;
   };
  },{next,latest});
  state.files=actualBuild(next);state.delayAsset='index.html';state.slowTrace=[];
  await page.waitForFunction(id=>document.querySelector('meta[name="moit-build-id"]')?.content===id,next,{timeout:150000,polling:1000});
  await page.waitForFunction(notes=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.getElementById('notesTextarea')?.value===notes&&MoitV3Primary.isCurrentDurable(collectFullFormState()),latest,{timeout:30000});
  after=await page.evaluate(()=>({state:collectFullFormState(),head:MoitV3Primary.head(),tab:MoitV3Primary.info().tabId,gates:JSON.parse(sessionStorage.getItem('MOIT_TEST_PRIMARY_UPDATE')||'[]'),timeline:JSON.parse(sessionStorage.getItem('MOIT_TEST_PRIMARY_TIMELINE')||'[]'),handoff:JSON.parse(sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')||'null'),legacy:MoitV3Primary.legacySources(),query:location.search}));
  const rejected=after.gates[0],approved=after.gates.filter(x=>x.allowed===true);
  check(rejected?.allowed===false&&rejected.status?.dirty===true&&rejected.status.confirmed===false&&rejected.notes===latest&&!rejected.marker,'actual primary update decision refuses newer unconfirmed input before reload marker');
  check(approved.length>0&&approved.every(x=>x.status.confirmed===true&&!x.status.dirty&&!x.status.pending&&x.head.generation>initial.head.generation&&x.notes===latest),'every actual approval binds newest durable generation');
  check(after.handoff?.from===first&&after.handoff.to===next&&after.query.includes('v3Primary=1'),'primary real SW navigation occurred automatically');
  check(after.tab===initial.tab&&after.head.generation>initial.head.generation&&JSON.stringify(after.state)===JSON.stringify({...initial.state,notes:latest}),'primary real SW update restores newest exact report, photo and stable tab');
  check(after.handoff.primaryHead?.headId===after.head.headId&&after.handoff.primaryHead.generation===after.head.generation&&after.handoff.primaryHead.revision===after.head.revision&&after.handoff.primaryHead.scope===after.head.scope&&after.handoff.primaryRestored?.headId===after.head.headId&&after.handoff.primaryRestored.generation===after.head.generation,'reloaded head matches generation-bound navigation ticket');
  check(after.timeline.some(x=>x.kind==='beforeunload'&&x.inert&&x.notes===latest&&x.status?.confirmed&&x.head?.generation===after.head.generation),'actual pre-navigation interaction lock and latest durable head observed');
  check(after.legacy.length===0,'primary real SW update does not recreate legacy report snapshots');
  check(state.slowTrace.some(x=>x.event==='finish'&&x.path==='index.html'&&x.worker==='silent-v6'&&x.generation===next&&x.elapsedMs>=9000),'primary update used actual delayed verified body');
 }catch(e){error=String(e);failures.push({browser:name+' primary real update',error:error.slice(0,1500)});console.error('PRIMARY_REAL_UPDATE_FAILURE '+name+' '+JSON.stringify({error,status:await page?.evaluate(()=>({primary:window.MoitV3Primary?.info(),update:window.MoitUpdate54?.status(),build:document.querySelector('meta[name="moit-build-id"]')?.content,gate:sessionStorage.getItem('MOIT_TEST_PRIMARY_UPDATE'),timeline:sessionStorage.getItem('MOIT_TEST_PRIMARY_TIMELINE'),handoff:sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1'),notes:document.getElementById('notesTextarea')?.value,head:window.MoitV3Primary?.head()})).catch(()=>null),network:state?.slowTrace}));}
 finally{
  fs.mkdirSync('smart-entry-acceptance',{recursive:true});
  // Synthetic-only test data; retain exact evidence for failures too.
  fs.writeFileSync('smart-entry-acceptance/'+name+'-primary-real-update.json',JSON.stringify({error,initial,after,network:state?.slowTrace,workerTrace:state?.workerTrace},null,2));
  if(c)await c.close();if(browser)await browser.close();
 }
}
(async()=>{let probes=0;assert.deepEqual(await pollResolved(async()=>++probes<3?false:{ok:true},'negative polling proof',1000,1),{ok:true});assert.equal(probes,3);await assert.rejects(pollResolved(async()=>false,'persistent false',30,5),/POLL_TIMEOUT/);console.log('PASS resolved polling negative proof');await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://localhost:'+server.address().port;try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){await run(name,engine,origin);await actualUpgrade(name,engine,origin);for(let iteration=1;iteration<=3;iteration++)await waitingActivationFault(name,engine,origin,iteration);await primaryUpdate(name,engine,origin)}}finally{await new Promise(r=>server.close(r))}console.log(JSON.stringify({passed:checks.length,checks,failed:failures.length,failures,scope:'real browser Service Worker and synthetic forms/API; not authenticated production workflows',realGeminiCalls:0},null,2));if(failures.length)process.exitCode=1})().catch(e=>{console.error(e);process.exitCode=1});
