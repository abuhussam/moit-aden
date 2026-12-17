'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
module.exports=async function roundtrip(engine,name,origin,out){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'moit-district-recovery-'));
 const checks=[],errors=[],calls=[],verify=(key,b)=>{assert(b,key);checks.push(key);};
 let ctx,p,down=false,revision=1,stage='start';
 const launch=async()=>{
  ctx=await engine.launchPersistentContext(profile,{headless:true,serviceWorkers:'block'});
  await ctx.route('**/*',async route=>{
   const q=route.request(),u=new URL(q.url());
   if(u.origin!==origin)return route.abort();
   if(q.method()==='GET')return route.continue();
   if(q.method()!=='POST'||u.pathname!=='/__moit_field_cloud')return route.abort();
   const b=q.postDataJSON();calls.push(b.action);
   if(down)return route.abort();
   if(b.action==='agent_registry_choices_v3'){
    const d=b.directorate;
    return route.fulfill({json:{status:'success',enabled:true,contract:'agent-choices-v3-business',
     rows:[0,1,2].map(i=>({directorate:d,agentId:'ID_'+d+'_'+i,name:i===2?'معرض '+d:'وكيل متشابه',type:i===2?'showroom':'agent',revision,status:'ACTIVE',addr:'عنوان '+revision,phone:'77000000'+i}))}});
   }
   if(b.action==='read_data')return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',reports:[],evidenceRows:[],syncMeta:{days:String(b.days),truncated:false}}});
   return route.fulfill({json:{status:'error',code:'READ_ONLY'}});
  });
  p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());
  await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'domcontentloaded'});
  await boot();
 };
 const boot=()=>p.waitForFunction(()=>!!window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
 const select=d=>p.evaluate(async d=>{
  const el=document.getElementById('directorateSelect');el.value=d;el._moitPreviousScope=d;el.dispatchEvent(new Event('change',{bubbles:true}));
  await refreshCentralGasAgents(false,true);
 },d);
 const inspect=()=>p.evaluate(()=>{
  const state=collectFullFormState(),d=state.directorate,r=state.logRows.find(r=>r.firm==='منشأة الاسترجاع');
  return {d,date:state.visitDate,count:state.violations.v18,r,gas:state.gasRows.filter(r=>r.agentId)};
 });
 try{
  await launch();const dirs=await p.evaluate(()=>[...MoitV33PublicRegistry.SCOPES]);assert.equal(dirs.length,8);
  stage='empty scope offline';await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
  await select(dirs[0]);
  verify('offline-without-snapshot-manual-entry',await p.evaluate(()=>{
   const sync=document.getElementById('v3GasAgentSync'),e=appendGasRow(null).querySelector('.gas-agent');
   e.value='يدوي';e.dispatchEvent(new Event('input',{bubbles:true}));
   return !e.disabled&&!e.readOnly&&sync.dataset.state==='offline'&&!sync.textContent.includes('الوكلاء النشطون: 0')&&collectFullFormState().gasRows.some(r=>r.agent==='يدوي');
  }));
  await ctx.setOffline(false);await p.waitForFunction(()=>navigator.onLine);
  stage='eight scopes';for(const d of dirs){
   await select(d);
   verify('scope-'+dirs.indexOf(d),await p.evaluate(d=>{
    const r=v33PublicRuntime.visible(d),a=getGasAgentsForDirectorate(d);
    const e=document.querySelector('#logTbody .log-type');
    return r?.rows.length===3&&r.rows.every(x=>x.directorate===d)&&a.length===3&&new Set(a.map(x=>x.agentId)).size===3&&
      findGasAgentRecord(d,'وكيل متشابه')===null&&e&&[...e.list.options].some(o=>o.value==='عدم وجود سجل تجاري');
   },d));
  }
  stage='storage exceptions';
  for(const fault of ['QuotaExceededError','InvalidStateError']){
   const result=await p.evaluate(async fault=>{
    const orig=IDBDatabase.prototype.transaction;
    try{
     IDBDatabase.prototype.transaction=function(names,mode,...args){
      if(this.name===MoitV33PublicRegistry.DB&&mode==='readwrite')throw new DOMException('test',fault);
      return orig.call(this,names,mode,...args);
     };
     await refreshCentralGasAgents(false,true);
     return document.getElementById('v3GasAgentSync').textContent.includes('غير محفوظ للاستخدام دون اتصال')&&getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).length===3;
    }finally{IDBDatabase.prototype.transaction=orig;}
   },fault);
   verify('storage-degraded-'+fault,result);
  }
  stage='manual contacts';await select(dirs[0]);
  await p.evaluate(()=>{
   const tb=document.getElementById('gasTbody');tb.replaceChildren();appendGasRow(null);
   document.getElementById('addShowroomGasRowBtn').click();const r=tb.rows[0];
   r.querySelector('.gas-loc').value='عنوان يدوي';r.querySelector('.gas-phone').value='770987654';
  });
  revision=2;await p.evaluate(()=>refreshCentralGasAgents(false,true));
  verify('manual-contacts-after-resync',await p.evaluate(d=>{
   const a=getGasAgentsForDirectorate(d).find(x=>x.type==='showroom'),r=document.getElementById('gasTbody').rows[0];
   v3ApplySelectedAgentContact(r,a);
   return a.revision===2&&r.querySelector('.gas-loc').value==='عنوان يدوي'&&r.querySelector('.gas-phone').value==='770987654';
  },dirs[0]));
  stage='v18 and photos';
  await p.evaluate(()=>{
   document.getElementById('logTbody').replaceChildren();appendLogRow();
   document.querySelector('[data-viol-id="v18"]').value='';
   document.querySelector('[data-target-id="v18"][data-delta="1"]').click();
   const tr=document.querySelector('#logTbody tr');tr.querySelector('.log-firm').value='منشأة الاسترجاع';
   tr.querySelector('.log-proc').value='إجراء ١';tr.querySelector('.log-status').value='أُنجز';
   const c=document.createElement('canvas');c.width=120;c.height=90;
   const g=c.getContext('2d');tr._photos=['#037466','#205399'].map(color=>{g.fillStyle=color;g.fillRect(0,0,120,90);return c.toDataURL('image/jpeg',.85);});
   tr.querySelector('.log-firm').dispatchEvent(new Event('input',{bubbles:true}));
  });
  verify('verified-draft-with-two-images',await p.evaluate(()=>MoitV3Primary.flushCurrent()));
  const expected=await inspect();
  assert(expected.count==='1'&&expected.r.type==='عدم وجود سجل تجاري'&&expected.r.photos.length===2&&expected.r.photos[0]!==expected.r.photos[1]&&expected.gas.length===1&&expected.gas[0].qty==='');
  down=true;stage='reload';await p.reload({waitUntil:'domcontentloaded'});await boot();
  assert.deepEqual(await inspect(),expected);checks.push('v18-two-photos-and-showroom-reload');
  stage='restart';await ctx.close();ctx=null;await launch();assert.deepEqual(await inspect(),expected);checks.push('v18-two-photos-and-showroom-reopen');
  await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
  stage='offline cache';
  for(const d of dirs){
   await select(d);
   verify('offline-'+dirs.indexOf(d),await p.evaluate(d=>{
    const r=v33PublicRuntime.visible(d);
    return r?.rows.length===3&&r.rows.every(a=>a.directorate===d&&a.agentId.startsWith('ID_'+d+'_')&&a.phone)&&document.getElementById('gasDirAgentsDatalist').options.length===3;
   },d));
  }
  stage='offline showroom repeat and identity';
  for(const d of [dirs[0],dirs[3]]){
   await select(d);
   verify('offline-showroom-'+dirs.indexOf(d),await p.evaluate(d=>{
    const b=document.getElementById('addShowroomGasRowBtn');
    b.click();b.click();
    const active=collectFullFormState().gasRows.filter(r=>r.agentId==='ID_'+d+'_2');
    return active.length===1&&active[0].agent==='معرض '+d&&active[0].qty==='';
   },d));
  }
  verify('read-only-requests',calls.every(c=>['agent_registry_choices_v3','read_data','gas_station_read_v1'].includes(c)));
  assert.deepEqual(errors,[]);console.log('ROUNDTRIP_PASS',name,checks.length);
 }catch(e){console.error('ROUNDTRIP_FAILED',name,stage,e.message.slice(0,350));throw e;}
 finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true});fs.writeFileSync(path.join(out,name+'-recovery.json'),JSON.stringify({sourceSha:process.env.GITHUB_SHA,checks,stage,errors,calls}));}
};
