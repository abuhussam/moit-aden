/* MOIT v56.7: revision-bound verification transport and verified generations; clients own reload safety. */
'use strict';
// Stable across application deployments. Change only when the worker protocol changes.
const WORKER_REV='silent-v6', WORKER_PROTOCOL=6, MANIFEST_TIMEOUT_MS=15000, ASSET_TIMEOUT_MS=120000;
const PREFIX='moit-aden-gh-', META='moit-aden-update-meta-v2';
const CORE=['index.html','ops.html','analytics-v54.js','hybrid-v54.js','closure-v54.js','auto-update-v54.js','ai-client-v54.7.js','manifest.json','manifest-ops.json','icon-192.png','icon-512.png'];
const SCOPE=self.registration.scope, ROOT=new URL(SCOPE).pathname;
const at=p=>new URL(p,SCOPE).href, paths=new Map(CORE.map(p=>[new URL(p,SCOPE).pathname,p]));
const valid=id=>typeof id==='string'&&/^[a-f0-9]{16}$/.test(id);
const marker=at('__moit_internal__/verified'), latest=at('__moit_internal__/latest');
const installKey=at('__moit_internal__/install/'+WORKER_REV);
const pinKey=id=>at('__moit_internal__/pin/'+encodeURIComponent(id));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function readJSON(cache,key){try{const r=await cache.match(key);return r?await r.json():null}catch(_){return null}}
const json=o=>new Response(JSON.stringify(o),{headers:{'Content-Type':'application/json'}});
// Generation-bound network URLs separate asset transport from legacy
// requests and from navigation/cache lookup. The canonical cache keys and
// manifest digests remain unchanged. Consume the native body exactly once;
// the deadline covers both headers and complete bytes, not just fetch().
function transportError(code,p,elapsed){const e=Error(code);e.transport={code,asset:p,elapsedMs:Math.max(0,elapsed),worker:WORKER_REV};return e;}
async function load(p,generation=null){
 const started=Date.now(),limit=p==='moit-build.json'?MANIFEST_TIMEOUT_MS:ASSET_TIMEOUT_MS;
 const url=new URL(at(p));
 url.searchParams.set('moit_verify_worker',WORKER_REV);
 if(valid(generation))url.searchParams.set('moit_verify_generation',generation);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),limit);
 try{
  const r=await fetch(new Request(url.href,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:ctrl.signal}));
  if(!r.ok||r.type==='opaque')throw transportError('HTTP',p,Date.now()-started);
  const bytes=await r.arrayBuffer();
  // Abort may race with EOF. Do not commit bytes after our deadline.
  if(ctrl.signal.aborted)throw transportError('DEADLINE',p,Date.now()-started);
  const headers=new Headers(r.headers);
  // The network body is already decoded. Do not retain wire framing or
  // compressed-byte lengths on the newly materialized response.
  for(const name of ['content-encoding','content-length','transfer-encoding'])headers.delete(name);
  return new Response(bytes,{status:r.status,statusText:r.statusText,headers});
 }catch(err){
  if(err?.transport)throw err;
  throw transportError(ctrl.signal.aborted?'DEADLINE':'TRANSPORT',p,Date.now()-started);
 }finally{clearTimeout(timer);}
}
function failureInfo(err){
 if(err?.transport)return err.transport;
 const message=String(err?.message||'');
 const hashAsset=CORE.find(p=>message==='HASH '+p);
 return {code:hashAsset?'HASH_MISMATCH':['BUILD_ID_REUSED','DEPLOY_CHANGED','MANIFEST','VERIFY'].includes(message)?message:'VERIFY_INTERNAL',asset:hashAsset||null,worker:WORKER_REV};
}
async function manifest(){const m=await (await load('moit-build.json')).json();if(!valid(m.id)||!m.files||CORE.some(p=>!/^[a-f0-9]{64}$/.test(m.files[p]||'')))throw Error('MANIFEST');return m}
// Coalesce simultaneous tab discovery; this short cache is only a network hint.
// Verification and navigation still fetch and validate the authoritative manifest.
let discoveryFlight=null,discoveryMemo=null;
function discover(){
 if(discoveryMemo&&Date.now()-discoveryMemo.at<2000)return Promise.resolve(discoveryMemo.value);
 if(discoveryFlight)return discoveryFlight;
 discoveryFlight=manifest().then(value=>{discoveryMemo={value,at:Date.now()};return value;}).finally(()=>{discoveryFlight=null});
 return discoveryFlight;
}
async function announceVerified(id){
 try{const clients=await self.clients.matchAll({type:'window',includeUncontrolled:false});for(const client of clients){try{const u=new URL(client.url);if(u.origin===self.location.origin&&u.pathname.startsWith(ROOT))client.postMessage({type:'MOIT_RELEASE_READY',id,at:Date.now(),worker:WORKER_REV,protocol:WORKER_PROTOCOL});}catch(_){}}}catch(_){}
}
async function complete(id){if(!valid(id)||!await caches.has(PREFIX+id))return false;const c=await caches.open(PREFIX+id);const m=await readJSON(c,marker);return m?.id===id&&(await Promise.all(CORE.map(p=>c.match(at(p))))).every(Boolean)}
async function matchesBytes(r,hash){try{return !!r&&hex(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer()))===hash;}catch(_){return false;}}
async function verifiedCache(id){
 if(!await complete(id))return false;
 const c=await caches.open(PREFIX+id),m=await readJSON(c,marker);
 if(!m?.files||CORE.some(p=>!/^[a-f0-9]{64}$/.test(m.files[p]||'')))return false;
 return (await Promise.all(CORE.map(async p=>matchesBytes(await c.match(at(p)),m.files[p])))).every(Boolean);
}
async function stage(m,verify=false){
 let c=await caches.has(PREFIX+m.id)?await caches.open(PREFIX+m.id):null, old=c?await readJSON(c,marker):null;
 if(old?.id===m.id&&CORE.some(p=>old.files?.[p]!==m.files[p]))throw Error('BUILD_ID_REUSED');
 if(old?.id===m.id&&CORE.every(p=>old.files?.[p]===m.files[p])&&await complete(m.id)&&(!verify||await verifiedCache(m.id))){try{await c.put(marker,json({...old,at:Date.now()}))}catch(_){}return;}
 // An incomplete or damaged same-generation cache is not a valid fallback.
 if(c&&old?.id===m.id)await c.delete(marker);
 // Download and verify before publishing any resources or the completion marker.
 const previous=await lastComplete(),prior=previous&&previous!==m.id?await caches.open(PREFIX+previous):null,priorMeta=prior?await readJSON(prior,marker):null;
 const responses=await Promise.all(CORE.map(async p=>{
  // Reuse only bytes whose SHA-256 is verified against the new manifest.
  // This avoids redownloading unchanged assets on slow links.
  if(priorMeta?.files?.[p]===m.files[p]){const oldResponse=await prior.match(at(p));if(await matchesBytes(oldResponse,m.files[p]))return oldResponse;}
  if(c&&old?.files?.[p]===m.files[p]){const cached=await c.match(at(p));if(await matchesBytes(cached,m.files[p]))return cached;}
  const r=await load(p,m.id);if(!await matchesBytes(r,m.files[p]))throw Error('HASH '+p);return r;
 }));
 const end=await manifest();if(end.id!==m.id||CORE.some(p=>end.files[p]!==m.files[p]))throw Error('DEPLOY_CHANGED');
 c=c||await caches.open(PREFIX+m.id);
 for(let i=0;i<CORE.length;i++)await c.put(at(CORE[i]),responses[i]);
 await c.put(marker,json({id:m.id,files:m.files,at:Date.now()}));
}
async function publish(id){const c=await caches.open(META);await c.put(latest,json({id}));}
let serial=Promise.resolve();
function ordered(fn){const p=serial.then(fn,fn);serial=p.catch(()=>{});return p}
// The worker lifecycle is independent of application release IDs. Normal
// deployments change only the manifest and assets, not the controller.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const m=await manifest();await stage(m,true);
 const c=await caches.open(META);await c.put(installKey,json({id:m.id}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const c=await caches.open(META),installed=await readJSON(c,installKey);
 if(!await verifiedCache(installed?.id))throw Error('INCOMPLETE_ACTIVATION');
 await self.clients.claim();
 await publish(installed.id);
})()));
async function lastComplete(){
 try{const c=await caches.open(META),last=await readJSON(c,latest);if(await complete(last?.id))return last.id;const installed=await readJSON(c,installKey);if(await complete(installed?.id))return installed.id}catch(_){}
 // Worker protocol upgrades retain the previous install marker and verified generations.
 try{const candidates=[];for(const k of await caches.keys()){const id=k.startsWith(PREFIX)?k.slice(PREFIX.length):'';if(!valid(id)||!await complete(id))continue;const m=await readJSON(await caches.open(k),marker);candidates.push({id,at:Number.isFinite(m?.at)?m.at:0});}candidates.sort((a,b)=>b.at-a.at);if(candidates.length)return candidates[0].id;}catch(_){}
 return null;
}
async function pin(id,build){if(id&&valid(build)){try{const c=await caches.open(META);await c.put(pinKey(id),json({id:build,at:Date.now()}))}catch(_){/* storage pressure: unknown clients veto cleanup */}}}
async function navigate(p,id){
 let selected=null;
 try{const m=await manifest();await stage(m);selected=m.id;try{await publish(selected)}catch(_){}}catch(_){/* offline / incomplete deployment */}
 if(!selected)selected=await lastComplete();
 if(!selected)return Response.error();
 await pin(id,selected);return (await caches.match(at(p),{cacheName:PREFIX+selected}))||Response.error();
}
// Retain every generation when any client is unknown (including legacy tabs).
// A grace period protects just-created and just-closed navigation reservations.
async function collect(){
 if(self.registration.installing||self.registration.waiting)return;
 const c=await caches.open(META),now=Date.now(),live=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const scoped=live.filter(x=>{try{const u=new URL(x.url);return u.origin===self.location.origin&&u.pathname.startsWith(ROOT)}catch(_){return false}});
 const keep=new Set([(await readJSON(c,latest))?.id,(await readJSON(c,installKey))?.id]);
 for(const client of scoped){const p=await readJSON(c,pinKey(client.id));if(!valid(p?.id))return;keep.add(p.id)}
 for(const req of await c.keys()){if(!req.url.startsWith(at('__moit_internal__/pin/')))continue;const p=await readJSON(c,req);if(valid(p?.id)&&now-p.at<600000)keep.add(p.id);else if(!scoped.some(x=>pinKey(x.id)===req.url))await c.delete(req)}
 // Do not remove any cache while another client has appeared since the census.
 const again=await self.clients.matchAll({type:'window',includeUncontrolled:true});if(again.some(x=>!live.some(y=>x.id===y.id)))return;
 for(const k of await caches.keys()){const id=k.startsWith(PREFIX)?k.slice(PREFIX.length):'';if(!valid(id)||keep.has(id)||self.registration.installing||self.registration.waiting)continue;const m=await readJSON(await caches.open(k),marker);if(m?.id===id&&Number.isFinite(m.at)&&now-m.at>600000)await caches.delete(k)}
}
let verification=null;
function verifyBuild(){
 if(verification)return verification;
 verification=ordered(async()=>{
  let remote=null;
  try{const m=await manifest();remote=m.id;await stage(m,true);if(!await verifiedCache(m.id))throw Error('VERIFY');await publish(m.id);discoveryMemo={value:m,at:Date.now()};await announceVerified(m.id);return {state:'ready',remote,verified:m.id};}
  catch(err){
   const failure=failureInfo(err);
   // Never label a damaged or merely present cache as verified.
   try{const candidates=[await lastComplete(),...(await caches.keys()).filter(k=>k.startsWith(PREFIX)).map(k=>k.slice(PREFIX.length))];for(const id of new Set(candidates)){if(!valid(id))continue;if(await verifiedCache(id)){try{await publish(id)}catch(_){}return {state:'fallback',remote,verified:id,failure};}const c=await caches.open(PREFIX+id);await c.delete(marker);}}catch(_){}
   return {state:'unavailable',remote,verified:null,failure};
  }
 }).finally(()=>{verification=null;});
 return verification;
}
// Installed is not activated. Chromium can retain an incumbent controller
// after the initial install-time skipWaiting call. The waiting worker may
// receive a bounded explicit handoff request from a scoped window. Rehash
// the entire installed generation before requesting activation again.
let handoffFlight=null;
function requestVerifiedHandoff(){
 if(handoffFlight)return handoffFlight;
 handoffFlight=(async()=>{
  const c=await caches.open(META),installed=await readJSON(c,installKey);
  if(!valid(installed?.id)||!await verifiedCache(installed.id))return {accepted:false,code:'INSTALL_GENERATION_UNVERIFIED'};
  await self.skipWaiting();
  return {accepted:true,build:installed.id,code:'ACTIVATION_REQUESTED'};
 })().catch(()=>({accepted:false,code:'ACTIVATION_REQUEST_FAILED'})).finally(()=>{handoffFlight=null;});
 return handoffFlight;
}
let lastGC=0;
self.addEventListener('message',e=>{const d=e.data||{};
 if(d.type==='MOIT_VERIFIED_ACTIVATION_V6'){
  const port=e.ports?.[0];if(!port)return;
  let scoped=false;try{const u=new URL(e.source?.url);scoped=!!e.source?.id&&e.source.type==='window'&&u.origin===self.location.origin&&u.pathname.startsWith(ROOT);}catch(_){}
  const answer=result=>{try{port.postMessage({...result,worker:WORKER_REV,protocol:WORKER_PROTOCOL});}catch(_){}};
  if(!scoped||d.protocol!==WORKER_PROTOCOL||d.worker!==WORKER_REV){answer({accepted:false,code:'ACTIVATION_SCOPE_OR_PROTOCOL'});return;}
  e.waitUntil(requestVerifiedHandoff().then(answer));return;
 }
if(d.type==='MOIT_WORKER_ID'){e.ports?.[0]?.postMessage({worker:WORKER_REV,protocol:WORKER_PROTOCOL,assetTimeoutMs:ASSET_TIMEOUT_MS,manifestTimeoutMs:MANIFEST_TIMEOUT_MS});return;}if((d.type==='MOIT_VERIFY_BUILD'||d.type==='MOIT_VERIFY_BUILD_V6')&&e.source?.id&&e.ports?.[0]){e.waitUntil(verifyBuild().then(result=>{try{e.ports[0].postMessage({...result,worker:WORKER_REV,protocol:WORKER_PROTOCOL});}catch(_){}}));return;}if(d.type!=='MOIT_BUILD_PIN'||!valid(d.build)||!e.source?.id)return;e.waitUntil(ordered(async()=>{await pin(e.source.id,d.build);if(Date.now()-lastGC>60000){lastGC=Date.now();try{await collect()}catch(_){}}}))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;
 // All v56.5+ clients already request this exact manifest; old clients also
 // benefit after worker activation without changing their running script.
 if(u.href===at('moit-build.json')&&e.request.cache==='no-store'){e.respondWith(discover().then(json,()=>Response.error()));return;}
 const p=paths.get(u.pathname===ROOT?new URL('index.html',SCOPE).pathname:u.pathname);if(!p)return;
 if(e.request.mode==='navigate'&&(p==='index.html'||p==='ops.html')){e.respondWith(ordered(()=>navigate(p,e.resultingClientId)));return}
 const id=u.searchParams.get('moit_build');if(u.search&&(!valid(id)||Array.from(u.searchParams).length!==1||!p.endsWith('.js')))return;
 e.respondWith((async()=>{let build=id;if(!build){try{const c=await caches.open(META);build=(await readJSON(c,pinKey(e.clientId)))?.id}catch(_){} }build=valid(build)?build:await lastComplete();if(!build)return Response.error();return (await caches.match(at(p),{cacheName:PREFIX+build}))||Response.error()})());
});
