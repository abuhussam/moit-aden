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
 if(document.querySelector('#moitPdfProgress,#moitBusy551,dialog[open]'))return false;
 for(const el of document.querySelectorAll('[aria-modal="true"],[id$="Modal"]')){
  if(el.getClientRects().length&&!el.hidden&&!el.classList.contains('hidden'))return false;
 }
 return true;
}
function enforce(){
 if(reloading||releaseFlight||!valid(build)||!sw.controller||navigator.onLine===false||typeof window.moitPrepareMandatoryUpdate!=='function'||Date.now()-lastReleaseCheck<5000)return releaseFlight;
 lastReleaseCheck=Date.now();
 releaseFlight=(async()=>{
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000);
  let remote;
  try{const response=await window.fetch('./moit-build.json',{cache:'no-store',credentials:'same-origin',signal:ctrl.signal});if(!response.ok)return;remote=(await response.json()).id}
  finally{clearTimeout(timer)}
  if(!valid(remote)||remote===build||!idle())return;
  const v=await verify();
  if(v.state!=='ready'||v.remote!==remote||v.verified!==remote||!idle())return;
  // A failed navigation must not cause a fast reload loop. This marker is per
  // tab and contains only release IDs, never user data or session credentials.
  const key='MOIT_MANDATORY_RELOAD_V1',now=Date.now();
  let previous;try{previous=JSON.parse(sessionStorage.getItem(key)||'null')}catch(_){return}
  if(previous?.from===build&&previous.to===remote&&now-previous.at<60000)return;
  if(window.moitPrepareMandatoryUpdate(remote)!==true)return;
  try{sessionStorage.setItem(key,JSON.stringify({from:build,to:remote,at:now}))}catch(_){return}
  reloading=true;
  try{location.reload()}catch(_){reloading=false}
 })().catch(()=>{}).finally(()=>{releaseFlight=null});
 return releaseFlight;
}
window.MoitUpdate54=Object.freeze({verify,enforce});
let reg=null,checking=false,lastCheck=-Infinity;
function pin(){if(!/^[a-f0-9]{16}$/.test(build||''))return;try{sw.controller?.postMessage({type:'MOIT_BUILD_PIN',build})}catch(_){}}
async function check(){if(!reg||checking||navigator.onLine===false||Date.now()-lastCheck<5000)return;checking=true;lastCheck=Date.now();try{await reg.update()}catch(_){}finally{checking=false;pin()}}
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
for(const k of ['online','focus','pageshow'])window.addEventListener(k,()=>{if(reg)void check();else void start();void enforce()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pin();void check();void enforce()}});
if(document.readyState==='complete')void start();else window.addEventListener('load',start,{once:true});
setInterval(()=>{pin();if(reg)void check();else if(navigator.onLine!==false)void start()},60000);
setInterval(()=>void enforce(),15000);
})();
