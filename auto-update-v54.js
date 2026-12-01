/* MOIT v54.4.1: update only when every app tab is ready; no data storage changes. */
(function(){
'use strict';
if(!('serviceWorker' in navigator)||!(location.protocol==='https:'||location.hostname==='localhost'))return;
const sw=navigator.serviceWorker, raw=document.querySelector('meta[name="moit-build-id"]')?.content||'source';
const version=raw.startsWith('__MOIT_')?'v54.4.1-source':raw;
const CHECK=60000, QUIET=5000, THROTTLE=5000;
let reg=null,checking=false,lastCheck=-Infinity,pending=0,lastNet=Date.now(),touched=false,approved=false,lock=null,preparedRound=null,bar=null,badge=null,changed=false,reloading=false,started=false;
const native=window.fetch;
if(typeof native==='function')window.fetch=function(...args){
 pending++;lastNet=Date.now();let p;
 try{p=native.apply(this,args)}catch(e){pending--;lastNet=Date.now();throw e}
 return Promise.resolve(p).finally(()=>{pending--;lastNet=Date.now()});
};
const isUpdateUI=e=>!!e.target?.closest?.('#moitSwUpdateBar,#moitSwUpdateLock');
function mark(e){if(e.isTrusted&&!isUpdateUI(e)){touched=true;approved=false}}
for(const k of ['pointerdown','mousedown','touchstart','keydown','input','change','drop','paste','submit'])document.addEventListener(k,mark,true);
function modalOpen(){
 return Array.from(document.querySelectorAll('dialog[open],[role="dialog"],[id$="Modal"],[id$="Overlay"],[id$="Lightbox"]')).some(el=>{
  if(el.id==='opsFullLockOverlay'&&!touched)return false;
  return !el.hidden&&!el.classList.contains('hidden')&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';
 });
}
function safe(){return document.readyState==='complete'&&navigator.onLine!==false&&(!touched||approved)&&pending===0&&Date.now()-lastNet>=QUIET&&!modalOpen()}
function ui(){
 if(!document.body)return;
 if(!badge){badge=document.createElement('span');badge.id='moitBuildBadge';badge.className='no-print';badge.hidden=true;badge.textContent='الإصدار '+version;badge.title='MOIT Smart Auto Update v54.4.1 — بصمة البناء الفعلية';badge.dir='ltr';badge.style.cssText='display:none!important;font-size:10px;padding:2px 7px;margin:3px 6px;border:1px solid #c59b27;border-radius:8px;color:#f4e4b0;background:#0f2942;white-space:nowrap';(document.querySelector('header')||document.body).append(badge)}
 if(!bar){bar=document.createElement('div');bar.id='moitSwUpdateBar';bar.className='no-print';bar.style.cssText='display:none;position:fixed;bottom:14px;left:12px;right:12px;max-width:470px;margin-right:auto;z-index:150;background:#0b1c36;color:white;border:1px solid #c59b27;padding:10px;border-radius:12px;box-shadow:0 4px 16px #0004;gap:8px;align-items:center;font-size:12px;font-weight:bold';
  const t=document.createElement('span');t.id='moitSwUpdateText';t.style.flex='1';
  const b=document.createElement('button');b.type='button';b.textContent='تحديث بعد حفظ العمل';b.style.cssText='background:#fbbf24;color:#0b1c36;padding:8px;border:0;border-radius:8px;font-weight:bold;cursor:pointer';b.addEventListener('click',manual);bar.append(t,b);document.body.append(bar)}
}
function show(t){ui();if(bar){bar.querySelector('#moitSwUpdateText').textContent=t;bar.style.display='flex'}}
function release(round){if(!lock||round&&lock.round!==round)return;clearTimeout(lock.timer);lock.overlay.remove();lock=null}
function freeze(round){
 if(lock||!safe())return false;
 const overlay=document.createElement('div');overlay.id='moitSwUpdateLock';overlay.setAttribute('role','status');overlay.textContent='تفعيل تحديث آمن — لا يُمسح أي تقرير';
 overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#0b1c36d9;color:white;display:flex;align-items:center;justify-content:center;padding:20px;font:bold 16px system-ui;text-align:center';
 const block=e=>{if(e.isTrusted){e.preventDefault();e.stopImmediatePropagation()}};
 for(const k of ['pointerdown','click','touchstart','wheel','keydown','beforeinput','drop'])overlay.addEventListener(k,block,{passive:false,capture:true});
 overlay.tabIndex=-1;document.body.append(overlay);overlay.focus({preventScroll:true});
 lock={round,overlay,timer:setTimeout(()=>{release(round);show('التحديث جاهز؛ تفعيله مؤجل حتى تصبح جميع التبويبات آمنة.')},18000)};
 return true;
}
function reload(){if(reloading||!safe())return false;reloading=true;location.reload();return true}
function manual(){
 if(pending||modalOpen()||document.readyState!=='complete'){show('أكمل العمليات المفتوحة وأغلق نوافذ المعالجة أولًا.');return}
 if(!confirm('تأكد من حفظ التقرير والعمل الحالي وإنهاء التحليل والرفع. هل تريد التحديث عند أمان جميع التبويبات؟'))return;
 approved=true;if(changed){if(!reload())show('سيُفعّل التحديث عند انتهاء الاتصال الحالي.');return}
 requestActivation();void check(true);
}
function requestActivation(){if(!reg?.waiting||!safe()||lock)return;try{reg.waiting.postMessage({type:'MOIT_UPDATE_REQUEST',protocol:1})}catch(_){}}
sw.addEventListener('message',e=>{
 const d=e.data||{},port=e.ports?.[0];
 if(d.protocol!==1||typeof d.round!=='string')return;
 if(d.type==='MOIT_UPDATE_ABORT'){if(preparedRound===d.round)preparedRound=null;if(lock?.round===d.round){release(d.round);show('التحديث مؤجل؛ بعض التبويبات لم تصل إلى حالة آمنة.')}return}
 if(!port||e.source!==reg?.waiting)return;
 if(d.type==='MOIT_UPDATE_PREPARE'){const ok=!lock&&safe();preparedRound=ok?d.round:null;port.postMessage({round:d.round,ok});if(!ok)show('يتوفر إصدار جديد؛ التحديث مؤجل حتى انتهاء العمل.')}
 else if(d.type==='MOIT_UPDATE_COMMIT'){const ok=preparedRound===d.round&&freeze(d.round);preparedRound=null;port.postMessage({round:d.round,ok});if(!ok)release(d.round)}
});
let hadController=!!sw.controller;
sw.addEventListener('controllerchange',()=>{
 if(!hadController){hadController=true;return}
 changed=true;preparedRound=null;const wasLocked=!!lock;release();
 if(wasLocked&&reload())return;
 show('الإصدار الجديد جاهز. احفظ العمل ثم حدّث الصفحة عند الانتهاء.');
});
function waiting(){if(reg?.waiting&&sw.controller){show('يتوفر إصدار جديد. التفعيل تلقائي عند أمان جميع التبويبات.');requestActivation()}}
function watch(r){reg=r;r.addEventListener('updatefound',()=>{const w=r.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed')waiting()})});if(r.installing)r.installing.addEventListener('statechange',()=>waiting());waiting()}
async function check(force=false){
 if(!reg||checking||navigator.onLine===false||!force&&Date.now()-lastCheck<THROTTLE)return;
 checking=true;lastCheck=Date.now();
 try{await reg.update()}catch(_){}finally{checking=false;waiting()}
}
async function start(){
 if(started)return;started=true;ui();
 try{watch(await sw.register('./sw.js',{updateViaCache:'none'}));await check(true)}catch(_){}
 setInterval(()=>{void check();requestActivation();if(changed&&(!touched||approved))reload()},CHECK);
 setInterval(()=>{requestActivation();if(changed&&approved)reload()},10000);
}
for(const k of ['online','focus','pageshow'])window.addEventListener(k,()=>{void check(k==='online');requestActivation()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void check();requestActivation()}});
if(document.readyState==='complete')void start();else window.addEventListener('load',start,{once:true});
})();
