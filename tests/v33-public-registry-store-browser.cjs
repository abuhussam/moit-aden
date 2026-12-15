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
async function qualify(name,engine,origin){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'moit-v33-g1-')),checks=[],errors=[];
 let ctx,p;
 async function launch(){ctx=await engine.launchPersistentContext(profile,{headless:true,serviceWorkers:'block'});await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin);await p.waitForFunction(()=>!!window.MoitV33PublicRegistry);}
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
 checks.push(...second);assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({browser:name,sourceSha:process.env.GITHUB_SHA||null,checks,errors,scope:'standalone G1 unit; not integrated application acceptance'},null,2));console.log('G1_STORE_PASS '+name+' '+checks.length+' checks');
 }catch(e){fs.writeFileSync(path.join(out,name+'-failure.json'),JSON.stringify({checks,errors,error:String(e)},null,2));throw e;}
 finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true});}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{const failures=[];for(const [n,e] of [['chromium',chromium],['firefox',firefox]]){try{await qualify(n,e,origin);}catch(x){failures.push(n+': '+String(x));}}assert.deepEqual(failures,[]);}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
