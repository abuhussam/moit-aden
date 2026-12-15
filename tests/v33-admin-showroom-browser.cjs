'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium,firefox}=require('playwright');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out='v33-admin-showroom-evidence';fs.mkdirSync(out,{recursive:true});
const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch(),ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1366,height:900}}),checks=[],writes=[],actions=[],errors=[];
 const registry=[{agentId:'S_TEST',directorate:dirs[0],name:'معرض قديم اصطناعي',type:'showroom',status:'INACTIVE',revision:1,addr:'',phone:'',phone2:'',coverage:'',notes:''},{agentId:'A_TEST',directorate:dirs[0],name:'وكيل اصطناعي',type:'agent',status:'ACTIVE',revision:1,addr:'',phone:'',phone2:'',coverage:'',notes:''}];
 const journal=new Map();
 try{
  await ctx.route('**/*',async route=>{
   const q=route.request(),u=new URL(q.url());
   if(q.method()==='POST'&&u.hostname==='script.google.com'){
    const b=q.postDataJSON();actions.push(b.action);
    if(b.action==='agent_registry_read')return route.fulfill({json:{status:'success',enabled:true,centralWriteContract:'gas-agent-v2',rows:registry}});
    if(b.action==='gas_agent_v2_status')return route.fulfill({json:journal.get(b.operationId)||{status:'success',found:false}});
    if(b.action==='gas_agent_v2_write'){
     assert(dirs.includes(b.directorate)&&b.directorate===b.agent.directorate);
     assert.equal(b.agent.type,'showroom');assert(b.operationId);
     const prior=b.agentId?registry.find(a=>a.agentId===b.agentId):null;
     assert.equal(b.baseRevision,prior?.revision||0);
     const agent={...b.agent,agentId:prior?.agentId||'S_NEW_'+registry.length,operationId:b.operationId,revision:b.baseRevision+1};
     if(prior)registry[registry.indexOf(prior)]=agent;else registry.push(agent);
     writes.push({directorate:agent.directorate,type:agent.type,status:agent.status,agentId:agent.agentId,revision:agent.revision});
     const receipt={status:'success',found:true,state:'COMMITTED',agent};journal.set(b.operationId,receipt);
     return route.fulfill({json:receipt});
    }
   }
   return fixture(route);
  });
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto(origin+'/ops.html',{waitUntil:'domcontentloaded'});await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled);
  await p.locator('#ga2Open').evaluate(e=>e.click());await p.waitForFunction(()=>document.getElementById('ga2Message')?.textContent.includes('جاهز'));
  const add=(id,x)=>{assert(x,id);checks.push(id);};
  add('eight-admin-directorate-options',JSON.stringify(await p.locator('#ga2EditDir option').evaluateAll(es=>es.map(e=>e.value)))===JSON.stringify(dirs));
  await p.locator('#ga2TypeFilter').selectOption('showroom');
  add('registry-showroom-filter',await p.locator('#ga2List tbody tr').count()===1&&(await p.locator('#ga2List').innerText()).includes('معرض قديم'));
  await p.locator('#ga2StatusFilter').selectOption('ACTIVE');add('registry-status-filter',await p.locator('#ga2List tbody tr').count()===0);
  await p.locator('#ga2StatusFilter').selectOption('');
  // Existing central form, no separate district PIN. One new synthetic record
  // in every directorate, using the existing journal + matching mocked receipt.
  for(const d of dirs){
   await p.locator('#ga2Filter').selectOption(d);
   await p.locator('#ga2NewShowroom').click();assert.equal(await p.locator('#ga2Edit_type').inputValue(),'showroom');assert.equal(await p.locator('#ga2EditDir').inputValue(),d);
   await p.locator('#ga2Edit_name').fill('معرض الشركة اختبار '+d);await p.locator('#ga2EditForm button[type=submit]').click();
   await p.waitForFunction(()=>document.getElementById('ga2Message')?.textContent.includes('الحفظ المركزي المؤكد: 1/1'),null,{timeout:30000});
  }
  add('create-all-eight-using-existing-receipt',writes.length===8&&new Set(writes.map(x=>x.directorate)).size===8);
  await p.locator('#ga2Filter').selectOption(dirs[0]);await p.locator('#ga2StatusFilter').selectOption('INACTIVE');
  await p.locator('#ga2List tbody tr button').click();add('existing-identity-scope-locked',await p.locator('#ga2EditDir').isDisabled());
  await p.locator('#ga2Edit_status').selectOption('ACTIVE');await p.locator('#ga2EditForm button[type=submit]').click();
  await p.waitForFunction(()=>document.getElementById('ga2Message')?.textContent.includes('الحفظ المركزي المؤكد: 1/1'));
  add('reactivate-preserves-id-and-revision',writes.at(-1).agentId==='S_TEST'&&writes.at(-1).revision===2&&writes.at(-1).status==='ACTIVE');
  await p.locator('#ga2StatusFilter').selectOption('ACTIVE');
  await p.locator('#ga2List tbody tr').filter({hasText:'معرض قديم اصطناعي'}).locator('button').click();await p.locator('#ga2Edit_status').selectOption('INACTIVE');
  await p.locator('#ga2EditForm button[type=submit]').click();
  await p.waitForFunction(()=>document.getElementById('ga2Message')?.textContent.includes('الحفظ المركزي المؤكد: 1/1'));
  add('deactivate-preserves-id-and-revision',writes.at(-1).agentId==='S_TEST'&&writes.at(-1).revision===3&&writes.at(-1).status==='INACTIVE');
  add('no-district-pin-request',!actions.includes('verify_dir_pin')&&actions.filter(x=>x==='admin_verify_pin').length===1);
  assert.deepEqual(errors,[]);console.log('V33_ADMIN_SHOWROOM_PASS '+name+' '+checks.length+' checks; mocked central receipts');
 }finally{fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({browser:name,sha:process.env.GITHUB_SHA,checks,writes,actions,errors,scope:'real UI; mocked V2 server receipts, not native GAS qualification'},null,2));await ctx.close();await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
