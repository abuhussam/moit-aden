/* MOIT v54.4.1: verified, isolated static generations. */
'use strict';
const BUILD='__MOIT_BUILD_ID__', GENERATED=!BUILD.startsWith('__MOIT_');
const VERSION=GENERATED?BUILD:'v54.4.1-source', PREFIX='moit-aden-gh-', CACHE=PREFIX+VERSION;
const CORE=['index.html','ops.html','analytics-v54.js','hybrid-v54.js','closure-v54.js','auto-update-v54.js','ai-client-v54.7.js','manifest.json','manifest-ops.json','icon-192.png','icon-512.png'];
const ROOT=new URL('./',self.registration.scope).pathname;
const URLS=new Map(CORE.map(x=>[new URL(x,self.registration.scope).pathname,x]));
const MANIFEST=new URL('moit-build.json',self.registration.scope);
const load=url=>fetch(new Request(url,{cache:'no-store',credentials:'same-origin'}));
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function installBuild(){
 let manifest=null;
 if(GENERATED){const r=await load(MANIFEST);if(!r.ok)throw Error('MANIFEST_HTTP');manifest=await r.json();if(manifest.id!==BUILD||!manifest.files||CORE.some(p=>!/^[a-f0-9]{64}$/.test(manifest.files[p]||'')))throw Error('MANIFEST_MISMATCH')}
 const cache=await caches.open(CACHE);
 try{
  for(const path of CORE){const url=new URL(path,self.registration.scope),r=await load(url);if(!r.ok||r.type==='opaque')throw Error('CORE_HTTP '+path);
   if(manifest&&hex(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer()))!==manifest.files[path])throw Error('CORE_HASH '+path);
   await cache.put(url.href,r)}
  if(GENERATED){const r=await load(MANIFEST);if(!r.ok||(await r.json()).id!==BUILD)throw Error('BUILD_CHANGED')}
 }catch(e){await caches.delete(CACHE);throw e}
}
self.addEventListener('install',e=>e.waitUntil(installBuild()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const own=(await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE);
 // Keep the immediately previous generation; never delete unrelated storage.
 await Promise.all(own.slice(0,-1).map(k=>caches.delete(k)));
})()));
const list=async()=>(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>{try{const u=new URL(c.url);return u.origin===self.location.origin&&u.pathname.startsWith(ROOT)}catch(_){return false}});
const same=(a,b)=>a.length===b.length&&a.every(x=>b.some(y=>y.id===x.id));
let running=false,lastRound=-Infinity;
function vote(client,type,round){return new Promise(resolve=>{
 const ch=new MessageChannel();let done=false;
 const finish=ok=>{if(done)return;done=true;clearTimeout(timer);ch.port1.close();resolve(ok)};
 const timer=setTimeout(()=>finish(false),4000);
 ch.port1.onmessage=e=>finish(e.data?.round===round&&e.data?.ok===true);
 try{client.postMessage({type,protocol:1,round},[ch.port2])}catch(_){finish(false)}
})}
async function activateIfSafe(source){
 if(running||Date.now()-lastRound<15000)return;running=true;lastRound=Date.now();let clients=[],round='';
 try{
  clients=await list();if(!source||!clients.some(c=>c.id===source.id)||!clients.length)return;
  round=VERSION+'-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const a=await Promise.all(clients.map(c=>vote(c,'MOIT_UPDATE_PREPARE',round)));
  if(a.some(v=>!v)||!same(clients,await list()))return;
  const b=await Promise.all(clients.map(c=>vote(c,'MOIT_UPDATE_COMMIT',round)));
  if(b.some(v=>!v)||!same(clients,await list()))return;
  await self.skipWaiting();round='';
 }finally{if(round)for(const c of clients)try{c.postMessage({type:'MOIT_UPDATE_ABORT',protocol:1,round})}catch(_){}running=false}
}
self.addEventListener('message',e=>{if(e.data?.type==='MOIT_UPDATE_REQUEST'&&e.data.protocol===1)e.waitUntil(activateIfSafe(e.source))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin)return;
 const path=u.pathname===ROOT?new URL('index.html',self.registration.scope).pathname:u.pathname;
 if(!URLS.has(path))return;
 let cacheName=CACHE;
 if(u.search){const id=u.searchParams.get('moit_build');if(Array.from(u.searchParams).length===1&&id&&/^[a-f0-9]{16}$/.test(id)&&path.endsWith('.js'))cacheName=PREFIX+id;else if(e.request.mode!=='navigate')return}
 const key=new URL(URLS.get(path),self.registration.scope).href;
 e.respondWith(caches.match(key,{cacheName}).then(r=>r||Response.error()));
});
