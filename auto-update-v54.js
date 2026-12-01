/* MOIT v54.7.1: silent checks; page sessions never reload on controller changes. */
(function(){
'use strict';
if(!('serviceWorker' in navigator)||!(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))return;
const sw=navigator.serviceWorker, build=document.querySelector('meta[name="moit-build-id"]')?.content;
let reg=null,checking=false,lastCheck=-Infinity;
function pin(){if(!/^[a-f0-9]{16}$/.test(build||''))return;try{sw.controller?.postMessage({type:'MOIT_BUILD_PIN',build})}catch(_){}}
async function check(){if(!reg||checking||navigator.onLine===false||Date.now()-lastCheck<5000)return;checking=true;lastCheck=Date.now();try{await reg.update()}catch(_){}finally{checking=false;pin()}}
async function start(){try{reg=await sw.register('./sw.js',{updateViaCache:'none'});pin();void check()}catch(_){} }
sw.addEventListener('controllerchange',pin);
for(const k of ['online','focus','pageshow'])window.addEventListener(k,()=>{if(reg)void check();else void start()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pin();void check()}});
if(document.readyState==='complete')void start();else window.addEventListener('load',start,{once:true});
setInterval(()=>{pin();if(reg)void check();else if(navigator.onLine!==false)void start()},60000);
})();
