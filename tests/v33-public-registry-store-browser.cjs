'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),{chromium,firefox}=require('playwright');
const source=fs.readFileSync('v33-public-registry-store.js'),out='v33-g1-store-evidence';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'){res.writeHead(405);return res.end();}
 if(req.url==='/store.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(source);}
 if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'none'"});return res.end('<!doctype html><meta charset="utf-8"><script src="/store.js"></script>');}
 res.writeHead(404);res.end();
});
// Poll through the browser protocol rather than Playwright's in-page
// waitForFunction implementation, which can use string evaluation.
// Keep script-src 'self' unchanged. No arbitrary sleep-as-success.
async function waitPredicate(page,predicate,label,timeout=30000){
 const deadline=Date.now()+timeout;
 do{if(await page.evaluate(predicate))return;await new Promise(r=>setTimeout(r,25));}while(Date.now()<deadline);
 throw Error('PREDICATE_TIMEOUT '+label);
}
async function qualify(name,engine,origin){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'moit-v33-g1-')),checks=[],errors=[];
 let ctx,p;
 async function launch(){ctx=await engine.launchPersistentContext(profile,{headless:true,serviceWorkers:'block'});await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin);await waitPredicate(p,()=>!!window.MoitV33PublicRegistry,'store loaded');}
 try{
 await launch();
 const first=await p.evaluate(async()=>{
  const M=MoitV33PublicRegistry,A=M.SCOPES[0],B=M.SCOPES[3],N=M.NAMES,C=M.BUSINESS,ns='test_namespace';
  const s=M.create({namespace:ns,allowBusinessContacts:true}),s2=M.create({namespace:ns,allowBusinessContacts:true});
  const results=[];function check(id,condition){if(!condition)throw Error('ASSERT '+id);results.push(id);}
  const row=(scope,id,type='showroom')=>({agentId:id,directorate:scope,name:'اسم اصطناعي '+id,revision:1,status:'ACTIVE',type});
  const env=(scope,id,contract=C)=>({status:'success',enabled:true,contract,rows:[{...row(scope,id),...(contract===C?{addr:'عنوان اصطناعي',phone:'770000001'}:{})}]});
  const save=async(store,scope,e)=>store.commit(scope,e,await store.begin(scope));
  check('missing-not-empty',(await s.read(A)).status==='NO_CACHE');
  check('commit-complete',(await save(s,A,env(A,'A'))).status==='COMMITTED');
  check('business-projection',(await s.read(A)).snapshot.rows[0].phone==='770000001');
  check('second-scope',(await save(s,B,env(B,'B'))).status==='COMMITTED');
  check('scope-isolation',(await s.read(A)).snapshot.rows[0].agentId==='A'&&(await s.read(B)).snapshot.rows[0].agentId==='B');
  const noContact=M.create({namespace:ns});check('local-policy-names-only',!('phone' in (await noContact.read(A)).snapshot.rows[0]));noContact.close();
  const separate=M.create({namespace:'other_namespace'});check('namespace-isolation',(await separate.read(A)).status==='NO_CACHE');separate.close();
  for(const [id,e] of [
   ['reject-private-field',{...env(A,'X'),rows:[{...env(A,'X').rows[0],phone2:'private'}]}],
   ['reject-wrong-scope',env(B,'X')],
   ['reject-duplicate-identity',{...env(A,'X'),rows:[env(A,'X').rows[0],env(A,'X').rows[0]]}],
   ['reject-partial-envelope',{status:'success',enabled:true,contract:C}],
   ['reject-invalid-phone',{...env(A,'X'),rows:[{...env(A,'X').rows[0],phone:'<script>'}]}]
  ]){let rejected=false;try{await save(s,A,e);}catch{rejected=true;}check(id,rejected&&(await s.read(A)).snapshot.rows[0].agentId==='A');}
  const old=await s.begin(A),latest=await s2.begin(A);
  check('newer-cross-instance-commit',(await s2.commit(A,env(A,'A2'),latest)).status==='COMMITTED');
  check('late-cross-instance-rejected',(await s.commit(A,env(A,'A_OLD'),old)).status==='STALE_TICKET'&&(await s.read(A)).snapshot.rows[0].agentId==='A2');
  const secondTabPending=await s2.begin(B);
  check('policy-downgrade',(await save(s,A,env(A,'A3',N))).status==='COMMITTED');
  check('all-scope-contact-scrub',(await s.read(B)).snapshot.contract===N&&!('addr' in (await s.read(B)).snapshot.rows[0])&&(await s.read(B)).snapshot.rows[0].agentId==='B');
  check('pre-downgrade-flight-rejected',(await s2.commit(B,env(B,'STALE'),secondTabPending)).status==='STALE_TICKET');
  const before=await s.read(A);
  // Starting a failed network request does not mutate the snapshot.
  await s.begin(A);check('failed-refresh-retains-date',JSON.stringify(await s.read(A))===JSON.stringify(before));
  const e={status:'success',enabled:true,contract:N,rows:[]};
  check('confirmed-empty-commit',(await save(s,B,e)).status==='COMMITTED'&&(await s.read(B)).status==='CONFIRMED_EMPTY');
  // Restore a known fixture for browser restart.
  await save(s,B,env(B,'B_FINAL',N));s.close();s2.close();
  return results;
 });
 checks.push(...first);
 await ctx.close();ctx=null;await launch();
 const second=await p.evaluate(async()=>{
  const M=MoitV33PublicRegistry,A=M.SCOPES[0],B=M.SCOPES[3],ns='test_namespace';
  const s=M.create({namespace:ns,allowBusinessContacts:true}),results=[];
  function check(id,x){if(!x)throw Error('ASSERT '+id);results.push(id);}
  check('persistent-profile-A',(await s.read(A)).snapshot.rows[0].agentId==='A3');
  check('persistent-profile-B',(await s.read(B)).snapshot.rows[0].agentId==='B_FINAL');
  const oldNow=Date.now;try{Date.now=()=>oldNow()+86400000*60;check('no-age-expiration',(await s.read(A)).status==='CACHED');}finally{Date.now=oldNow;}
  const pending=await s.begin(B);check('explicit-policy-revocation',(await s.invalidate(A,await s.begin(A),'FEATURE_DISABLED')).status==='INVALIDATED');
  check('revocation-purges-all-scopes',(await s.read(A)).status==='NO_CACHE'&&(await s.read(B)).status==='NO_CACHE');
  const e={status:'success',enabled:true,contract:M.NAMES,rows:[{agentId:'LATE',directorate:B,name:'اختبار',revision:1,status:'ACTIVE',type:'agent'}]};
  check('revocation-blocks-late-write',(await s.commit(B,e,pending)).status==='STALE_TICKET');
  check('authorized-new-read-after-revocation',(await s.commit(B,e,await s.begin(B))).status==='COMMITTED');
  const unavailable=M.create({namespace:'unavailable',indexedDB:null});check('idb-unavailable-distinguished',(await unavailable.read(A)).status==='CACHE_UNAVAILABLE');unavailable.close();
  // Deliberately corrupt only the synthetic snapshot via real IndexedDB.
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open(M.DB,M.VERSION);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite'),store=tx.objectStore('snapshots'),req=store.get(ns+'|'+B);req.onsuccess=()=>{const r=req.result;r.rows[0].name='tampered';store.put(r);};tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});db.close();
  check('corruption-fail-closed',(await s.read(B)).status==='CACHE_CORRUPT');s.close();
  return results;
 });
 checks.push(...second);
 // Two pages in the same persistent browser profile, not just two JS objects.
 const tab=await ctx.newPage();tab.on('pageerror',e=>errors.push(String(e)));await tab.goto(origin);
 try{
  await p.evaluate(async()=>{
   const M=MoitV33PublicRegistry,A=M.SCOPES[0],ns='cross_tab';
   const s=M.create({namespace:ns,allowBusinessContacts:true});window.testStore=s;window.notices=[];
   s.subscribe(e=>window.notices.push(e));
   const env={status:'success',enabled:true,contract:M.BUSINESS,rows:[{agentId:'CROSS',directorate:A,name:'اختبار',revision:1,status:'ACTIVE',type:'showroom',addr:'عنوان اختبار',phone:'770000001'}]};
   if((await s.commit(A,env,await s.begin(A))).status!=='COMMITTED')throw Error('setup failed');
  });
  await tab.evaluate(async()=>{
   const M=MoitV33PublicRegistry,s=M.create({namespace:'cross_tab',allowBusinessContacts:true});window.testStore=s;window.notices=[];
   s.subscribe(e=>window.notices.push(e));
   if((await s.read(M.SCOPES[0])).snapshot.rows[0].phone!=='770000001')throw Error('cross-tab read failed');
  });
  checks.push('actual-cross-tab-read');
  // Suspend real SHA verification after the first readonly transaction,
  // then commit a revocation on another page before releasing the digest.
  await p.evaluate(()=>{
   const M=MoitV33PublicRegistry,subtle=crypto.subtle,original=subtle.digest.bind(subtle);
   let release;const gate=new Promise(r=>release=r);
   window.releaseDigest=()=>{Object.defineProperty(subtle,'digest',{configurable:true,value:original});release();};
   window.digestStarted=false;
   Object.defineProperty(subtle,'digest',{configurable:true,value:async(...args)=>{window.digestStarted=true;await gate;return original(...args);}});
   window.pendingRead=window.testStore.read(M.SCOPES[0]);
  });
  await waitPredicate(p,()=>window.digestStarted===true,'digest started');
  const revoked=await tab.evaluate(async()=>{const M=MoitV33PublicRegistry,A=M.SCOPES[0];return (await window.testStore.invalidate(A,await window.testStore.begin(A),'FEATURE_DISABLED')).status;});
  assert.equal(revoked,'INVALIDATED');
  await waitPredicate(p,()=>window.notices.some(e=>e.kind==='policy'&&Object.keys(e).sort().join(',')==='kind,scope'),'remote policy notice');
  await p.evaluate(()=>window.releaseDigest());
  assert.deepEqual(await p.evaluate(()=>window.pendingRead),{status:'NO_CACHE'});
  checks.push('actual-cross-tab-policy-notice-metadata-only','revocation-during-digest-does-not-expose-stale-data');
  await p.evaluate(()=>window.testStore.close());await tab.evaluate(()=>window.testStore.close());
 }finally{await tab.close();}
 const faultChecks=await p.evaluate(async()=>{
  const M=MoitV33PublicRegistry,A=M.SCOPES[0],ns='fault_transaction',store=M.create({namespace:ns,allowBusinessContacts:true});
  const ids=[],events=[];store.subscribe(e=>events.push(e));
  const assert=(id,x)=>{if(!x)throw Error('FAULT_ASSERT '+id);ids.push(id);};
  const env=id=>({status:'success',enabled:true,contract:M.NAMES,rows:[{agentId:id,directorate:A,name:'وكيل اختبار '+id,revision:1,status:'ACTIVE',type:'agent'}]});
  await store.commit(A,env('INITIAL'),await store.begin(A));
  // First successful same-policy commit consumes its own ticket, atomically.
  const once=await store.begin(A);
  assert('ticket-first-commit',(await store.commit(A,env('COMMITTED'),once)).status==='COMMITTED');
  const noticeCount=events.length;
  assert('ticket-replay-refused',(await store.commit(A,env('DUPLICATE'),once)).status==='STALE_TICKET'&&(await store.read(A)).snapshot.rows[0].agentId==='COMMITTED');
  assert('replay-cannot-revoke',(await store.invalidate(A,once,'FEATURE_DISABLED')).status==='STALE_TICKET'&&events.length===noticeCount);
  const before=JSON.stringify(await store.read(A)),originalPut=IDBObjectStore.prototype.put;
  // Use native IDB and intentionally abort the real transaction after the
  // snapshot write was scheduled. This verifies atomic rollback, not a mock.
  let scheduled=false,failed=false;
  const abortTicket=await store.begin(A);
  try{
   IDBObjectStore.prototype.put=function(...args){const request=originalPut.apply(this,args);if(this.name==='snapshots'){scheduled=true;this.transaction.abort();}return request;};
   try{await store.commit(A,env('ABORTED'),abortTicket);}catch{failed=true;}
  }finally{IDBObjectStore.prototype.put=originalPut;}
  assert('native-write-abort-rejected',scheduled&&failed);
  assert('native-abort-preserves-exact-snapshot',JSON.stringify(await store.read(A))===before&&events.length===noticeCount);
  // Inject the browser quota exception at the write boundary after other
  // transaction requests have been scheduled. Not a real exhausted disk.
  const quotaTicket=await store.begin(A);let quota=false,quotaReached=false;
  try{
   IDBObjectStore.prototype.put=function(...args){if(this.name==='snapshots'){quotaReached=true;throw new DOMException('synthetic quota fault','QuotaExceededError');}return originalPut.apply(this,args);};
   try{await store.commit(A,env('QUOTA'),quotaTicket);}catch(e){quota=e.name==='QuotaExceededError';}
  }finally{IDBObjectStore.prototype.put=originalPut;}
  assert('injected-quota-propagates',quotaReached&&quota);
  assert('quota-preserves-exact-snapshot',JSON.stringify(await store.read(A))===before&&events.length===noticeCount);
  assert('fresh-transaction-after-fault',(await store.commit(A,env('RECOVERED'),await store.begin(A))).status==='COMMITTED'&&(await store.read(A)).snapshot.rows[0].agentId==='RECOVERED');
  const remove=IDBObjectStore.prototype.delete;let fault=false;
  try{
   IDBObjectStore.prototype.delete=function(...args){if(this.name==='snapshots')throw Error('INJECT_DELETE');return remove.apply(this,args);};
   try{await store.invalidate(A,await store.begin(A),'FEATURE_DISABLED');}catch(e){fault=e.code==='REVOCATION_PURGE_PENDING';}
  }finally{IDBObjectStore.prototype.delete=remove;}
  const reopened=M.create({namespace:ns});
  assert('purge-abort-reopen-denied',fault&&(await reopened.read(A)).status==='NO_CACHE');
  const B=M.SCOPES[1],other=env('OTHER');other.rows[0].directorate=B;
  assert('reauthorization-purges-other-snapshots',(await reopened.commit(B,other,await reopened.begin(B))).status==='COMMITTED'&&(await reopened.read(A)).status==='NO_CACHE');reopened.close();
  // No destructive reset on unsupported version. Test a blocked-open signal
  // via an injected IDB factory, not an assertion of native onblocked.
  const blocked=M.create({namespace:'blocked_fixture',indexedDB:{open(){const req={};queueMicrotask(()=>req.onblocked());return req;}}});
  assert('blocked-open-fails-closed',(await blocked.read(A)).code==='IDB_BLOCKED');blocked.close();
  store.close();
  // Use a unique, disposable database, never upgrade the application DB.
  const name='test-upgrade-'+crypto.randomUUID();
  const open=v=>new Promise((resolve,reject)=>{const r=indexedDB.open(name,v);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const incumbent=await open(1);let notice=0;
  incumbent.onversionchange=()=>notice++;
  const waiting=M.create({namespace:'realblocked',indexedDB:{open:()=>indexedDB.open(name,2)}});
  const refusal=await waiting.read(A);incumbent.close();waiting.close();
  assert('native-onsite-blocked',notice===1&&refusal.code==='IDB_BLOCKED');
  const upgraded=await open(2);upgraded.close();
  const independent='test-upgrade-'+crypto.randomUUID();
  const v1=M.create({namespace:'versioncheck',indexedDB:{open:()=>indexedDB.open(independent,1)}});
  const wasEmpty=await v1.read(A);
  const v2=await new Promise((resolve,reject)=>{const r=indexedDB.open(independent,2);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('connection not released on versionchange'));});
  assert('native-versionchange-releases-and-refuses-downgrade',wasEmpty.status==='NO_CACHE'&&v2.version===2&&(await v1.read(A)).status==='CACHE_UNAVAILABLE');v2.close();v1.close();
  return ids;
 });
 checks.push(...faultChecks);
 await require('./v33-two-tabs.cjs')(ctx,p,origin,checks);
 const performanceRows=await p.evaluate(async()=>{
  const M=MoitV33PublicRegistry,results=[];
  const stats=xs=>{const s=[...xs].sort((a,b)=>a-b);return {p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1],max:s[s.length-1],samples:s.length};};
  for(const size of [30,100,422,1000]){
   const ns='perf_'+size,s=M.create({namespace:ns,allowBusinessContacts:true}),commits=[],warm=[],cold=[];
   for(const scope of M.SCOPES){
    const env={status:'success',enabled:true,contract:M.BUSINESS,rows:Array.from({length:size},(_,i)=>({agentId:'ID_'+i,directorate:scope,name:'وكيل اختبار '+i,revision:1,status:'ACTIVE',type:i%7===0?'showroom':'agent',addr:'عنوان اختبار '+i,phone:'770000001'}))};
    const start=performance.now();const result=await s.commit(scope,env,await s.begin(scope));commits.push(performance.now()-start);if(result.status!=='COMMITTED')throw Error('PERF_COMMIT');
   }
   for(let i=0;i<30;i++){const scope=M.SCOPES[i%8],start=performance.now(),r=await s.read(scope);warm.push(performance.now()-start);if(r.status!=='CACHED'||r.snapshot.rows.length!==size||r.snapshot.directorate!==scope)throw Error('PERF_WARM');}
   s.close();
   for(let i=0;i<30;i++){const scope=M.SCOPES[i%8],start=performance.now(),store=M.create({namespace:ns,allowBusinessContacts:true}),r=await store.read(scope);cold.push(performance.now()-start);store.close();if(r.status!=='CACHED'||r.snapshot.rows.length!==size||r.snapshot.directorate!==scope)throw Error('PERF_COLD');}
   results.push({size,scopes:8,commitMs:stats(commits),warmReadMs:stats(warm),coldOpenReadMs:stats(cold)});
  }
  return results;
 });
 checks.push('all-eight-scopes-workload-30-100-422-1000');
 fs.writeFileSync(path.join(out,name+'-performance.json'),JSON.stringify({browser:name,sourceSha:process.env.GITHUB_SHA||null,scope:'standalone IDB open/read/validate/hash/recheck; not DOM or full application p95; one run',results:performanceRows},null,2));
 console.log('G1_STORE_PERFORMANCE '+name+' '+JSON.stringify(performanceRows));
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({browser:name,sourceSha:process.env.GITHUB_SHA||null,checks,errors,scope:'standalone G1 unit; not integrated application acceptance'},null,2));console.log('G1_STORE_PASS '+name+' '+checks.length+' checks');
 }catch(e){fs.writeFileSync(path.join(out,name+'-failure.json'),JSON.stringify({checks,errors,error:String(e)},null,2));throw e;}
 finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true});}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{const failures=[];for(const [n,e] of [['chromium',chromium],['firefox',firefox]]){try{await qualify(n,e,origin);}catch(x){failures.push(n+': '+String(x));}}assert.deepEqual(failures,[]);}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
