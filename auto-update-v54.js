/* MOIT v54.7.1: silent checks; page sessions never reload on controller changes. */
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
window.MoitUpdate54=Object.freeze({verify});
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
sw.addEventListener('controllerchange',pin);
for(const k of ['online','focus','pageshow'])window.addEventListener(k,()=>{if(reg)void check();else void start()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pin();void check()}});
if(document.readyState==='complete')void start();else window.addEventListener('load',start,{once:true});
setInterval(()=>{pin();if(reg)void check();else if(navigator.onLine!==false)void start()},60000);
})();
