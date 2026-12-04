'use strict';
// Real browser IndexedDB persistence and actual AI adapter, intercepted transport only.
const {chromium,firefox}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.join(__dirname,'..');
const assets={'/':'<!doctype html><meta charset="utf-8"><script src="/ai-client-v54.7.js"></script><script src="/moit-task-journal-v56.js"></script>'};
for(const f of ['ai-client-v54.7.js','moit-task-journal-v56.js'])assets['/'+f]=fs.readFileSync(path.join(root,f),'utf8');
const server=http.createServer((req,res)=>{if(!Object.hasOwn(assets,req.url)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',req.url==='/'?'text/html':'application/javascript');res.end(assets[req.url]);});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'moit-journal-'));let ctx;const checks=[];
  const open=async()=>{ctx=await engine.launchPersistentContext(profile,{headless:true});await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());const p=ctx.pages()[0]||await ctx.newPage();await p.goto(origin);return p;};
  const init=async p=>p.evaluate(async()=>{window.authed=true;window.cfg={endpoint:'https://example.invalid/exec',scope:'ADMIN',kind:'PUBLIC_GAS',current:()=>authed};window.j=await MoitTaskJournal56.create(cfg);window.id='GAS-test123456';});
  const check=async(p,label,fn)=>{assert.equal(await p.evaluate(fn),true,name+': '+label);checks.push(label);};
  try{
   let p=await open();await init(p);
   await check(p,'seed existing outbox',async()=>{await new Promise((resolve,reject)=>{const r=indexedDB.open('MOIT_Durable_Outbox_v548',1);r.onupgradeneeded=()=>r.result.createObjectStore('state',{keyPath:'id'});r.onsuccess=()=>{const db=r.result,t=db.transaction('state','readwrite');t.objectStore('state').put({id:'queue',raw:'[]',revision:7});t.oncomplete=()=>{db.close();resolve()};t.onerror=reject;};r.onerror=reject;});return true;});
   await check(p,'source and page persistence',async()=>{const source=new Blob(['source'],{type:'application/pdf'}),blob=new Blob(['page'],{type:'image/png'});window.x=await j.start({id,source,context:{visitDate:'2026-12-04'},pages:[{id:'gas-page-1',blob},{id:'gas-page-2',blob}]});return x.rev===1&&x.sourceHash.length===64;});
   await check(p,'actual client blocks network when durable pre-dispatch write fails',async()=>{
    let generated=0;const client=MoitAi547.create({post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};generated++;throw Error('UNEXPECTED_DISPATCH');}});
    try{await client.run({action:'gemini_vision',aiJobId:id,aiPageId:'gas-page-1'},{session:'fixture-session',scope:'ADMIN',current:()=>true,attest:()=>true,beforeDispatch:async()=>{throw Object.assign(Error('storage failure'),{code:'DRAFT_STORAGE_FAILED'});}});return false;}catch(e){return e.code==='DRAFT_STORAGE_FAILED'&&generated===0&&(await j.load(id)).pages[0].state==='pending';}
   });
   await check(p,'actual transport sees durable identity before generation',async()=>{
    let calls=0,receipt;const client=MoitAi547.create({post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};calls++;const saved=await j.load(id);if(saved.pages[0].requestId!==d.aiRequestId||saved.pages[0].state!=='running')throw Error('NOT_DURABLE');return {status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:JSON.stringify({qty:0,phone:null})};}});
    const v=await client.run({action:'gemini_vision',aiJobId:id,aiPageId:'gas-page-1'},{session:'fixture-session',scope:'ADMIN',current:()=>true,attest:()=>true,beforeDispatch:async r=>{receipt=r;x=await j.beforeDispatch(id,x.rev,r.pageId,r.requestId);}});
    x=await j.outcome(id,x.rev,'gas-page-1',receipt,{state:'complete',result:JSON.parse(v.text)});x=await j.saveReview(id,x.rev,{rows:[{agent:'تعديل يدوي',qty:0,phone:null}]});return calls===1&&!j.view(x).canCommit;
   });
   await check(p,'store second request before simulated browser interruption',async()=>{x=await j.beforeDispatch(id,x.rev,'gas-page-2','AI-1234567890123-test123456');return x.pages[1].state==='running';});
   await p.reload();await init(p);
   await check(p,'reload restores completed, edited and uncertain pages',async()=>{x=await j.load(id);return await x.source.text()==='source'&&await x.pages[0].blob.text()==='page'&&x.pages[0].result.qty===0&&x.pages[0].result.phone===null&&x.review.rows[0].agent==='تعديل يدوي'&&j.view(x).pages[1].state==='unknown'&&!j.view(x).canCommit;});
   await check(p,'unknown page never regenerated',async()=>{try{await j.beforeDispatch(id,x.rev,'gas-page-2','AI-1234567890123-other123456');return false;}catch(e){return e.code==='DRAFT_DISPATCH_BLOCKED';}});
   await check(p,'foreign receipt rejected',async()=>{try{await j.outcome(id,x.rev,'gas-page-2',{requestId:'wrong',jobId:id,pageId:'gas-page-2'},{state:'complete',result:{qty:1}});return false;}catch(e){return e.code==='DRAFT_RECEIPT_MISMATCH';}});
   await check(p,'cross scope and backend isolation',async()=>{const a=await MoitTaskJournal56.create({...cfg,scope:'المعلا'}),b=await MoitTaskJournal56.create({...cfg,endpoint:'https://other.invalid/exec'});return (await a.load(id))===null&&(await b.list()).length===0&&(await j.list()).join()===id;});
   const q=await ctx.newPage();await q.goto(origin);await init(q);
   await check(q,'second tab reads same revision',async()=>{x=await j.load(id);return x.rev===5;});
   await check(p,'edit committed locally',async()=>{x=await j.saveReview(id,x.rev,{rows:[{agent:'مراجعة ثانية',qty:0,phone:null}]});return x.rev===6;});
   await check(q,'stale tab cannot overwrite',async()=>{try{await j.saveReview(id,x.rev,{rows:[]});return false;}catch(e){return e.code==='DRAFT_CONFLICT';}});
   await check(p,'no session tokens in drafts',async()=>{try{await j.saveReview(id,x.rev,{sessionToken:'fixture'});return false;}catch(e){return e.code==='DRAFT_SECRET';}});
   await check(p,'auth loss blocks access',async()=>{authed=false;try{await j.load(id);return false;}catch(e){return e.code==='AUTH_REQUIRED';}finally{authed=true;}});
   await ctx.close();ctx=null;p=await open();await init(p);
   await check(p,'full browser process restart retains data',async()=>{x=await j.load(id);return x.rev===6&&x.review.rows[0].agent==='مراجعة ثانية'&&j.view(x).pages[1].state==='unknown';});
   await check(p,'matching simulated delayed result can complete',async()=>{const pg=x.pages[1];x=await j.outcome(id,x.rev,pg.id,{requestId:pg.requestId,jobId:id,pageId:pg.id},{state:'complete',result:{qty:100}});return j.view(x).canCommit;});
   await check(p,'commit lock and exact receipt',async()=>{const expected={operationId:'OP-test123456',reportId:'REP-test123456',payloadHash:'a'.repeat(64),directorate:'المعلا',visitDate:'2026-12-04',revision:2};x=await j.markCommit(id,x.rev,expected);if(j.view(x).canCommit)return false;try{await j.confirmCommit(id,x.rev,{...expected,payloadHash:'b'.repeat(64),status:'success',state:'COMMITTED',auditLogged:true,evidenceFailedCount:0});return false;}catch(e){if(e.code!=='DRAFT_RECEIPT_MISMATCH')return false;}await j.confirmCommit(id,x.rev,{...expected,status:'success',state:'COMMITTED',auditLogged:true,evidenceFailedCount:0});return (await j.load(id))===null;});
   await check(p,'original report outbox unchanged',async()=>new Promise((resolve,reject)=>{const r=indexedDB.open('MOIT_Durable_Outbox_v548',1);r.onsuccess=()=>{const db=r.result,t=db.transaction('state'),g=t.objectStore('state').get('queue');g.onsuccess=()=>{const ok=g.result.revision===7&&g.result.raw==='[]';db.close();resolve(ok);};g.onerror=reject;};r.onerror=reject;}));
   console.log(JSON.stringify({browser:name,passed:checks.length,checks,fixtureOnly:true,realBrowser:true,realProviderCalls:0,productionWrites:0}));
  }finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true});}
 }}finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
