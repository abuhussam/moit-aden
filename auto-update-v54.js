/* MOIT v56.5: verified mandatory application updates with page-owned safety gate. */
(function(){
'use strict';
if(!('serviceWorker' in navigator)||!(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))return;
const sw=navigator.serviceWorker, build=document.querySelector('meta[name="moit-build-id"]')?.content;
const valid=id=>typeof id==='string'&&/^[a-f0-9]{16}$/.test(id);
let verifying=null;
function verify(){
 if(verifying)return verifying;
 verifying=(async()=>{
  if(!sw.controller)return {state:'uncontrolled',current:valid(build)?build:null,remote:null,verified:null};
  const worker=sw.controller;
  return new Promise(resolve=>{
   const ch=new MessageChannel();let finished=false,timer;
   const finish=result=>{if(finished)return;finished=true;clearTimeout(timer);ch.port1.close();resolve({...result,current:valid(build)?build:null});};
   timer=setTimeout(()=>finish({state:'unavailable',remote:null,verified:null}),35000);
   ch.port1.onmessage=e=>{const v=e.data||{},remote=valid(v.remote)?v.remote:null,verified=valid(v.verified)?v.verified:null;
    if(worker!==sw.controller||v.state==='ready'&&(!remote||verified!==remote)||v.state==='fallback'&&!verified)return finish({state:'unavailable',remote:null,verified:null});
    finish({state:v.state==='ready'||v.state==='fallback'?v.state:'unavailable',remote,verified});
   };
   try{worker.postMessage({type:'MOIT_VERIFY_BUILD'},[ch.port2]);}catch(_){finish({state:'unavailable',remote:null,verified:null});}
  });
 })().finally(()=>{verifying=null;});
 return verifying;
}
// Separate cheap release discovery from expensive verification. Do not force a
// navigation on a legacy or partially initialized page that has no safety gate.
let releaseFlight=null,reloading=false,lastReleaseCheck=-Infinity,lastInteraction=-Infinity,postCount=0,lastPost=-Infinity;
let retryAfter=0,releaseFailures=0,verifiedRelease=null,observedSlowUntil=0;
let phase='idle',reason='INITIAL';
function mark(p,r){phase=p;reason=r;}
function status(){return {current:valid(build)?build:null,pending:verifiedRelease?.id||null,phase,reason,retryAfter,interval:discoveryInterval()};}
const slowConnection=()=>{const c=navigator.connection;return Date.now()<observedSlowUntil||c?.saveData===true||['slow-2g','2g','3g'].includes(c?.effectiveType)||(Number.isFinite(c?.downlink)&&c.downlink<1)};
const discoveryInterval=()=>document.visibilityState==='hidden'||slowConnection()?120000:30000;
function releaseFailure(code){verifiedRelease=null;mark('backoff',code);releaseFailures=Math.min(5,releaseFailures+1);retryAfter=Date.now()+Math.min(300000,30000*2**(releaseFailures-1));}
function releaseSuccess(){releaseFailures=0;retryAfter=0;}
const activity=()=>{lastInteraction=Date.now()};
for(const k of ['pointerdown','keydown','input','change'])document.addEventListener(k,activity,{capture:true,passive:true});
if(typeof window.fetch==='function'){
 const original=window.fetch.bind(window);
 window.fetch=function(input,init){
  const method=String(init?.method||input?.method||'GET').toUpperCase();
  if(method==='GET'||method==='HEAD')return original(input,init);
  postCount++;
  const done=()=>{postCount--;lastPost=Date.now()};
  try{return Promise.resolve(original(input,init)).finally(done)}catch(e){done();throw e}
 };
}
function idle(){
 if(postCount||Date.now()-lastPost<3000||Date.now()-lastInteraction<8000||document.readyState!=='complete')return false;
 if(document.querySelector('#moitPdfProgress,#moitBusy551:not([hidden]),dialog[open]'))return false;
 for(const el of document.querySelectorAll('[aria-modal="true"],[id$="Modal"]')){
  if(el.getClientRects().length&&!el.hidden&&!el.classList.contains('hidden'))return false;
 }
 return true;
}
// Release discovery and applying an already staged release have distinct
// clocks. A deferred application does not wait for the slow-network poll.
function pendingFresh(){return !!verifiedRelease&&verifiedRelease.worker===sw.controller&&Date.now()-verifiedRelease.at<=120000;}
function applyVerified(){
 if(reloading||!pendingFresh())return false;
 const remote=verifiedRelease.id;
 if(navigator.onLine===false||!idle()){mark('pending','PAGE_OR_CONNECTION_BUSY');return false;}
 const key='MOIT_MANDATORY_RELOAD_V1',now=Date.now();
 let previous;try{previous=JSON.parse(sessionStorage.getItem(key)||'null')}catch(_){mark('pending','SESSION_STORAGE_UNAVAILABLE');return false;}
 if(previous?.from===build&&previous.to===remote&&now-previous.at<60000){mark('pending','RELOAD_COOLDOWN');return false;}
 try{
  if(window.moitPrepareMandatoryUpdate(remote)!==true){mark('pending','PAGE_SAFETY_GATE');return false;}
  sessionStorage.setItem(key,JSON.stringify({from:build,to:remote,at:now}));
  if(JSON.parse(sessionStorage.getItem(key)||'null')?.to!==remote){mark('pending','SESSION_STORAGE_UNAVAILABLE');return false;}
 }catch(_){mark('pending','PAGE_HANDOFF_FAILED');return false;}
 reloading=true;mark('applying','RELOAD_REQUESTED');
 try{location.reload();return true}catch(_){reloading=false;releaseFailure('RELOAD_FAILED');return false;}
}
function enforce(){
 if(reloading||releaseFlight||!valid(build)||!sw.controller||navigator.onLine===false||typeof window.moitPrepareMandatoryUpdate!=='function'||Date.now()<retryAfter||Date.now()-lastReleaseCheck<5000||!idle())return releaseFlight;
 lastReleaseCheck=Date.now();
 releaseFlight=(async()=>{
  mark('discovering','MANIFEST');
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000),started=Date.now();
  let remote;
  try{const response=await window.fetch('./moit-build.json',{cache:'no-store',credentials:'same-origin',signal:ctrl.signal});if(!response.ok)throw Error('RELEASE_HTTP');remote=(await response.json()).id;if(!valid(remote))throw Error('RELEASE_ID')}
  finally{clearTimeout(timer);if(Date.now()-started>1500)observedSlowUntil=Date.now()+120000}
  if(remote===build){releaseSuccess();verifiedRelease=null;mark('idle','CURRENT');return;}
  if(verifiedRelease?.id!==remote||!pendingFresh())verifiedRelease=null;
  if(!idle()){mark('idle','PAGE_BUSY');return;}
  if(!verifiedRelease){
    mark('verifying','STAGING');
    const v=await verify();
    if(v.state!=='ready'||v.remote!==remote||v.verified!==remote){releaseFailure('VERIFY_FAILED');return;}
    verifiedRelease={id:remote,worker:sw.controller,at:Date.now()};
  }
  releaseSuccess();mark('pending','VERIFIED');applyVerified();
 })().catch(()=>{releaseFailure('DISCOVERY_FAILED')}).finally(()=>{releaseFlight=null});
 return releaseFlight;
}
function tick(){
 if(reloading||releaseFlight||navigator.onLine===false)return;
 if(pendingFresh()){applyVerified();return;}
 if(verifiedRelease)verifiedRelease=null;
 if(Date.now()-lastReleaseCheck>=discoveryInterval())void enforce();
}
window.MoitUpdate54=Object.freeze({verify,enforce,status});
let reg=null,checking=false,lastCheck=-Infinity;
function pin(){if(!/^[a-f0-9]{16}$/.test(build||''))return;try{sw.controller?.postMessage({type:'MOIT_BUILD_PIN',build})}catch(_){}}
async function check(){if(!reg||checking||navigator.onLine===false||Date.now()-lastCheck<(typeof window.moitPrepareMandatoryUpdate==='function'?300000:5000)||postCount)return;checking=true;lastCheck=Date.now();try{await reg.update()}catch(_){}finally{checking=false;pin()}}
let starting=null;
function start(){
 if(reg)return Promise.resolve(reg);
 if(starting)return starting;
 let finish;
 const pending=new Promise(resolve=>{finish=resolve;});starting=pending;
 void (async()=>{try{reg=await sw.register('./sw.js',{updateViaCache:'none'});pin();void check();return reg;}catch(_){return null;}})().then(result=>{starting=null;finish(result);});
 return pending;
}
sw.addEventListener('controllerchange',()=>{pin();void enforce()});
function wake(){if(reg)void check();else void start();tick()}
window.addEventListener('online',()=>{retryAfter=0;releaseFailures=0;lastReleaseCheck=-Infinity;wake()});
for(const k of ['focus','pageshow'])window.addEventListener(k,wake);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pin();wake()}});
if(document.readyState==='complete')void start();else window.addEventListener('load',start,{once:true});
setInterval(()=>{pin();if(reg)void check();else if(navigator.onLine!==false)void start()},60000);
setInterval(tick,5000);
})();
