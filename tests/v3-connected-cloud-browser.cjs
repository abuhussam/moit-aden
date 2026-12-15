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
    await ctx.route('**/*',async route=>{
      const q=route.request(),u=new URL(q.url());
      if(q.method()==='GET'&&u.origin===origin)return route.continue();
      if(q.method()!=='POST'||u.href!==origin+'/__moit_field_cloud')return route.abort();
      const b=q.postDataJSON(),reply=j=>route.fulfill({status:200,json:j});
      posts.push({action:b.action,dir:b.directorate,session:!!b.sessionToken});
      const row={agentId:'TEST_AGENT',directorate:b.directorate,name:'وكيل اصطناعي',revision:1,status:'ACTIVE',type:'agent'};
      if(b.action==='agent_registry_choices_v3'){assert.deepEqual(Object.keys(b).sort(),['action','directorate']);return reply({status:'success',enabled:true,contract:'agent-choices-v3',rows:[row]});}
      if(b.action==='verify_dir_pin'){assert.equal(b.pin,'2468');return reply({status:'success',valid:true,directorate:b.directorate,sessionToken:'fixture-token',expiresAt:Date.now()+600000});}
      if(b.action==='agent_registry_read'){assert.equal(b.sessionToken,'fixture-token');return reply({status:'success',enabled:true,centralWriteContract:'gas-agent-v2',rows:[{...row,phone:'770000001',addr:'عنوان اصطناعي'}]});}
      if(b.action==='read_data')return reply({status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(b.days),truncated:false},reports:[],evidenceRows:[]});
      return reply({status:'error',code:'FIXTURE_READ_ONLY'});
    });
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));
    await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load'});
    await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
    await p.evaluate(()=>{const d=document.getElementById('directorateSelect');d.value='الشيخ عثمان';d._moitPreviousScope=d.value;d.dispatchEvent(new Event('change',{bubbles:true}));});
    await p.waitForFunction(()=>getGasAgentsForDirectorate('الشيخ عثمان').some(a=>a.agentId==='TEST_AGENT'));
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
    assert.deepEqual(errors,[]);
    console.log('PASS '+name+' actual connected package UI: no-PIN name selection, management PIN, private data removed on expiry; all cloud responses mocked');
   }finally{await ctx.close();await browser.close();}
  }
 }finally{server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
