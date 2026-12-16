'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process'),os=require('node:os');
module.exports=async(engine,name,origin,out,dir)=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'v33-sw-')),zip=path.join(tmp,'field.zip'),copy=path.join(tmp,'copy');
 const result={name,sha:process.env.GITHUB_SHA,checks:[],errors:[]};
 let ctx;
 try{
  cp.execFileSync('zip',['-qr',zip,'.'],{cwd:dir});
  cp.execFileSync('unzip',['-q',zip,'-d',copy]);
  cp.execFileSync('python3',['START_FIELD.py','--verify-only'],{cwd:copy});
  const files=fs.readFileSync(path.join(copy,'FILES_SHA256.txt'),'utf8').trim().split('\n').map(x=>x.split('  ')[1]);
  for(const f of files)assert(fs.readFileSync(path.join(copy,f)).equals(fs.readFileSync(path.join(dir,f))));
  result.checks.push('extracted bytes equal served package');
  const manifest=JSON.parse(fs.readFileSync(path.join(copy,'moit-build.json')));
  ctx=await engine.launchPersistentContext(path.join(tmp,'profile'),{headless:true,serviceWorkers:'allow'});
  await ctx.route('**/*',r=>{
   const q=r.request(),u=new URL(q.url());
   if(u.origin===origin&&q.method()==='GET')return r.continue();
   if(u.origin===origin&&q.method()==='POST'&&q.postDataJSON().action==='agent_registry_choices_v3'){
    const d=q.postDataJSON().directorate;
    return r.fulfill({json:{status:'success',enabled:true,contract:'agent-choices-v3',rows:[{agentId:'TEST-SW-01',directorate:d,name:'اختبار عامل الخدمة',type:'showroom',revision:2,status:'ACTIVE'}]}});
   }
   return r.abort();
  });
  const p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>result.errors.push(String(e)));p.on('dialog',d=>d.type()==='beforeunload'?d.accept():d.dismiss());
  const ready=()=>p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
  await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'domcontentloaded'});await ready();
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.equal(await p.evaluate(()=>document.querySelector('meta[name=moit-build-id]').content),manifest.id);
  result.checks.push('controller and generation');
  const select=()=>p.evaluate(async()=>{
   const s=document.getElementById('directorateSelect');s.value='صيرة (كريتر)';s._moitPreviousScope=s.value;s.dispatchEvent(new Event('change',{bubbles:true}));
   await refreshCentralGasAgents(false,true);
  });
  const wait=()=>p.waitForFunction(()=>getGasAgentsForDirectorate('صيرة (كريتر)').some(a=>a.agentId==='TEST-SW-01'));
  await select();await wait();assert(await p.evaluate(()=>MoitV3Primary.flushCurrent()));
  await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
  const r=await p.reload({waitUntil:'domcontentloaded'});assert(r?.ok()&&r.fromServiceWorker(),'expected service worker document');await ready();
  await select();await wait();assert(await p.evaluate(()=>!navigator.onLine&&!!navigator.serviceWorker.controller));
  result.checks.push('offline worker navigation, 89 prices and matching public agent');
  assert.deepEqual(result.errors,[]);result.status='PASS';
 }catch(e){result.status='FAIL';result.error=String(e);throw e;}
 finally{fs.writeFileSync(path.join(out,name+'-sw.json'),JSON.stringify(result));if(ctx)await ctx.close();fs.rmSync(tmp,{recursive:true,force:true});}
};
