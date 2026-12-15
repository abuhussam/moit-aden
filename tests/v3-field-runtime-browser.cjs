'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),{chromium,firefox}=require('playwright');
const dir=process.argv[2],origin='http://127.0.0.1:8765';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const server=cp.spawn('python3',['START_FIELD.py','--no-browser'],{cwd:dir,stdio:'inherit'});
 try{
  let ready=false;for(let i=0;i<60;i++){try{if((await fetch(origin+'/__moit_field_health')).ok){ready=true;break;}}catch(_){}await sleep(100);}assert(ready);
  const expected=JSON.parse(fs.readFileSync(dir+'/moit-build.json','utf8')).id;
  const mime=await fetch(origin+'/analytics-v54.js?moit_build='+expected);assert.equal(mime.headers.get('content-type'),'application/javascript');assert.equal(mime.headers.get('x-content-type-options'),'nosniff');
  for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
   const browser=await engine.launch(),ctx=await browser.newContext({serviceWorkers:'allow'}),errors=[],requests=[];
   try{
    // Never contact production. Local assets and Service Worker verification
    // remain real, including the worker's generation-bound requests.
    await ctx.route('**/*',async route=>{
     const q=route.request(),u=new URL(q.url());
     if(u.origin!==origin)return route.abort();
     if(q.method()==='GET'){
      if(u.pathname.endsWith('.js')&&u.searchParams.has('moit_build')){requests.push(u.pathname);return route.abort();}
      return route.continue();
     }
     if(q.method()==='POST'&&u.pathname==='/__moit_field_cloud'){
      const b=q.postDataJSON();
      if(b.action==='gas_station_read_v1')return route.fulfill({json:{status:'error',code:'FIXTURE_DISABLED'}});
      if(b.action==='agent_registry_choices_v3')return route.fulfill({json:{status:'success',enabled:true,contract:'agent-choices-v3',rows:[]}});
     }
     return route.fulfill({json:{status:'error',code:'FIXTURE_READ_ONLY'}});
    });
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
    const check=async()=>{
     await p.waitForFunction(()=>window.MoitV3Primary?.info().phase==='READY'&&!document.querySelector('main').inert);
     const data=await p.evaluate(()=>({build:document.querySelector('meta[name="moit-build-id"]').content,analytics:typeof MoitAnalytics,closure:typeof MoitClosure,hybrid:typeof MoitHybrid,ai:typeof MoitAi547,modules:document.querySelectorAll('script[data-moit-field-module]').length}));
     assert.equal(data.build,expected);for(const k of ['analytics','closure','ai'])assert.equal(data[k],'object',k);assert.equal(data.hybrid,'undefined','district must not load dashboard-only planner');assert.equal(data.modules,4);assert.equal(await p.locator('#v3DirectorateAgentSync').count(),1);assert.equal(await p.locator('#v3GasAgentSync').count(),1);assert.equal(await p.locator('#moitStationPanel').count(),1);
    };
    await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load'});await check();
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
    await p.evaluate(async()=>{const d=document.getElementById('directorateSelect');d.value='الشيخ عثمان';d._moitPreviousScope=d.value;d.dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('notesTextarea').value='runtime persistence fixture';if(!await districtReportReviewSave())throw Error('SAVE_FAILED');});
    await p.reload({waitUntil:'load'});await check();
    await p.waitForFunction(()=>document.getElementById('notesTextarea').value==='runtime persistence fixture');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[],'embedded modules unexpectedly requested as separate page scripts');
    console.log('PASS '+name+' real Service Worker controlled reload; verified embedded modules; exact draft recovery; deterministic MIME');
   }finally{await ctx.close();await browser.close();}
  }
 }finally{server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
