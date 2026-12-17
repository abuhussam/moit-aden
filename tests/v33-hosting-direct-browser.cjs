'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium,firefox}=require('playwright');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const A='صيرة (كريتر)',B='التواهي',out='v33-hosting-direct-evidence';
fs.mkdirSync(out,{recursive:true});
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch(),ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1366,height:900}}),posts=[],errors=[];
 try{
  await ctx.route('**/*',async route=>{
   const q=route.request(),u=new URL(q.url());
   if(u.pathname==='/__moit_field_cloud')throw Error('field proxy must never be used');
   if(q.method()==='POST'&&u.hostname==='script.google.com'){
    const body=q.postDataJSON();posts.push({action:body.action,hasSession:!!body.sessionToken});
    if(body.action==='agent_registry_choices_v3'){
     assert.deepEqual(Object.keys(body).sort(),['action','directorate']);
     const dir=body.directorate;
     return route.fulfill({json:{status:'success',enabled:true,contract:'agent-choices-v3-business',rows:[A,B].includes(dir)?[{directorate:dir,agentId:dir===A?'HOST_A':'HOST_B',name:'وكيل تجريبي '+dir,revision:1,status:'ACTIVE',type:'showroom',addr:'عنوان تجريبي',phone:'770000001'}]:[]}});
    }
    if(body.action==='read_data')return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',reports:[],evidenceRows:[],syncMeta:{days:body.days,complete:true}}});
    return route.fulfill({json:{status:'error',code:'FIXTURE_READ_ONLY'}});
   }
   return fixture(route);
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.dismiss());
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.MoitV33PublicRegistry&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
  assert.equal(await page.evaluate(()=>!!window.MoitV3Primary),false,'no unqualified primary cutover');
  for(const [dir,id] of [[A,'HOST_A'],[B,'HOST_B']]){
   await page.evaluate(d=>{const el=document.getElementById('directorateSelect');el.value=d;el._moitPreviousScope=d;el.dispatchEvent(new Event('change',{bubbles:true}));},dir);
   await page.evaluate(()=>refreshCentralGasAgents(false,true));
   await page.waitForFunction(id=>getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).some(a=>a.agentId===id),id);
   const rows=await page.evaluate(()=>getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).filter(a=>a.agentId?.startsWith('HOST_')));
   assert.equal(rows.length,1);assert.equal(rows[0].agentId,id);assert.equal(rows[0].phone,'770000001');assert.equal(rows[0].addr,'عنوان تجريبي');
  }
  assert(posts.filter(x=>x.action==='agent_registry_choices_v3').length>=2);
  assert(posts.filter(x=>x.action==='agent_registry_choices_v3').every(x=>!x.hasSession));
  assert.deepEqual(errors,[]);
  console.log('V33_HOSTING_DIRECT_PASS '+name+'; direct mocked GAS, no primary cutover');
 }finally{fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({sourceSha:process.env.GITHUB_SHA,posts,errors},null,2));await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
