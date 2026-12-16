'use strict';
// G0 diagnostic on the actual connected build. PASS means the reference defect
// was reproduced, never that the new acceptance criterion is satisfied.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),{chromium,firefox}=require('playwright');
const dir=path.resolve(process.argv[2]||'connected-unpacked/v3-connected-field'),origin='http://127.0.0.1:8765',out='v33-g0-evidence';
const A='صيرة (كريتر)',B='التواهي',idA='V33_TEST_SHOWROOM_A',idB='V33_TEST_SHOWROOM_B',oldName='معرض اختبار أ',newName='معرض اختبار أ معدل';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
fs.mkdirSync(out,{recursive:true});
const sourceSha=fs.readFileSync(path.join(dir,'SOURCE_SHA.txt'),'utf8').trim();
assert.equal(sourceSha,process.env.GITHUB_SHA||sourceSha,'package SHA differs');
const server=cp.spawn('python3',['START_FIELD.py','--no-browser'],{cwd:dir,stdio:['ignore','ignore','pipe']});
let serverErrors='';server.stderr.on('data',d=>{serverErrors+=d.toString().slice(0,1000)});
async function ready(){for(let i=0;i<80;i++){try{const r=await fetch(origin+'/__moit_field_health');if(r.ok&&(await r.json()).mode==='connected-field-v3')return;}catch{}await delay(100);}throw Error('local verified package did not start');}
async function qualify(browserName,engine){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'moit-v33-g0-'));
 const evidence={sourceSha,browser:browserName,mode:'actual connected package; synthetic cloud; persistent profile; SW blocked only for scoped baseline reproduction',cases:[],requests:[],pageErrors:[],successfulPublicReads:0};
 let ctx,p,unreachable=false,renamed=false;
 const trace=[],pending=new Map();
 function traceEvent(kind,request){
  let u;try{u=new URL(request.url());}catch{return;}
  // Only origin class, pathname for local static assets and resource type.
  // Never record query strings, cloud addresses, headers, payloads or tokens.
  const local=u.origin===origin;
  const value={kind,origin:local?'loopback':'external-blocked',path:local?u.pathname:'',type:request.resourceType()};
  if(kind==='start')pending.set(request,value);else pending.delete(request);
  trace.push(value);if(trace.length>160)trace.shift();
 }
 async function navigateFresh(reload){
  const nonce='g0-doc-'+Date.now()+'-'+Math.random();
  if(reload){
   evidence.reloadDurable=await p.evaluate(async n=>{
    window.__v33ReferenceOldDocument=n;
    const ok=await MoitV3Primary.flushCurrent();
    return !!ok&&MoitV3Primary.isCurrentDurable(collectFullFormState());
   },nonce);
   assert.equal(evidence.reloadDurable,true,'durable scope before reload');
  }
  const started=Date.now();
  // Commit proves a new navigation. DOMContentLoaded and the actual app
  // boot gate prove the editor is initialized; unrelated image/font load
  // completion is not the OR01 offline registry criterion.
  const response=reload?await p.reload({waitUntil:'commit',timeout:30000}):await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'commit',timeout:30000});
  assert(response&&response.ok(),'reference document HTTP failed');
  await p.waitForLoadState('domcontentloaded',{timeout:30000});
  await boot();
  if(reload)assert.equal(await p.evaluate(n=>window.__v33ReferenceOldDocument===n,nonce),false,'reload reused old document');
  const details=await p.evaluate(()=>({readyState:document.readyState,navigationType:performance.getEntriesByType('navigation')[0]?.type,online:navigator.onLine,primary:!!window.MoitV3Primary,priceInputs:document.querySelectorAll('.price-input').length}));
  // Firefox's navigation timing type may report "navigate" for a Playwright
  // reload; prove the main-frame document request and distinct document instead.
  const request=response.request();
  assert(request.isNavigationRequest(),'expected document navigation request');
  assert.equal(request.frame(),p.mainFrame(),'expected main-frame navigation');
  assert.equal(new URL(response.url()).pathname,'/index.html','wrong document response');
  (evidence.navigations??=[]).push({reload,mainFrameDocumentRequest:true,documentReplaced:reload,elapsedMs:Date.now()-started,...details});
  if(reload)assert(['reload','navigate'].includes(details.navigationType),'unexpected navigation type '+details.navigationType);
 }
 const record=(id,expected,observed,reproduced)=>{evidence.cases.push({id,expected,observed,referenceDefectReproduced:reproduced});if(reproduced)assert.notDeepEqual(observed,expected,id+' reference defect not reproduced');else assert.deepEqual(observed,expected,id);};
 async function launch(){
  ctx=await engine.launchPersistentContext(profile,{headless:true,serviceWorkers:'block',viewport:{width:1366,height:900}});
  await ctx.route('**/*',async route=>{
   const q=route.request(),u=new URL(q.url());
   // No browser request reaches the cloud gateway, nor any third-party origin.
   if(q.method()==='GET'&&u.origin===origin)return route.continue();
   if(q.method()!=='POST'||u.href!==origin+'/__moit_field_cloud')return route.abort();
   const b=q.postDataJSON(),scope=b.directorate; evidence.requests.push({action:b.action,scope:[A,B].includes(scope)?scope:'other',authenticated:!!b.sessionToken,unreachable});
   if(b.action==='agent_registry_choices_v3'){
    assert.deepEqual(Object.keys(b).sort(),['action','directorate']);
    if(unreachable)return route.abort('failed');
    if(![A,B].includes(scope))return route.fulfill({status:200,json:{status:'success',enabled:true,contract:'agent-choices-v3',rows:[]}});
    evidence.successfulPublicReads++;
    return route.fulfill({status:200,json:{status:'success',enabled:true,contract:'agent-choices-v3-business',rows:[{agentId:scope===A?idA:idB,directorate:scope,name:scope===A?(renamed?newName:oldName):'معرض اختبار ب',revision:renamed?2:1,status:'ACTIVE',type:'showroom',addr:'عنوان اصطناعي',phone:'770000001'}]}});
   }
   if(b.action==='read_data')return route.fulfill({status:200,json:{status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(b.days),truncated:false},reports:[],evidenceRows:[]}});
   return route.fulfill({status:200,json:{status:'error',code:'FIXTURE_READ_ONLY'}});
  });
  p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>evidence.pageErrors.push(String(e)));p.on('dialog',d=>{
   (evidence.dialogTypes??=[]).push(d.type());
   // Dismissing a beforeunload prompt cancels a user-requested reload.
   // Only confirm navigation after verified persistence. Other prompts stay denied.
   return d.type()==='beforeunload'&&evidence.reloadDurable===true?d.accept():d.dismiss();
  });
  p.on('request',q=>traceEvent('start',q));p.on('requestfinished',q=>traceEvent('finish',q));p.on('requestfailed',q=>traceEvent('failed',q));
  await navigateFresh(false);
 }
 async function boot(){await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);}
 async function select(scope){await p.evaluate(d=>{const el=document.getElementById('directorateSelect');el.value=d; if(el.value!==d)throw Error('SCOPE_NOT_FOUND');el._moitPreviousScope=d;el.dispatchEvent(new Event('change',{bubbles:true}));},scope);await p.evaluate(()=>refreshCentralGasAgents(false,true));}
 async function ids(){return p.evaluate(()=>getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).filter(a=>String(a.agentId||'').startsWith('V33_TEST_')).map(a=>a.agentId));}
 async function waitId(id){await p.waitForFunction(id=>getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).some(a=>a.agentId===id),id);}
 async function form(){return p.evaluate(()=>Array.from(document.querySelectorAll('#gasTbody tr'),tr=>({agent:tr.querySelector('.gas-agent').value,qty:tr.querySelector('.gas-qty').value,notes:tr.querySelector('.gas-notes').value,loc:tr.querySelector('.gas-loc').value,phone:tr.querySelector('.gas-phone').value,status:tr.querySelector('.gas-status').value,agentId:tr._gasSnapshot?.agentId??null})));}
 try{
  await launch();await select(A);await waitId(idA);record('initial-sync-A',[idA],await ids(),false);
  await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);await p.evaluate(()=>refreshCentralGasAgents(false,true));record('same-page-offline',[idA],await ids(),false);
  await ctx.setOffline(false);await select(B);await waitId(idB);record('initial-sync-B',[idB],await ids(),false);
  await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);await select(A);
  record('A-B-offline-A',[idA],await ids(),true);assert.deepEqual(await ids(),[],'reference must lose only fixture identities; no cross-scope fixture');
  await ctx.setOffline(false);await select(A);await waitId(idA);
  // On Windows the local server remains available during Internet loss. Abort
  // all cloud reads while allowing the same-origin package to boot.
  unreachable=true;const successBefore=evidence.successfulPublicReads;
  await p.waitForFunction(()=>navigator.onLine===true);await navigateFresh(true);await select(A);
  record('reload-cloud-unreachable',[idA],await ids(),true);assert.deepEqual(await ids(),[]);
  await ctx.close();ctx=null;await launch();await select(A);
  record('closed-browser-reopened-same-profile',[idA],await ids(),true);assert.deepEqual(await ids(),[]);
  assert.equal(evidence.successfulPublicReads,successBefore,'no successful cloud read during reload/reopen');
  unreachable=false;await select(A);await waitId(idA);
  await p.evaluate(()=>{document.getElementById('gasTbody').replaceChildren();appendGasRow(null,{qty:'0',notes:'ملاحظة اصطناعية محمية'});const tr=document.querySelector('#gasTbody tr');tr.querySelector('.gas-qty').value='0';tr.querySelector('.gas-notes').value='ملاحظة اصطناعية محمية';});
  const protectedRow=(await form())[0];assert.equal(protectedRow.agent,'');assert.equal(protectedRow.qty,'0');
  await p.evaluate(()=>document.getElementById('addShowroomGasRowBtn').click());
  const inserted=await form();record('nameless-explicit-zero-and-note-preserved',protectedRow,inserted[0],true);
  assert.equal(inserted[0].agent,oldName);assert.equal(inserted[0].qty,'');assert.equal(inserted[0].notes,'بيع مباشر');
  record('inserted-showroom-agentId',idA,inserted[0].agentId,true);assert.equal(inserted[0].agentId,null);
  await p.evaluate(({idA,oldName})=>{document.getElementById('gasTbody').replaceChildren();appendGasRow(null,{agent:oldName,agentId:idA,agentRevision:1,qty:'123',status:'معرض الشركة'});},{idA,oldName});
  assert.equal((await form())[0].agentId,idA);renamed=true;await p.evaluate(()=>refreshCentralGasAgents(false,true));
  await p.waitForFunction(n=>getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).some(a=>a.name===n),newName);
  await p.evaluate(()=>document.getElementById('addShowroomGasRowBtn').click());
  const afterRename=await form();record('rename-stable-id-no-duplicate',1,afterRename.length,true);assert.equal(afterRename.length,2);
  assert.equal(afterRename[0].qty,'123');assert.equal(afterRename[0].agentId,idA);
  // Measure the original actual DOM and handlers after availability of
  // synthetic projected data. No network latency in these component numbers.
  // No cold IDB baseline exists in this generation; the missing cache is
  // explicitly measured by the reference defect tests above.
  evidence.performance=await p.evaluate(()=>{
   const scope=document.getElementById('directorateSelect').value;
   const tbody=document.getElementById('gasTbody'),button=document.getElementById('addShowroomGasRowBtn');
   const original=v54DirRegistry,originalState=v3RegistryState;
   const stats=xs=>{const s=[...xs].sort((a,b)=>a-b);return {p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1],max:s[s.length-1],samples:s.length};};
   const registry=(size,showrooms)=>({dir:scope,token:'',enabled:true,contract:'gas-agent-v2',readAt:Date.now(),rows:Array.from({length:size},(_,i)=>({directorate:scope,agentId:'PERF_'+i,revision:1,name:'وكيل اختبار '+i,addr:'عنوان اختبار',phone:'770000001',status:'ACTIVE',type:i<showrooms?'showroom':'agent'}))});
   const result={scope:'baseline actual district UI; synthetic scoped registry; network excluded; one browser process',registry:[],showrooms:[],quantity:[],coldOffline:'NO_CACHE_BY_DESIGN'};
   try{
    tbody.replaceChildren();appendGasRow(null);
    for(const size of [30,100,422,1000]){
     const times=[];
     for(let i=0;i<30;i++){
      const r=registry(size,0),start=performance.now();v54DirRegistry=r;v3RegistryState='FRESH';refreshGasAgentsDatalist();
      times.push(performance.now()-start);
      if(document.getElementById('gasDirAgentsDatalist').options.length!==size)throw Error('BASELINE_REGISTRY_COUNT');
     }
     result.registry.push({size,renderMs:stats(times)});
    }
    for(const existing of [0,100,500])for(const count of [1,10,30]){
     const times=[],observed=[];
     for(let cycle=0;cycle<3;cycle++){
      tbody.replaceChildren();for(let i=0;i<existing;i++)appendGasRow(null,{agent:'صف اصطناعي '+i,qty:'1'});
      v54DirRegistry=registry(count,count);v3RegistryState='FRESH';refreshGasAgentsDatalist();
      const start=performance.now();button.click();times.push(performance.now()-start);
      observed.push({rows:tbody.children.length,exceedsServerLimit:tbody.children.length>500});
     }
     result.showrooms.push({existing,count,insertAndSummarizeMs:stats(times),observed});
    }
    for(const size of [30,100,500]){
     tbody.replaceChildren();for(let i=0;i<size;i++)appendGasRow(null,{agent:'صف اصطناعي '+i,qty:'1'});
     const q=tbody.querySelector('.gas-qty'),times=[];
     for(let i=0;i<30;i++){const start=performance.now();q.value=String(i+1);q.dispatchEvent(new Event('input',{bubbles:true}));times.push(performance.now()-start);}
     result.quantity.push({size,updateAndSummarizeMs:stats(times)});
    }
    return result;
   }finally{tbody.replaceChildren();appendGasRow(null);v54DirRegistry=original;v3RegistryState=originalState;refreshGasAgentsDatalist();}
  });
  console.log('G0_REFERENCE_PERFORMANCE '+browserName+' '+JSON.stringify(evidence.performance));
  // V18 is a requested addition. Verify reference behavior in its real form:
  // legacy known counters survive, the unknown counter has no field and
  // disappears on roundtrip, while detailed free text remains independent.
  const unknownViolation=await p.evaluate(()=>{
   const name='عدم وجود سجل تجاري',before=collectFullFormState();
   const fixture={...before,violations:{v1:'2',v18:'3'},logRows:[{firm:'منشأة اصطناعية',type:name,proc:'محضر ضبط',status:'قيد المتابعة',photos:[]}]};
   applyFullFormState(fixture,{primaryLocal:true});
   const after=collectFullFormState();
   return {catalogCount:VIOLATIONS_LIST.length,knownCounter:after.violations.v1,hasUnknownCounter:Object.prototype.hasOwnProperty.call(after.violations,'v18'),hasCounterElement:!!document.querySelector('[data-viol-id="v18"]'),hasQuickOption:[...document.getElementById('moit567QuickViolationType').options].some(x=>x.value==='v18'),detailPreserved:after.logRows.some(x=>x.firm==='منشأة اصطناعية'&&x.type===name)};
  });
  assert.equal(unknownViolation.catalogCount,17);
  assert.equal(unknownViolation.knownCounter,'2');
  assert.equal(unknownViolation.hasUnknownCounter,false);
  assert.equal(unknownViolation.hasCounterElement,false);
  assert.equal(unknownViolation.hasQuickOption,false);
  assert.equal(unknownViolation.detailPreserved,true);
  evidence.requestedViolationBaseline=unknownViolation;
  console.log('G0_UNKNOWN_VIOLATION_BASELINE '+browserName+' '+JSON.stringify(unknownViolation));

    assert.deepEqual(evidence.pageErrors,[]);evidence.referenceReproduction='PASS';
  console.log('G0_REFERENCE_REPRODUCED '+browserName+' '+JSON.stringify(evidence.cases));
 }catch(e){evidence.referenceReproduction='FAIL';evidence.error=String(e);evidence.navigationTrace=trace;evidence.pendingRequests=[...pending.values()];if(p&&!p.isClosed()){try{evidence.pageState=await p.evaluate(()=>({readyState:document.readyState,primary:!!window.MoitV3Primary,mainInert:document.querySelector('main')?.inert,priceInputs:document.querySelectorAll('.price-input').length,online:navigator.onLine}));}catch{}}throw e;}
 finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true});fs.writeFileSync(path.join(out,browserName+'.json'),JSON.stringify(evidence,null,2));}
}
(async()=>{try{await ready();const failures=[];for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){try{await qualify(name,engine);}catch(e){failures.push(name+': '+String(e));}}assert.deepEqual(failures,[]);}finally{server.kill();if(serverErrors)fs.writeFileSync(path.join(out,'server-diagnostic.txt'),serverErrors);}})().catch(e=>{console.error(e);process.exitCode=1;});
