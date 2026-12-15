'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(dir,'sw.js'),'utf8'), updater=fs.readFileSync(path.join(dir,'auto-update-v54.js'),'utf8');
const ROOT='https://moit.test/', A='1111111111111111', B='2222222222222222', C='3333333333333333';
const CORE=['index.html','ops.html','analytics-v54.js','hybrid-v54.js','closure-v54.js','auto-update-v54.js','ai-client-v54.7.js','manifest.json','manifest-ops.json','icon-192.png','icon-512.png'];
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function fixture(id,shared=false){const assets=Object.fromEntries(CORE.map(p=>[p,(shared&&!p.endsWith('.html')?'shared':id)+':'+p]));return {id,assets,files:Object.fromEntries(CORE.map(p=>[p,sha(assets[p])]))}}
function harness(shared=false){let state=fixture(A,shared),offline=false,corrupt=null,skips=0,claims=0,clients=[],events={},stores=new Map(),requests=[];
const norm=x=>typeof x==='string'?x:x.url;
function cache(name){if(!stores.has(name))stores.set(name,new Map());const m=stores.get(name);return {match:async k=>m.get(norm(k))?.clone(),put:async(k,r)=>m.set(norm(k),r.clone()),keys:async()=>[...m.keys()].map(k=>new Request(k)),delete:async k=>m.delete(norm(k))}}
const caches={open:async n=>cache(n),has:async n=>stores.has(n),keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n),match:async(k,{cacheName})=>stores.get(cacheName)?.get(norm(k))?.clone()};
const self={registration:{scope:ROOT},location:{origin:ROOT.slice(0,-1)},clients:{matchAll:async()=>clients,claim:async()=>{claims++}},skipWaiting:async()=>{skips++},addEventListener:(k,f)=>events[k]=f};
const fetch=async req=>{requests.push(req);if(offline)throw Error('offline');const p=new URL(req.url).pathname.slice(1);if(p==='moit-build.json')return new Response(JSON.stringify({id:state.id,files:state.files}));return new Response(state.assets[p]+(p===corrupt?'CORRUPT':''))};
new Function('self','caches','fetch','crypto',source)(self,caches,fetch,crypto.webcrypto);
function fire(k,e={}){let p;events[k]({...e,waitUntil:v=>p=v,respondWith:v=>p=v});return p}
const nav=(p='index.html',id='client')=>fire('fetch',{request:{url:ROOT+p,method:'GET',mode:'navigate'},resultingClientId:id});
const asset=(id,clientId='client')=>fire('fetch',{request:{url:ROOT+'analytics-v54.js'+(id?'?moit_build='+id:''),method:'GET',mode:'cors'},clientId});
return {fire,nav,asset,stores,requests,skips:()=>skips,claims:()=>claims,set:(id,bad=null)=>{state=fixture(id,shared);corrupt=bad},offline:v=>offline=v,clients:v=>clients=v};}
(async()=>{let n=0;const ok=(x,label)=>{assert.ok(x,label);n++;console.log('PASS '+label)};const h=harness();
await h.fire('install');ok(h.skips()===1,'verified install activates without voting');await h.fire('activate');ok(h.claims()===1,'verified worker claims clients before readiness');let identity=null;await h.fire('message',{data:{type:'MOIT_WORKER_ID'},ports:[{postMessage:m=>identity=m}]});ok(identity?.worker==='silent-v6'&&identity.protocol===6&&identity.assetTimeoutMs===120000,'worker identity handshake');ok((await (await h.nav()).text())===A+':index.html','initial verified navigation');ok(h.requests.every(r=>r.cache==='no-store'),'manifest and asset revalidation');
h.clients([{id:'legacy',url:ROOT}]);h.set(B);ok(await (await h.nav('ops.html','new')).text()===B+':ops.html','new navigation independent of legacy client');ok(await (await h.asset(A)).text()===A+':analytics-v54.js','old versioned JS');ok(await (await h.asset(null,'new')).text()===B+':analytics-v54.js','unversioned resource pinned by navigation');
h.set(C,'analytics-v54.js');ok(await (await h.nav()).text()===B+':index.html','hash failure falls back');ok(!h.stores.get('moit-aden-gh-'+C)?.has(ROOT+'__moit_internal__/verified'),'bad generation not published');
h.offline(true);ok(await (await h.nav()).text()===B+':index.html','offline fallback');h.offline(false);h.set(C);ok(await (await h.nav()).text()===C+':index.html','reconnect updates');h.set(A);ok(await (await h.nav()).text()===A+':index.html','rollback to compatible generation');
for(let i=4;i<9;i++){const id=String(i).repeat(16);h.set(id);ok(await (await h.nav()).text()===id+':index.html','latest '+id);ok(await (await h.asset(B)).text()===B+':analytics-v54.js','old generation still available '+id)}
ok(h.skips()===1&&h.claims()===1,'all application releases use one worker installation and activation');
// Shared discovery does not stage files or announce a merely observed manifest.
// The installed waiting worker may be asked to retry activation only after
// validating the entire installed generation, never on arbitrary messages.
const waiting=harness();await waiting.fire('install');let ack=null;
const handoff=(source,protocol=6)=>waiting.fire('message',{data:{type:'MOIT_VERIFIED_ACTIVATION_V6',worker:'silent-v6',protocol},source,ports:[{postMessage:m=>ack=m}]});
const scoped={id:'scope-client',type:'window',url:ROOT+'index.html'};
await handoff({...scoped,url:'https://other.test/index.html'});ok(ack?.accepted===false&&waiting.skips()===1,'foreign handoff cannot activate worker');
await handoff(scoped,4);ok(ack?.accepted===false&&waiting.skips()===1,'wrong protocol handoff denied');
await handoff(scoped);ok(ack?.accepted===true&&ack.build===A&&waiting.skips()===2&&waiting.claims()===0,'verified waiting worker acknowledges activation request not active claim');
waiting.stores.get('moit-aden-gh-'+A).set(ROOT+'analytics-v54.js',new Response('corrupt installed asset'));
await handoff(scoped);ok(ack?.accepted===false&&ack.code==='INSTALL_GENERATION_UNVERIFIED'&&waiting.skips()===2,'corrupt installed generation cannot request activation');
await assert.rejects(waiting.fire('activate'),/INCOMPLETE_ACTIVATION/);ok(waiting.claims()===0,'corrupt installed generation cannot claim clients');

const sharedDiscovery=harness(true);await sharedDiscovery.fire('install');await sharedDiscovery.fire('activate');
const notices=[];sharedDiscovery.clients([{id:'a',url:ROOT,postMessage:m=>notices.push(m)},{id:'b',url:ROOT+'ops.html',postMessage:m=>notices.push(m)},{id:'foreign',url:'https://other.test/',postMessage:()=>{throw Error('foreign client')}}]);
sharedDiscovery.set(B);const discoveryStart=sharedDiscovery.requests.length;
const requestManifest=()=>sharedDiscovery.fire('fetch',{request:{url:ROOT+'moit-build.json',method:'GET',cache:'no-store',mode:'cors'}});
const manifests=await Promise.all([requestManifest(),requestManifest(),requestManifest()]);
ok((await Promise.all(manifests.map(r=>r.json()))).every(m=>m.id===B)&&sharedDiscovery.requests.length-discoveryStart===1&&notices.length===0,'three tabs share one cheap manifest fetch without staging or premature notice');
let broadcastResult=null;await sharedDiscovery.fire('message',{data:{type:'MOIT_VERIFY_BUILD'},source:{id:'a'},ports:[{postMessage:m=>broadcastResult=m}]});
ok(broadcastResult?.verified===B&&notices.length===2&&notices.every(m=>m.type==='MOIT_RELEASE_READY'&&m.id===B),'only verified generation announced to both scoped clients');
sharedDiscovery.set(C,'ops.html');await sharedDiscovery.fire('message',{data:{type:'MOIT_VERIFY_BUILD'},source:{id:'a'},ports:[{postMessage:m=>broadcastResult=m}]});
ok(broadcastResult?.state==='fallback'&&notices.length===2&&broadcastResult.failure?.code==='HASH_MISMATCH'&&broadcastResult.failure.asset==='ops.html','corrupt generation never announced; precise safe failure reason');
const recovery=harness();await recovery.fire('install');await recovery.fire('activate');recovery.set(B);
let status=null;await recovery.fire('message',{data:{type:'MOIT_VERIFY_BUILD'},source:{id:'client'},ports:[{postMessage:m=>status=m}]});ok(status?.state==='ready'&&status.verified===B,'manual recovery verifies latest');
const damaged=recovery.stores.get('moit-aden-gh-'+B);damaged.set(ROOT+'analytics-v54.js',new Response('corrupt cache'));
await recovery.fire('message',{data:{type:'MOIT_VERIFY_BUILD'},source:{id:'client'},ports:[{postMessage:m=>status=m}]});ok(status?.state==='ready'&&await (await recovery.asset(B)).text()===B+':analytics-v54.js','manual repair of damaged same build');
recovery.set(C,'ops.html');await recovery.fire('message',{data:{type:'MOIT_VERIFY_BUILD'},source:{id:'client'},ports:[{postMessage:m=>status=m}]});ok(status?.state==='fallback'&&status.verified===B,'manual recovery refuses corrupt deployment');
recovery.offline(true);await recovery.fire('message',{data:{type:'MOIT_VERIFY_BUILD'},source:{id:'client'},ports:[{postMessage:m=>status=m}]});ok(status?.state==='fallback'&&status.verified===B,'manual offline recovery preserves verified fallback');
damaged.set(ROOT+'ops.html',new Response('corrupt offline cache'));
await recovery.fire('message',{data:{type:'MOIT_VERIFY_BUILD'},source:{id:'client'},ports:[{postMessage:m=>status=m}]});ok(status?.state==='fallback'&&status.verified===A,'corrupt offline fallback rejected in favor of older verified build');
ok(await (await recovery.nav('ops.html')).text()===A+':ops.html','navigation honors repaired fallback selection');
const reused=harness(true);await reused.fire('install');await reused.fire('activate');reused.set(B);const before=reused.requests.length;await reused.nav();
const paths=reused.requests.slice(before).map(r=>new URL(r.url).pathname.slice(1));ok(paths.filter(p=>p!=='moit-build.json').sort().join(',')==='index.html,ops.html','unchanged assets rehashed and reused, only 2 of 11 downloaded');
ok(await (await reused.asset(B)).text()==='shared:analytics-v54.js','reused asset matches manifest');
ok(reused.requests.every(r=>new URL(r.url).searchParams.get('moit_verify_worker')==='silent-v6'),'network verification uses revision-specific URL');
ok(reused.requests.filter(r=>new URL(r.url).pathname.endsWith('index.html')).every(r=>[A,B].includes(new URL(r.url).searchParams.get('moit_verify_generation'))),'asset transport tied to immutable generation');
let v6Result;await reused.fire('message',{data:{type:'MOIT_VERIFY_BUILD_V6'},source:{id:'a'},ports:[{postMessage:m=>v6Result=m}]});
ok(v6Result?.state==='ready'&&v6Result.worker==='silent-v6'&&v6Result.protocol===6&&v6Result.verified===B,'strict revision-bound verification handshake');
ok(!source.includes('__MOIT_BUILD_ID__')&&source.includes("WORKER_REV='silent-v6'"),'worker source independent of generated build ID');
ok((await h.asset('9999999999999999')).type==='error','unknown build fails closed');for(const [url,method] of [[ROOT+'api','GET'],[ROOT+'index.html','POST'],['https://script.google.com/exec','GET'],[ROOT+'analytics-v54.js?x=1','GET']])ok(h.fire('fetch',{request:{url,method,mode:'cors'}})===undefined,'does not intercept '+method+' '+url);
const f=harness();f.set(A,'ops.html');await assert.rejects(f.fire('install'));ok(f.skips()===0,'corrupt install cannot activate');
const events={},docEvents={},windowEvents={},posted=[],intervals=[];let checks=0,register=0;const sw={controller:{postMessage:m=>posted.push(m)},register:async(_,o)=>{register++;assert.equal(o.updateViaCache,'none');return {update:async()=>checks++}},addEventListener:(k,f)=>events[k]=f};const doc={readyState:'complete',querySelector:()=>({content:A}),addEventListener:(k,f)=>docEvents[k]=f};const win={addEventListener:(k,f)=>windowEvents[k]=f};new Function('navigator','document','window','location','setInterval',updater)({serviceWorker:sw,onLine:true},doc,win,{protocol:'https:',hostname:'moit.test',reload(){throw Error('unexpected reload')}},f=>intervals.push(f));await new Promise(r=>setImmediate(r));events.controllerchange();ok(register===1&&checks===1&&posted.every(m=>m.type==='MOIT_BUILD_PIN'&&m.build===A),'silent registration/check and controller change no reload');
ok(!/moitSwUpdateBar|moitSwUpdateLock|confirm\(|localStorage|indexedDB/.test(updater)&&updater.includes('window.moitPrepareMandatoryUpdate(remote)!==true')&&updater.includes('location.reload()'),'mandatory reload behind page safety gate; no destructive storage mutation');ok(!/localStorage|sessionStorage|indexedDB|MOIT_UPDATE_PREPARE|MOIT_UPDATE_COMMIT/.test(source),'no user storage or legacy voting');
for(const p of ['index.html','ops.html']){const s=fs.readFileSync(path.join(dir,p),'utf8');ok(s.includes('name="moit-build-id" content="__MOIT_BUILD_ID__"')&&s.includes('src="./auto-update-v54.js"'),p+' wiring');ok(!s.includes('initV40SwAutoUpdateWatcher')&&!s.includes("serviceWorker.register('./sw.js')"),p+' no duplicate old watcher');for(const m of s.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);}
const build=fs.readFileSync(path.join(dir,'prepare-hosting.sh'),'utf8');new Function(build.split("node <<'MOIT_BUILD'\n")[1].split("\nMOIT_BUILD")[0]);ok(build.includes("prepare-hosting.sh','firebase.json'")&&build.includes('moit-build.json')&&build.includes('?moit_build='),'content addressed build and versioned assets');
const headers=JSON.parse(fs.readFileSync(path.join(dir,'firebase.json'),'utf8')).hosting.headers;ok(['/sw.js','/moit-build.json','/index.html','/ops.html'].every(p=>headers.some(h=>h.source===p&&h.headers[0].value.includes('no-cache'))),'entry point revalidation');

async function registrationBurst(source,failFirst=false){
 const winEvents={},docEvents={},intervals=[],pending=[],posted=[];let registrations=0,updates=0;
 const registration={update:async()=>{updates++}};
 const sw={controller:{postMessage:m=>posted.push(m)},register:(_p,o)=>{if(o.updateViaCache!=='none')throw Error('updateViaCache');registrations++;return new Promise((resolve,reject)=>pending.push({resolve,reject}));},addEventListener:()=>{}};
 const win={addEventListener:(k,f)=>winEvents[k]=f},doc={readyState:'loading',querySelector:()=>({content:'1111111111111111'}),addEventListener:(k,f)=>docEvents[k]=f};
 const flush=async()=>{for(let i=0;i<24;i++)await Promise.resolve();};
 new Function('navigator','document','window','location','setInterval',source)({serviceWorker:sw,onLine:true},doc,win,{protocol:'https:',hostname:'moit.test'},f=>intervals.push(f));
 for(let i=0;i<8;i++)winEvents[['online','focus','pageshow'][i%3]]();
 await flush();const burst=registrations;
 if(failFirst){pending.splice(0).forEach(p=>p.reject(Error('offline')));await flush();winEvents.online();await flush();}
 pending.splice(0).forEach(p=>p.resolve(registration));await flush();
 const afterRecovery=registrations;winEvents.load();intervals[0]();await flush();
 const afterLoad=registrations;pending.splice(0).forEach(p=>p.resolve(registration));await flush();
 return {burst,afterRecovery,afterLoad,updates,pins:posted.length};
}
const burstResult=await registrationBurst(updater);ok(burstResult.burst===1&&burstResult.afterLoad===1&&burstResult.updates===1,'registration single flight under eight concurrent events and late load');
const retryResult=await registrationBurst(updater,true);ok(retryResult.burst===1&&retryResult.afterRecovery===2&&retryResult.afterLoad===2&&retryResult.updates===1,'registration failure releases single flight for recovery');
// A registration promise resolving does not certify installation. Use the real
// updater source and a controlled lifecycle, not a substitute success flag.
async function startupLifecycle(){
 const events={},docEvents={},ticks=[],calls=[];let now=100000,online=true;
 const desired='https://moit.test/sw.js?moit_worker=silent-v6';
 const installing={scriptURL:desired,state:'installing'};
 const reg={active:null,installing,waiting:null,update:async()=>calls.push('update')};
 const sw={controller:null,register:async(url,opts)=>{assert.equal(url,'./sw.js?moit_worker=silent-v6');assert.equal(opts.updateViaCache,'none');calls.push('register');return reg;},addEventListener:(k,f)=>events[k]=f};
 const win={addEventListener:(k,f)=>events[k]=f},doc={readyState:'loading',querySelector:()=>({content:A}),addEventListener:(k,f)=>docEvents[k]=f};
 const nav={serviceWorker:sw,get onLine(){return online;}};
 new Function('navigator','document','window','location','setInterval','Date',updater)(nav,doc,win,{protocol:'https:',hostname:'moit.test'},f=>ticks.push(f),{now:()=>now});
 const flush=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
 const count=()=>calls.filter(x=>x==='register').length;
 await flush();
 ok(count()===1,'worker registers before delayed document load');
 // Actual progress must not trigger competing register/update calls.
 now+=20000;ticks[1]();await flush();
 doc.readyState='complete';events.load();await flush();
 ok(count()===1&&!calls.includes('update'),'in-flight target installation is not interrupted by update or late load');
 // Browser may make the installing worker redundant after register resolves.
 installing.state='redundant';reg.installing=null;
 now+=20000;ticks[1]();await flush();
 ok(count()===2,'abandoned registration is retried by normal scheduler without reload');
 // A bounded retry is independent of the release discovery backoff.
 now+=5000;ticks[1]();await flush();
 ok(count()===2,'abandoned recovery respects 15-second retry bound');
 // Offline must not add registrations.
 online=false;now+=20000;ticks[1]();await flush();
 ok(count()===2,'abandoned recovery does not register while offline');
 // Once desired installation resumes, no competing registration is allowed.
 online=true;reg.installing={scriptURL:desired,state:'installing'};
 now+=20000;ticks[1]();await flush();
 ok(count()===2,'target installation progress prevents repeat recovery');
}
await startupLifecycle();

// Native-shaped waiting-worker fixture: the updater must contact waiting
// directly, must not treat acknowledgement as activation, and must retry
// only at the existing bounded cadence. No forced reload or cache deletion.
async function waitingLifecycle(){
 const events={},docEvents={},ticks=[],sent=[],registrations=[];let now=100000,online=true;
 const desired='https://moit.test/sw.js?moit_worker=silent-v6';
 const old={scriptURL:'https://moit.test/sw.js',state:'activated',postMessage:m=>sent.push({target:'old',type:m.type})};
 const waiting={scriptURL:desired,state:'installed',postMessage:(m,ports)=>{
  sent.push({target:'waiting',type:m.type,ports:ports?.length??0,build:m.build});
  if(m.type==='MOIT_BUILD_PIN'){
   assert.equal(ports?.length??0,0,'pin is one-way');
   assert.equal(m.build,A,'pin preserves page generation');
   return;
  }
  if(m.type==='MOIT_VERIFIED_ACTIVATION_V6'){
   assert.equal(m.worker,'silent-v6');
   assert.equal(m.protocol,6);
   assert.equal(typeof ports?.[0]?.send,'function','handoff requires reply port');
   queueMicrotask(()=>ports[0].send({accepted:true,code:'ACTIVATION_REQUESTED',worker:'silent-v6',protocol:6,build:A}));
   return;
  }
  if(m.type==='MOIT_WORKER_ID'){
   assert.equal(typeof ports?.[0]?.send,'function','identity requires reply port');
   queueMicrotask(()=>ports[0].send({worker:'silent-v6',protocol:6,assetTimeoutMs:120000,manifestTimeoutMs:15000}));
   return;
  }
  throw Error('UNEXPECTED_FIXTURE_MESSAGE:'+m.type);
 }};
 const reg={active:old,installing:null,waiting,update:async()=>{throw Error('unexpected update during waiting');}};
 const sw={controller:old,register:async(url)=>{registrations.push(url);return reg;},addEventListener:(k,f)=>events[k]=f};
 const win={addEventListener:(k,f)=>events[k]=f},doc={readyState:'complete',querySelector:()=>({content:A}),addEventListener:(k,f)=>docEvents[k]=f};
 class Channel{constructor(){this.port1={close(){}};this.port2={send:data=>this.port1.onmessage?.({data})};}}
 new Function('navigator','document','window','location','setInterval','Date','MessageChannel',updater)({serviceWorker:sw,get onLine(){return online;}},doc,win,{protocol:'https:',hostname:'moit.test',reload(){throw Error('unexpected reload')}},f=>ticks.push(f),{now:()=>now},Channel);
 const flush=async()=>{for(let i=0;i<50;i++)await Promise.resolve();};
 const count=()=>sent.filter(x=>x.target==='waiting'&&x.type==='MOIT_VERIFIED_ACTIVATION_V6').length;
 assert.throws(()=>waiting.postMessage({type:'MOIT_VERIFIED_ACTIVATION_V6',worker:'silent-v6',protocol:4},[{send(){}}]));
 assert.throws(()=>waiting.postMessage({type:'MOIT_VERIFIED_ACTIVATION_V6',worker:'silent-v6',protocol:6}),/handoff requires reply port/);
 assert.throws(()=>waiting.postMessage({type:'MOIT_BUILD_PIN',build:A},[{send(){}}]),/pin is one-way/);
 assert.throws(()=>waiting.postMessage({type:'UNEXPECTED'}),/UNEXPECTED_FIXTURE_MESSAGE/);
 sent.length=0;
 await flush();ok(count()===1&&registrations.length===1,'waiting worker gets direct handoff message without re-registering');
 ok(win.MoitUpdate54.status().worker.activationState==='REQUEST_ACCEPTED'&&sw.controller===old,'waiting acknowledgement is not active-controller proof');
 now+=5000;ticks[1]();await flush();ok(count()===1,'waiting retry bounded');
 online=false;now+=20000;ticks[1]();await flush();ok(count()===1,'offline handoff suppressed');
 online=true;now+=5000;ticks[1]();await flush();ok(count()===2&&registrations.length===1,'stuck waiting activation gets bounded explicit retry');
 waiting.state='activated';reg.waiting=null;reg.active=waiting;sw.controller=waiting;events.controllerchange();await flush();
 ok(win.MoitUpdate54.status().worker.activationState==='ACTIVE','only actual controller change marks active');
 ok(sent.some(x=>x.target==='waiting'&&x.type==='MOIT_BUILD_PIN'&&x.ports===0&&x.build===A),'controllerchange pins the current generation without a reply port');
 now+=20000;ticks[1]();await flush();ok(count()===2,'no activation retry after actual controller transfer');
}
await waitingLifecycle();


// Deterministic page-side mandatory update contract, with real promise sequencing.
const gateEvents={},gateIntervals=[],store=new Map();let now=100000,remote=B,safe=false,online=true,reloads=0,verifyState='ready',writes=0,fetches=0,verifications=0;
let mockProtocol=6;
const gateSw={controller:{postMessage(m,ports){if(m.type==='MOIT_WORKER_ID'){queueMicrotask(()=>ports[0].send({worker:'silent-v'+mockProtocol,protocol:mockProtocol}));}else if(m.type==='MOIT_VERIFY_BUILD_V6'){verifications++;queueMicrotask(()=>ports[0].send({state:verifyState,remote,verified:verifyState==='ready'?remote:A,worker:'silent-v6',protocol:6}));}}},register:async()=>({update:async()=>{}}),addEventListener(){}};
class MockChannel{constructor(){this.port1={onmessage:null,close(){}};this.port2={send:data=>this.port1.onmessage?.({data})}}}
const gateDoc={readyState:'complete',querySelector:q=>q.startsWith('meta')?{content:A}:null,querySelectorAll:()=>[],addEventListener:(k,f)=>gateEvents[k]=f};
const gateWin={fetch:async()=>{fetches++;return {ok:true,json:async()=>({id:remote})}},addEventListener(){},moitPrepareMandatoryUpdate:()=>{writes++;return safe}};
const gateNav={serviceWorker:gateSw,get onLine(){return online},connection:{effectiveType:'4g'}};
new Function('navigator','document','window','location','setInterval','sessionStorage','MessageChannel','Date',updater)(gateNav,gateDoc,gateWin,{protocol:'https:',hostname:'moit.test',reload(){reloads++}},f=>gateIntervals.push(f),{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},MockChannel,{now:()=>now});
remote=A;await gateWin.MoitUpdate54.enforce();ok(fetches===1&&verifications===0&&reloads===0,'unchanged release requires only manifest request');
now+=15000;gateIntervals[1]();ok(fetches===1,'normal connection skips unnecessary 15 second tick');
gateNav.connection.effectiveType='2g';now+=30000;gateIntervals[1]();ok(fetches===1,'slow connection extends discovery interval');
gateNav.connection.effectiveType='4g';remote=B;await gateWin.MoitUpdate54.enforce();ok(reloads===0&&writes===1,'dirty or busy page refuses mandatory reload');
const afterStage=fetches;now+=5000;gateIntervals[1]();ok(verifications===1&&writes===2&&fetches===afterStage&&gateWin.MoitUpdate54.status().reason==='PAGE_SAFETY_GATE','local pending gate retries without network requests');
now+=6000;remote=C;safe=true;verifyState='fallback';await gateWin.MoitUpdate54.enforce();ok(reloads===0&&writes===2,'unverified release never reloads');
const afterFailure=fetches;now+=6000;await gateWin.MoitUpdate54.enforce();ok(fetches===afterFailure,'failed verification backs off rather than competing for bandwidth');
now+=30000;verifyState='ready';online=false;await gateWin.MoitUpdate54.enforce();ok(reloads===0,'offline mandatory update deferred');
online=true;now+=6000;gateEvents.input();await gateWin.MoitUpdate54.enforce();ok(reloads===0&&fetches===afterFailure,'active typing defers even network discovery');
now+=9000;await gateWin.MoitUpdate54.enforce();ok(reloads===1&&writes===3,'verified idle release automatically reloads after page safety gate');
now+=20000;await gateWin.MoitUpdate54.enforce();ok(reloads===1,'single reload in same document');
// Independently prove a staged release applies on slow links without a new manifest poll.
now+=200000;remote=B;safe=false;online=true;let slowReloads=0;const slowStore=new Map();const slowWin={...gateWin,fetch:async()=>{fetches++;return {ok:true,json:async()=>({id:remote})}}};const slowIntervals=[];gateNav.connection.effectiveType='2g';new Function('navigator','document','window','location','setInterval','sessionStorage','MessageChannel','Date',updater)(gateNav,gateDoc,slowWin,{protocol:'https:',hostname:'moit.test',reload(){slowReloads++}},f=>slowIntervals.push(f),{getItem:k=>slowStore.get(k)||null,setItem:(k,v)=>slowStore.set(k,v)},MockChannel,{now:()=>now});
await slowWin.MoitUpdate54.enforce();ok(slowWin.MoitUpdate54.status().pending===B&&slowReloads===0,'slow link stages verified generation while gate closed');const stagedFetches=fetches;safe=true;now+=5000;slowIntervals[1]();ok(slowReloads===1&&fetches===stagedFetches,'verified pending release activates on local tick despite two-minute network polling');
// The recipient trusts only the active worker and still honors the page gate.
now+=200000;safe=false;let peerReloads=0,peerFetches=0,peerWrites=0;const peerEvents={},peerTicks=[],peerStore=new Map();
const peerWorker={postMessage(){}},peerSw={controller:peerWorker,register:async()=>({update:async()=>{}}),addEventListener:(k,f)=>peerEvents[k]=f};
const peerWin={fetch:async()=>{peerFetches++;throw Error('unexpected discovery')},addEventListener(){},moitPrepareMandatoryUpdate:()=>{peerWrites++;return safe;}};
new Function('navigator','document','window','location','setInterval','sessionStorage','MessageChannel','Date',updater)({serviceWorker:peerSw,onLine:true},gateDoc,peerWin,{protocol:'https:',hostname:'moit.test',reload(){peerReloads++}},f=>peerTicks.push(f),{getItem:k=>peerStore.get(k)||null,setItem:(k,v)=>peerStore.set(k,v)},MockChannel,{now:()=>now});
peerEvents.message({source:{},data:{type:'MOIT_RELEASE_READY',worker:'silent-v6',protocol:6,id:B,at:now}});
peerEvents.message({source:peerWorker,data:{type:'MOIT_RELEASE_READY',worker:'silent-v6',protocol:6,id:B,at:now-31000}});
ok(peerWin.MoitUpdate54.status().pending===null&&peerWrites===0,'foreign and stale worker messages ignored');
peerEvents.message({source:peerWorker,data:{type:'MOIT_RELEASE_READY',worker:'silent-v6',protocol:6,id:B,at:now}});
ok(peerReloads===0&&peerWin.MoitUpdate54.status().pending===B&&peerWrites===1,'verified peer broadcast respects page safety gate');
now+=5000;safe=true;peerTicks[1]();
ok(peerReloads===1&&peerFetches===0,'peer tab applies verified update without independent network request');
now+=35000;peerTicks[1]();ok(peerReloads===1,'stalled navigation waits for cooldown before retry');
now+=25000;peerTicks[1]();ok(peerReloads===2&&peerFetches===0,'stalled navigation resumes automatically after cooldown');
// A modern app temporarily controlled by the old worker may not start a
// legacy verification or reload. It must request a worker upgrade instead.
now+=200000;mockProtocol=4;remote=B;let oldReloads=0,upgradeChecks=0;
const oldRegistrations=[];const oldSw={controller:{...gateSw.controller,scriptURL:'https://moit.test/sw.js'},register:async(url,options)=>{oldRegistrations.push({url,options});return {update:async()=>{upgradeChecks++}}},addEventListener(){}};
const oldWin={...gateWin,fetch:async()=>({ok:true,json:async()=>({id:remote})})};
const beforeOld=verifications;
new Function('navigator','document','window','location','setInterval','sessionStorage','MessageChannel','Date',updater)({...gateNav,serviceWorker:oldSw},gateDoc,oldWin,{protocol:'https:',hostname:'moit.test',reload(){oldReloads++}},()=>{}, {getItem:()=>null,setItem:()=>{}},MockChannel,{now:()=>now});
await oldWin.MoitUpdate54.enforce();await new Promise(r=>setImmediate(r));
ok(oldReloads===0&&verifications===beforeOld&&oldRegistrations.some(x=>x.url==='./sw.js?moit_worker=silent-v6'&&x.options.scope==='./'&&x.options.updateViaCache==='none')&&oldWin.MoitUpdate54.status().reason==='WORKER_PROTOCOL','legacy verification is never delegated; desired protocol URL is explicitly registered');
mockProtocol=6;
// Primary-only navigation reservation uses the existing local scheduler tick;
// never turns an unconfirmed generation into a reload. Mock only the platform.
now+=200000;remote=B;safe=true;let primaryReloads=0,primaryWrites=0,primaryReady=false;
const primaryBody={inert:false},primaryDoc={...gateDoc,body:primaryBody},primaryStore=new Map(),primaryTicks=[];
const primaryHead={headId:'tab:fixture',scope:'fixture',draftId:'tab:fixture',generation:2,revision:2};
const primaryWin={...gateWin,MoitV3Primary:{info:()=>({confirmed:primaryReady,dirty:!primaryReady,pending:0,tabId:primaryHead.headId}),head:()=>primaryHead},moitPrepareMandatoryUpdate:()=>{primaryWrites++;return primaryReady;}};
new Function('navigator','document','window','location','setInterval','sessionStorage','MessageChannel','Date',updater)(gateNav,primaryDoc,primaryWin,{protocol:'https:',hostname:'moit.test',reload(){assert.equal(primaryBody.inert,true);primaryReloads++;}},f=>primaryTicks.push(f),{getItem:k=>primaryStore.get(k)||null,setItem:(k,v)=>primaryStore.set(k,v)},MockChannel,{now:()=>now});
await primaryWin.MoitUpdate54.enforce();ok(primaryReloads===0&&primaryWrites===0&&!primaryBody.inert,'primary stage waits for local decision tick');
now+=5000;primaryTicks[1]();ok(primaryReloads===0&&primaryWrites===1&&!primaryBody.inert&&!primaryStore.has('MOIT_MANDATORY_RELOAD_V1'),'dirty primary refuses reload without interaction lock');
primaryReady=true;now+=5000;primaryTicks[1]();
ok(primaryReloads===1&&primaryWrites===3&&primaryBody.inert&&JSON.parse(primaryStore.get('MOIT_MANDATORY_RELOAD_V1')).primaryHead.generation===2,'primary lock rechecks gate and records exact confirmed head before navigation');
now+=35000;primaryTicks[1]();ok(!primaryBody.inert&&primaryReloads===1,'stalled primary navigation releases interaction lock and respects cooldown');
console.log(JSON.stringify({passed:n,failed:0,scope:'Node VM worker/cache mock and source/build checks; no real API calls'}));})().catch(e=>{console.error(e);process.exitCode=1});
