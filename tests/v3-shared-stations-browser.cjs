'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process'),{chromium,firefox}=require('playwright');
const origin='http://127.0.0.1:8765',dir=process.argv[2]||'v3-connected-field';
const server=cp.spawn('python3',['START_FIELD.py','--no-browser'],{cwd:dir,stdio:'inherit'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(origin+'/__moit_field_health')).ok){ready=true;break;}}catch(_){}await sleep(100);}assert(ready);
 for(const [browserName,engine] of [['chromium',chromium],['firefox',firefox]]){
  let saved=null,serial=0;const backend={props_:()=>({getProperty:()=>saved,setProperty:(k,v)=>saved=v}),check_:(v,c)=>{if(!v)throw Error(c);},fail_:c=>{throw Error(c);},dir_:v=>v,newId_:()=> 'ST-TEST-'+(++serial),Utilities:{newBlob:s=>({getBytes:()=>Buffer.from(s)})}};
  vm.createContext(backend);vm.runInContext(fs.readFileSync('backend-patches/gas-source-stations-v1.gs','utf8'),backend);
  const browser=await engine.launch(),contexts=[],requests=[];
  async function page(){
   const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1366,height:900}});contexts.push(ctx);
   await ctx.route('**/*',async route=>{
    const q=route.request(),u=new URL(q.url());if(q.method()==='GET'&&u.origin===origin)return route.continue();
    if(q.method()!=='POST'||u.href!==origin+'/__moit_field_cloud')return route.abort();
    const b=q.postDataJSON(),reply=j=>route.fulfill({status:200,json:j});requests.push({action:b.action,dir:b.directorate,token:!!b.sessionToken});
    try{
     if(b.action==='gas_station_read_v1')return reply(backend.gasStationReadV1_(b));
     if(['gas_station_add_v1','gas_station_rename_v1'].includes(b.action)){
      const session=b.sessionToken==='ops-test'?{role:'admin'}:b.sessionToken==='dir-test'?{role:'directorate',dir:b.directorate}:null;
      return reply(backend.gasStationWriteV1_(b,session));
     }
     if(b.action==='verify_dir_pin')return reply({status:'success',valid:true,sessionToken:'dir-test',directorate:b.directorate,expiresAt:Date.now()+600000});
     if(b.action==='admin_verify_pin')return reply({status:'success',valid:true,sessionToken:'ops-test',directorate:'ADMIN',expiresAt:Date.now()+600000});
     if(b.action==='agent_registry_choices_v3')return reply({status:'success',enabled:true,contract:'agent-choices-v3',rows:[]});
     if(b.action==='agent_registry_read')return reply({status:'success',enabled:true,centralWriteContract:'gas-agent-v2',rows:[]});
     if(b.action==='read_data')return reply({status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(b.days),truncated:false},reports:[],evidenceRows:[]});
     return reply({status:'error',code:'FIXTURE_READ_ONLY'});
    }catch(e){return reply({status:'error',code:e.message});}
   });
   return ctx.newPage();
  }
  try{
   const p=await page(),other=await page();
   for(const [v,d] of [[p,'الشيخ عثمان'],[other,'المعلا']]){
    await v.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load'});
    await v.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&window.MoitStationRegistry?.names().length===8);
    await v.evaluate(d=>{const el=document.getElementById('directorateSelect');el.value=d;el._moitPreviousScope=d;el.dispatchEvent(new Event('change',{bubbles:true}));},d);
    await v.locator('[data-filter="gas"]').click();
   }
   assert(!requests.some(r=>r.action==='gas_station_read_v1'&&r.token));
   await p.locator('#moitStationPanel summary').click();await p.locator('#moitStationName').fill('محطة اختبار مشتركة');await p.locator('#moitStationAdd').click();
   await p.locator('#dirPinGateInput').fill('2468');await p.locator('#dirPinGateConfirmBtn').click();
   await p.waitForFunction(()=>document.getElementById('gasStationSelect').value==='محطة اختبار مشتركة');
   assert(requests.some(r=>r.action==='gas_station_add_v1'&&r.token&&r.dir==='الشيخ عثمان'));
   await other.evaluate(()=>window.MoitStationRegistry.refresh(true));await other.waitForFunction(()=>window.MoitStationRegistry.names().includes('محطة اختبار مشتركة'));
   await other.locator('#gasStationSelect').selectOption('محطة اختبار مشتركة');
   const ops=await page();await ops.goto(origin+'/ops.html',{waitUntil:'load'});
   await ops.waitForFunction(()=>window.MoitStationRegistry?.names().length===9);
   // Isolate station administration from unrelated dashboard auth/data setup;
   // the real backend helper still enforces admin authority on every write.
   await ops.evaluate(()=>{window.__moitOpsToken='ops-test';document.getElementById('opsFullLockOverlay').classList.add('hidden');for(let el=document.getElementById('moitStationPanel');el;el=el.parentElement){el.classList.remove('hidden');el.hidden=false;el.inert=false;}document.getElementById('moitStationPanel').open=true;});
   const row=ops.locator('#moitStationList > div').filter({has:ops.locator('input[aria-label="اسم محطة اختبار مشتركة"]')});
   await row.locator('input').fill('محطة اختبار معدلة');await row.locator('button').click();
   await ops.waitForFunction(()=>window.MoitStationRegistry.names().includes('محطة اختبار معدلة'));
   assert(requests.some(r=>r.action==='gas_station_rename_v1'&&r.token));
   assert.equal(await ops.locator('#moitStationList button').count(),9);
   await other.evaluate(()=>window.MoitStationRegistry.refresh(true));
   await other.waitForFunction(()=>window.MoitStationRegistry.names().includes('محطة اختبار معدلة'));
   assert.equal(await other.locator('#gasStationSelect').inputValue(),'محطة اختبار مشتركة','historical draft value changed by rename');
   assert.equal(await other.evaluate(()=>window.MoitStationRegistry.resolve('محطة اختبار مشتركة')),'محطة اختبار معدلة');
   assert.equal(await other.locator('#gasStationSelect option[value="محطة اختبار معدلة"]').count(),1);
   assert(!requests.some(r=>r.action.includes('station_delete')));
   console.log('PASS '+browserName+' shared station addition, separate district read, central rename, original report value preserved, no delete');
  }finally{for(const ctx of contexts)await ctx.close();await browser.close();}
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.kill());
