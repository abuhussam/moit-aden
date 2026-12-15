'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),{chromium,firefox}=require('playwright');
const dir=process.argv[2],origin='http://127.0.0.1:8765';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// This is the actual storage contract, not an arbitrary wait for one transient label.
// A restored head MUST be confirmed DURABLE; fresh empty startup can be READY.
function startupVerdict(info,inert,restored){
 if(!info)return 'pending';
 if(info.error||['BLOCKED','ERROR'].includes(info.phase)||info.authoritative==='NONE')return 'failed';
 if(inert||info.pending||info.dirty)return 'pending';
 if(info.phase==='DURABLE'&&info.confirmed&&info.headGeneration>0&&info.authoritative==='INDEXEDDB_CANDIDATE')return 'ready';
 if(!restored&&info.phase==='READY'&&!info.confirmed&&info.authoritative==='INDEXEDDB_CANDIDATE')return 'ready';
 return 'pending';
}
const base={phase:'READY',error:'',pending:0,dirty:false,confirmed:false,headGeneration:0,authoritative:'INDEXEDDB_CANDIDATE'};
assert.equal(startupVerdict(base,false,false),'ready');
assert.equal(startupVerdict(base,false,true),'pending');
assert.equal(startupVerdict({...base,phase:'DURABLE',confirmed:true,headGeneration:3},false,true),'ready');
assert.equal(startupVerdict({...base,phase:'DURABLE',confirmed:false,headGeneration:3},false,true),'pending');
assert.equal(startupVerdict({...base,phase:'BLOCKED',error:'ReferenceError'},false,false),'failed');
assert.equal(startupVerdict({...base,phase:'DIRTY',dirty:true},false,false),'pending');
assert.equal(startupVerdict(base,true,false),'pending');
console.log('PASS startup contract: empty READY, restored confirmed DURABLE, blocked/error rejected, dirty/inert rejected');
// The test process imports the exact packaged HTTP server. Replace only its upstream
// transport in memory so even a service-worker-owned POST cannot reach production.
const fixture=String.raw`
import json,sys,importlib.util
spec=importlib.util.spec_from_file_location("field_server","START_FIELD.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def fixture(endpoint,payload):
    b=json.loads(payload)
    a=b.get("action")
    if a=="agent_registry_choices_v3":
        return 200,{"status":"success","enabled":True,"contract":"agent-choices-v3","rows":[]}
    if a=="gas_station_read_v1":
        rows=[{"id":"ST-BASE-"+str(i+1),"name":n,"aliases":[],"revision":1} for i,n in enumerate(["منشأة البريقة","محطة جعولة","محطة روان","محطة العريش","محطة بئر أحمد","إنماء","الحسوة","محطة أخرى"])]
        return 200,{"status":"success","contract":"gas-source-stations-v1","revision":0,"rows":rows,"selectedId":None}
    if a=="read_data":
        return 200,{"status":"success","schemaVersion":"v53-integrity","syncMeta":{"days":str(b.get("days","")),"truncated":False},"reports":[],"evidenceRows":[]}
    return 200,{"status":"error","code":"FIXTURE_READ_ONLY"}
m.Handler.transport=staticmethod(fixture)
sys.argv=["START_FIELD.py","--no-browser"]
sys.exit(m.main())
`;
(async()=>{
 const server=cp.spawn('python3',['-c',fixture],{cwd:dir,stdio:'inherit'});
 try{
  let ready=false;for(let i=0;i<60;i++){try{if((await fetch(origin+'/__moit_field_health')).ok){ready=true;break;}}catch(_){}await sleep(100);}assert(ready,'field server unavailable');
  const expected=JSON.parse(fs.readFileSync(dir+'/moit-build.json','utf8')).id;
  const mime=await fetch(origin+'/analytics-v54.js?moit_build='+expected);assert.equal(mime.headers.get('content-type'),'application/javascript');assert.equal(mime.headers.get('x-content-type-options'),'nosniff');
  for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
   const browser=await engine.launch(),ctx=await browser.newContext({serviceWorkers:'allow'}),errors=[],requests=[];
   let p,stage='setup';
   try{
    await ctx.addInitScript(()=>{
     const trace=[];window.__fieldStartupTestTrace=trace;
     window.addEventListener('moit-v3-primary-state',e=>{
      const d=e.detail||{};trace.push({phase:d.phase,error:d.error,confirmed:d.confirmed,dirty:d.dirty,pending:d.pending,headGeneration:d.headGeneration});
      if(trace.length>60)trace.shift();
     });
    });
    await ctx.route('**/*',async route=>{
     const q=route.request(),u=new URL(q.url());
     if(u.origin!==origin)return route.abort();
     if(q.method()==='GET'&&u.pathname.endsWith('.js')&&u.searchParams.has('moit_build')){requests.push(u.pathname);return route.abort();}
     return route.continue();
    });
    p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
    const check=async(restored)=>{
     const data=await p.evaluate(()=>({build:document.querySelector('meta[name="moit-build-id"]')?.content,analytics:typeof MoitAnalytics,closure:typeof MoitClosure,hybrid:typeof MoitHybrid,ai:typeof MoitAi547,modules:document.querySelectorAll('script[data-moit-field-module]').length}));
     assert.equal(data.build,expected,'wrong generation served');for(const k of ['analytics','closure','ai'])assert.equal(data[k],'object',k);
     assert.equal(data.hybrid,'undefined','district must not load dashboard-only planner');assert.equal(data.modules,4);
     for(const id of ['v3DirectorateAgentSync','v3GasAgentSync','moitStationPanel'])assert.equal(await p.locator('#'+id).count(),1,'missing field control '+id);
     const h=await p.waitForFunction(({src,restored})=>{
      const verdict=new Function('return ('+src+')')();
      const info=window.MoitV3Primary?.info(),main=document.querySelector('main');
      const state=verdict(info,!main||main.inert,restored);
      return state==='pending'?false:state;
     },{src:startupVerdict.toString(),restored});
     assert.equal(await h.jsonValue(),'ready','storage startup explicitly failed');
     const summary=await p.evaluate(()=>{const {phase,confirmed,headGeneration}=MoitV3Primary.info();return {phase,confirmed,headGeneration};});
     console.log('FIELD_STARTUP_STATE',name,restored?'restored':'fresh',JSON.stringify(summary));
    };
    stage='fresh_startup';await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load'});await check(false);
    stage='worker_control';await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
    stage='worker_verification';
    const verification=await p.evaluate(()=>MoitUpdate54.verify());
    assert.equal(verification.state,'ready');assert.equal(verification.verified,expected);assert.equal(verification.remote,expected);
    stage='durable_save';
    const saved=await p.evaluate(async()=>{
     const d=document.getElementById('directorateSelect');d.value='الشيخ عثمان';d._moitPreviousScope=d.value;d.dispatchEvent(new Event('change',{bubbles:true}));
     document.getElementById('notesTextarea').value='runtime persistence fixture';
     if(!await districtReportReviewSave()||!MoitV3Primary.isCurrentDurable(collectFullFormState()))throw Error('SAVE_FAILED');
     const {phase,confirmed,headGeneration}=MoitV3Primary.info();
     return {phase,confirmed,headGeneration,head:MoitV3Primary.head(),form:collectFullFormState()};
    });
    assert.equal(saved.phase,'DURABLE');assert.equal(saved.confirmed,true);assert(saved.headGeneration>0);
    stage='controlled_reload';await p.reload({waitUntil:'load'});await check(true);
    assert(await p.evaluate(()=>!!navigator.serviceWorker.controller),'reload not controlled by worker');
    const restored=await p.evaluate(()=>({head:MoitV3Primary.head(),form:collectFullFormState(),durable:MoitV3Primary.isCurrentDurable(collectFullFormState())}));
    assert(restored.durable);assert.equal(restored.head.headId,saved.head.headId);assert(restored.head.generation>=saved.head.generation);
    const comparable=s=>{const {_savedAt,_savedAtIso,...rest}=s;return rest;};
    assert.deepEqual(comparable(restored.form),comparable(saved.form),'full form changed during reload');
    assert.equal(restored.form.notes,'runtime persistence fixture');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[],'embedded modules unexpectedly requested as separate page scripts');
    console.log('PASS '+name+' verified Service Worker generation, confirmed durable startup and reload, exact full form round trip, embedded modules and deterministic MIME');
   }catch(e){
    let diagnostic=null;
    if(p){try{diagnostic=await p.evaluate(async()=>{const i=window.MoitV3Primary?.info();return {build:document.querySelector('meta[name="moit-build-id"]')?.content,phase:i?.phase,error:i?.error,confirmed:i?.confirmed,pending:i?.pending,dirty:i?.dirty,mismatchFields:i?.mismatchFields,mainInert:document.querySelector('main')?.inert,modules:{analytics:typeof MoitAnalytics,closure:typeof MoitClosure,ai:typeof MoitAi547},worker:!!navigator.serviceWorker.controller,trace:window.__fieldStartupTestTrace};});}catch(_){}}
    console.error('FIELD_RUNTIME_FAILURE',JSON.stringify({browser:name,stage,diagnostic,errors,requests}));throw e;
   }finally{await ctx.close();await browser.close();}
  }
 }finally{server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
