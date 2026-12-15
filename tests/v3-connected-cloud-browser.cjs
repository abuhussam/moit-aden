'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),{chromium,firefox}=require('playwright');
const dir=process.argv[2]||'v3-connected-field',origin='http://127.0.0.1:8765';
const server=cp.spawn('python3',['START_FIELD.py','--no-browser'],{cwd:dir,stdio:['ignore','pipe','pipe']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 try{
  let ready=false;for(let i=0;i<50;i++){try{const r=await fetch(origin+'/__moit_field_health');if(r.ok&&(await r.json()).mode==='connected-field-v3'){ready=true;break;}}catch(_){}await sleep(100);}
  assert(ready,'actual local field gateway startup failed');
  const denied=await fetch(origin+'/__moit_field_cloud',{method:'POST',body:'{"action":"verify_dir_pin"}'});assert.equal(denied.status,403,'cross-origin/unauthenticated local transport rejected');
  for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
   const browser=await engine.launch(),ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1366,height:900}}),posts=[],errors=[];
   try{
    let failChoices=false,holdChoices=false,businessChoices=false,releaseChoices;
    const indicator=async(p,state)=>{
      try{await p.waitForFunction(s=>['v3DirectorateAgentSync','v3GasAgentSync'].every(id=>document.getElementById(id)?.dataset.state===s),state);}
      catch(e){const d=await p.evaluate(()=>({online:navigator.onLine,state:v3RegistryState,scope:document.getElementById('directorateSelect')?.value,flight:!!v3RegistryFlight,registry:!!v54DirRegistry,indicators:['v3DirectorateAgentSync','v3GasAgentSync'].map(id=>({state:document.getElementById(id)?.dataset.state,text:document.getElementById(id)?.textContent})),events:window.__moitV3AgentConnectivity?.diagnostics()}));console.error('SYNC_FAILURE',JSON.stringify({browser:name,expected:state,details:d,requests:posts,errors}));throw e;}
    };
    await ctx.route('**/*',async route=>{
      const q=route.request(),u=new URL(q.url());
      if(q.method()==='GET'&&u.origin===origin)return route.continue();
      if(q.method()!=='POST'||u.href!==origin+'/__moit_field_cloud')return route.abort();
      const b=q.postDataJSON(),reply=j=>route.fulfill({status:200,json:j});
      posts.push({action:b.action,dir:b.directorate,session:!!b.sessionToken});
      const row={agentId:'TEST_AGENT',directorate:b.directorate,name:'وكيل اصطناعي',revision:1,status:'ACTIVE',type:'agent'};
      if(b.action==='agent_registry_choices_v3'){assert.deepEqual(Object.keys(b).sort(),['action','directorate']);if(holdChoices&&b.directorate==='الشيخ عثمان'){holdChoices=false;await new Promise(resolve=>releaseChoices=resolve);}if(failChoices)return reply({status:'error',code:'FIXTURE_OFFLINE'});return reply({status:'success',enabled:true,contract:businessChoices?'agent-choices-v3-business':'agent-choices-v3',rows:businessChoices?[{...row,addr:'عنوان تجاري اصطناعي',phone:'770000001'},{...row,agentId:'TEST_MISSING',name:'وكيل بلا بيانات',addr:'',phone:''}]:[row]});}
      if(b.action==='verify_dir_pin'){assert.equal(b.pin,'2468');return reply({status:'success',valid:true,directorate:b.directorate,sessionToken:'fixture-token',expiresAt:Date.now()+600000});}
      if(b.action==='agent_registry_read'){assert.equal(b.sessionToken,'fixture-token');return reply({status:'success',enabled:true,centralWriteContract:'gas-agent-v2',rows:[{...row,phone:'770000001',addr:'عنوان اصطناعي',phone2:'770000002',notes:'PRIVATE_FIXTURE'}]});}
      if(b.action==='read_data')return reply({status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(b.days),truncated:false},reports:[],evidenceRows:[]});
      return reply({status:'error',code:'FIXTURE_READ_ONLY'});
    });
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
    p.on('requestfailed',q=>{const u=new URL(q.url());if(u.origin===origin)console.log('FIELD_REQUEST_FAILED',name,u.pathname,q.failure()?.errorText);});
    await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load'});
    await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
    holdChoices=true;
    await p.evaluate(()=>{const d=document.getElementById('directorateSelect');d.value='الشيخ عثمان';d._moitPreviousScope=d.value;d.dispatchEvent(new Event('change',{bubbles:true}));});
    await indicator(p,'loading');
    for(let i=0;i<100&&!releaseChoices;i++)await sleep(20);assert(releaseChoices,'public request did not start');releaseChoices();
    await p.waitForFunction(()=>getGasAgentsForDirectorate('الشيخ عثمان').some(a=>a.agentId==='TEST_AGENT'));
    await indicator(p,'fresh');
    for(const id of ['v3DirectorateAgentSync','v3GasAgentSync']){
     const t=await p.locator('#'+id).textContent();assert(t.includes('الشيخ عثمان')&&t.includes('الوكلاء النشطون: 1')&&t.includes('آخر مزامنة:')&&t.includes('قراءة واختيار فقط'),'missing visible status '+id);
    }
    assert.deepEqual(await p.evaluate(()=>{const a=getGasAgentsForDirectorate('الشيخ عثمان')[0];return {name:a.name,phone:a.phone,addr:a.addr,token:moitDirSession('الشيخ عثمان')};}),{name:'وكيل اصطناعي',phone:'',addr:'',token:''});
    assert.equal(posts.filter(x=>x.action==='verify_dir_pin').length,0,'no prompt or PIN for name selection');
    assert(posts.some(x=>x.action==='agent_registry_choices_v3'&&!x.session));
    await p.locator('[data-filter="gas"]').click();
    await p.locator('#districtAgentRegistryBtn').click();
    await p.locator('#dirPinGateInput').fill('2468');
    await p.locator('#dirPinGateConfirmBtn').click();
    await p.waitForFunction(()=>getGasAgentsForDirectorate('الشيخ عثمان').some(a=>a.phone==='770000001'));
    assert(posts.some(x=>x.action==='verify_dir_pin'));
    assert(posts.some(x=>x.action==='agent_registry_read'&&x.session));
    await p.evaluate(()=>moitClearDirSession('الشيخ عثمان',moitDirSession('الشيخ عثمان')));
    await p.waitForFunction(()=>getGasAgentsForDirectorate('الشيخ عثمان').some(a=>a.agentId==='TEST_AGENT'&&!a.phone));
    assert.equal(await p.evaluate(()=>getGasAgentsForDirectorate('الشيخ عثمان').some(a=>a.phone||a.addr)),false);
    await indicator(p,'fresh');
    assert((await p.locator('#v3GasAgentSync').textContent()).includes('قراءة واختيار فقط'));
    failChoices=true;await p.evaluate(()=>refreshCentralGasAgents(false,true));await indicator(p,'stale');
    assert((await p.locator('#v3GasAgentSync').textContent()).includes('آخر مزامنة:'));
    failChoices=false;await ctx.setOffline(true);
    // A stale indicator already existed before disconnect; wait for the actual transition, not that preexisting UI.
    await p.waitForFunction(()=>!navigator.onLine&&window.__moitV3AgentConnectivity.diagnostics().wasOffline);
    await indicator(p,'stale');
    const before=posts.filter(x=>x.action==='agent_registry_choices_v3').length;
    await ctx.setOffline(false);
    await indicator(p,'fresh');
    assert(posts.filter(x=>x.action==='agent_registry_choices_v3').length>before,'reconnect reused cache instead of new request');
    assert((await p.evaluate(()=>window.__moitV3AgentConnectivity.diagnostics())).events.some(x=>x.kind==='reconnect_attempt'),'reconnect attempt not observed');
    failChoices=true;
    await p.evaluate(()=>{const d=document.getElementById('directorateSelect');d.value='المعلا';d._moitPreviousScope=d.value;d.dispatchEvent(new Event('change',{bubbles:true}));});
    await indicator(p,'error');
    assert(!(await p.locator('#v3GasAgentSync').textContent()).includes('الوكلاء النشطون:'),'unconfirmed result shown as zero');
    failChoices=false;await p.evaluate(()=>refreshCentralGasAgents(false,true));await indicator(p,'fresh');
    assert((await p.locator('#v3GasAgentSync').textContent()).includes('المعلا'));
    // Actual user-visible selection, not just checking the projected object.
    businessChoices=true;await p.evaluate(()=>refreshCentralGasAgents(false,true));await indicator(p,'fresh');
    await p.waitForFunction(()=>getGasAgentsForDirectorate('المعلا').some(a=>a.agentId==='TEST_AGENT'&&a.phone==='770000001'));
    const pinsBefore=posts.filter(x=>x.action==='verify_dir_pin').length;
    const tr=p.locator('#gasTbody tr').first(),agent=tr.locator('.gas-agent'),addr=tr.locator('.gas-loc'),phone=tr.locator('.gas-phone'),qty=tr.locator('.gas-qty'),notes=tr.locator('.gas-notes');
    await tr.scrollIntoViewIfNeeded();
    await agent.click();
    await p.locator('#gasAgentFloatingMenu [data-ga-idx]').filter({hasText:'وكيل اصطناعي'}).click();
    assert.equal(await agent.inputValue(),'وكيل اصطناعي');assert.equal(await addr.inputValue(),'عنوان تجاري اصطناعي');assert.equal(await phone.inputValue(),'770000001');
    assert.equal(await qty.inputValue(),'');assert.equal(await notes.inputValue(),'');
    assert.equal(await p.evaluate(()=>document.querySelector('#gasTbody tr')._gasSnapshot.agentId),'TEST_AGENT');
    await addr.fill('عنوان ميداني معدل');await qty.fill('150');await notes.fill('ملاحظة ميدانية');
    await p.evaluate(()=>refreshCentralGasAgents(false,true));await indicator(p,'fresh');assert.equal(await addr.inputValue(),'عنوان ميداني معدل');
    // Re-select same agent: preserve manual corrections and observations.
    await agent.click();await p.locator('#gasAgentFloatingMenu [data-ga-idx]').filter({hasText:'وكيل اصطناعي'}).click();
    assert.equal(await addr.inputValue(),'عنوان ميداني معدل');assert.equal(await qty.inputValue(),'150');assert.equal(await notes.inputValue(),'ملاحظة ميدانية');
    assert(await p.evaluate(()=>districtReportReviewSave()));
    await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.MoitV3Primary?.info().confirmed&&!document.querySelector('main').inert);await indicator(p,'fresh');
    assert.equal(await agent.inputValue(),'وكيل اصطناعي');assert.equal(await addr.inputValue(),'عنوان ميداني معدل');assert.equal(await phone.inputValue(),'770000001');
    await p.locator('[data-filter="gas"]').click();await agent.click();await p.locator('#gasAgentFloatingMenu [data-ga-idx]').filter({hasText:'وكيل اصطناعي'}).click();
    assert.equal(await addr.inputValue(),'عنوان ميداني معدل','restored manual address overwritten');
    // Switching to an agent with missing contacts must not reuse the previous agent's contact details.
    await agent.fill('وكيل بلا');await p.locator('#gasAgentFloatingMenu [data-ga-idx]').filter({hasText:'وكيل بلا بيانات'}).click();
    assert.equal(await agent.inputValue(),'وكيل بلا بيانات');assert.equal(await addr.inputValue(),'');assert.equal(await phone.inputValue(),'');
    assert.equal(await qty.inputValue(),'150');assert.equal(await notes.inputValue(),'ملاحظة ميدانية');
    assert.equal(posts.filter(x=>x.action==='verify_dir_pin').length,pinsBefore,'business contact selection triggered auth');
    assert((await p.locator('#v3GasAgentSync').textContent()).includes('الجوال التجاري'));
    assert.deepEqual(errors,[]);
    console.log('PASS '+name+' business-contact selection without PIN, manual edit protection, durable restore, missing data stays blank, no cross-agent bleed');
    console.log('PASS '+name+' indicators: loading/fresh/stale/offline/reconnect/error, scoped count/time and read-only permission');
    console.log('PASS '+name+' actual connected package UI: no-PIN name selection, management PIN, private data removed on expiry; all cloud responses mocked');
   }finally{await ctx.close();await browser.close();}
  }
 }finally{server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
