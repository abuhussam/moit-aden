'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process'),os=require('node:os');
module.exports=async(engine,name,origin,out,dir)=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'v33-sw-')),zip=path.join(tmp,'field.zip'),copy=path.join(tmp,'copy');
 const result={name,sha:process.env.GITHUB_SHA,checks:[],errors:[]};
 let ctx,server,p;const flag=path.join(tmp,'offline');
 try{
  cp.execFileSync('zip',['-qr',zip,'.'],{cwd:dir});
  cp.execFileSync('unzip',['-q',zip,'-d',copy]);
  cp.execFileSync('python3',['START_FIELD.py','--verify-only'],{cwd:copy});
  const files=fs.readFileSync(path.join(copy,'FILES_SHA256.txt'),'utf8').trim().split('\n').map(x=>x.split('  ')[1]);
  for(const f of files)assert(fs.readFileSync(path.join(copy,f)).equals(fs.readFileSync(path.join(dir,f))));
  result.checks.push('extracted bytes equal served package');
  const manifest=JSON.parse(fs.readFileSync(path.join(copy,'moit-build.json')));
  // Interception can be bypassed by a controlling worker. Keep the fixture
  // on the HTTP boundary, and serve the actual extracted files.
  server=cp.spawn('python3',[path.resolve(__dirname,'v33-sw-isolated.py'),copy,flag],{stdio:'inherit'});
  let ok=false;
  for(let i=0;i<80;i++){try{if((await fetch(origin+'/__moit_field_health')).ok){ok=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
  assert(ok,'isolated verified field server');
  // Network interception changes native reload/cache behaviour. A closed
  // proxy blocks external traffic while the loopback server stays reachable.
  ctx=await engine.launchPersistentContext(path.join(tmp,'profile'),{headless:true,serviceWorkers:'allow',...(name==='chromium'?{args:['--proxy-server=http://127.0.0.1:9','--proxy-bypass-list=127.0.0.1;localhost']}:{proxy:{server:'http://127.0.0.1:9',bypass:'127.0.0.1,localhost'}})});
  p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>result.errors.push(String(e)));p.on('dialog',d=>d.type()==='beforeunload'?d.accept():d.dismiss());
  const ready=()=>p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
  await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'domcontentloaded'});await ready();
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.equal(await p.evaluate(()=>document.querySelector('meta[name=moit-build-id]').content),manifest.id);
  result.checks.push('controller and generation');
  // Prove that this profile can already navigate through its active worker
  // before disconnecting. Controller acquisition alone does not prove that.
  result.stage='first controlled document';
  const online=await p.goto(origin+'/index.html?v3Primary=1&controlled=1',{waitUntil:'domcontentloaded'});
  assert(online?.ok()&&online.fromServiceWorker(),'online worker navigation');
  await ready();result.checks.push('verified online worker response');
  const select=()=>p.evaluate(async()=>{
   const s=document.getElementById('directorateSelect');s.value='صيرة (كريتر)';s._moitPreviousScope=s.value;s.dispatchEvent(new Event('change',{bubbles:true}));
   await refreshCentralGasAgents(false,true);
  });
  const wait=()=>p.waitForFunction(()=>getGasAgentsForDirectorate('صيرة (كريتر)').some(a=>a.agentId==='TEST-SW-01'));
  result.stage='online selection';await select();await wait();
  assert(await p.evaluate(()=>MoitV3Primary.flushCurrent()));result.checks.push('online selection and durable form');
  result.stage='deny all HTTP';fs.writeFileSync(flag,'blocked');
  assert.equal((await fetch(origin+'/index.html?v3Primary=1')).status,503);
  await p.evaluate(()=>{window.__oldDocumentV33=true;});
  result.stage='offline event';
  await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
  result.stage='offline document';const r=await p.reload({waitUntil:'domcontentloaded'});result.viaWorker=r?.fromServiceWorker();
  assert(r?.ok()&&r.request().isNavigationRequest(),'offline navigation HTTP');
  assert(await p.evaluate(async id=>{
   const active=navigator.serviceWorker.controller,reg=await navigator.serviceWorker.getRegistration();
   const cache=await caches.open('moit-aden-gh-'+id);
   return !!active&&active.state==='activated'&&reg?.active?.scriptURL===active.scriptURL&&!window.__oldDocumentV33&&
    document.querySelector('meta[name=moit-build-id]').content===id&&!!await cache.match(new URL('index.html',location.href));
  },manifest.id),'controlled new offline document and verified cache');
  // Firefox can lack the Chromium protocol flag. Require the origin to be
  // down AND the actual document bytes to come from the verified generation.
  const body=await r.body();assert(body.equals(fs.readFileSync(path.join(copy,'index.html'))),'offline HTML mismatch');
  assert(r.fromServiceWorker(),'worker navigation evidence');
  assert.equal((await fetch(origin+'/index.html?v3Primary=1')).status,503);
  result.stage='offline boot';await ready();result.stage='offline selection';
  await select();await wait();assert(await p.evaluate(()=>!navigator.onLine&&!!navigator.serviceWorker.controller));
  result.checks.push('offline worker navigation, 89 prices and matching public agent');
  assert(await p.evaluate(()=>getGasAgentsForDirectorate('صيرة (كريتر)').some(a=>a.agentId==='TEST-SW-01'&&a.phone==='770000012'&&a.addr==='موقع اختباري')),'business projection offline');
  result.checks.push('authorized business fields via offline worker');
  assert.deepEqual(result.errors,[]);result.status='PASS';
 }catch(e){result.status='FAIL';result.error=String(e.stack);if(p)result.state=await p.evaluate(()=>({online:navigator.onLine,sw:!!navigator.serviceWorker.controller,ready:document.readyState,primary:window.MoitV3Primary?.info().phase,scope:document.getElementById('directorateSelect')?.value,count:document.getElementById('gasDirAgentsDatalist')?.options.length})).catch(()=>null);throw e;}
 finally{fs.writeFileSync(path.join(out,name+'-sw.json'),JSON.stringify(result));if(ctx)await ctx.close();if(server&&server.exitCode===null){const closed=new Promise(r=>server.once('close',r));server.kill();await closed;}fs.rmSync(tmp,{recursive:true,force:true});}
};
