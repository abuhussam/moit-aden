/* MOIT v56.7: revision-bound verified updates; page-owned safety and visible diagnostics. */
(function(){
'use strict';
if(!('serviceWorker' in navigator)||!(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))return;
const sw=navigator.serviceWorker, build=document.querySelector('meta[name="moit-build-id"]')?.content;
const valid=id=>typeof id==='string'&&/^[a-f0-9]{16}$/.test(id);
let verifying=null,lastVerification=null;
const requiredProtocol=6,requiredWorker='silent-v6';
// A stable URL per worker protocol, not per application build. A stale
// registration at the historical unversioned URL must not trap recovery in
// update() of that same script identity.
const workerScript='./sw.js?moit_worker='+requiredWorker;
const targetWorker=w=>{try{return !!w?.scriptURL&&new URL(w.scriptURL).searchParams.get('moit_worker')===requiredWorker;}catch(_){return false;}};
const wrongScript=()=>!!sw.controller?.scriptURL&&!targetWorker(sw.controller);
const liveTarget=w=>targetWorker(w)&&w.state!=='redundant';
const targetInProgress=r=>liveTarget(r?.installing)||liveTarget(r?.waiting);
// register() resolving is not proof of successful installation or activation.
const abandonedRegistration=r=>!!r&&!sw.controller&&!targetInProgress(r)&&!liveTarget(r.active);
const waitingTarget=r=>targetWorker(r?.waiting)&&r.waiting.state==='installed'?r.waiting:null;
let workerRecovery=false,workerDiagnostic={attempts:0,lastAttempt:null,lastError:null,controllerChanges:0,lastController:null};
function workerIdentity(worker){
 return new Promise(resolve=>{
  if(!worker)return resolve(null);
  const ch=new MessageChannel();let ended=false,timer;
  const done=v=>{if(ended)return;ended=true;clearTimeout(timer);ch.port1.close();resolve(v);};
  timer=setTimeout(()=>done(null),2000);
  ch.port1.onmessage=e=>done(e.data||null);
  try{worker.postMessage({type:'MOIT_WORKER_ID'},[ch.port2]);}catch(_){done(null);}
 });
}
function verify(){
 if(verifying)return verifying;
 verifying=(async()=>{
  if(!sw.controller)return {state:'uncontrolled',current:valid(build)?build:null,remote:null,verified:null};
  const worker=sw.controller;
  const identity=await workerIdentity(worker);
  if(worker!==sw.controller||identity?.protocol!==requiredProtocol||identity?.worker!==requiredWorker){
   // A newly loaded application must not delegate asset verification to the
   // legacy 8-second transport, even if the legacy worker still controls it.
   // Request a normal worker update, preserving all caches and form state.
   workerRecovery=true;
   void ensureWorkerUpgrade();
   return {state:'unavailable',current:valid(build)?build:null,remote:null,verified:null,failure:{code:'WORKER_PROTOCOL',worker:identity?.worker||null}};
  }
  return new Promise(resolve=>{
   const ch=new MessageChannel();let finished=false,timer;
   const finish=result=>{if(finished)return;finished=true;clearTimeout(timer);ch.port1.close();resolve({...result,current:valid(build)?build:null});};
   timer=setTimeout(()=>finish({state:'unavailable',remote:null,verified:null}),180000);
   ch.port1.onmessage=e=>{const v=e.data||{},remote=valid(v.remote)?v.remote:null,verified=valid(v.verified)?v.verified:null;
    if(worker!==sw.controller||v.protocol!==requiredProtocol||v.worker!==requiredWorker||v.state==='ready'&&(!remote||verified!==remote)||v.state==='fallback'&&!verified)return finish({state:'unavailable',remote:null,verified:null,failure:{code:'WORKER_RESPONSE_MISMATCH'}});
    const failure=v.failure&&typeof v.failure.code==='string'?{code:v.failure.code,asset:typeof v.failure.asset==='string'?v.failure.asset:null,elapsedMs:Number.isFinite(v.failure.elapsedMs)?v.failure.elapsedMs:null,worker:v.worker}:null;
    finish({state:v.state==='ready'||v.state==='fallback'?v.state:'unavailable',remote,verified,worker:v.worker,failure});
   };
   try{worker.postMessage({type:'MOIT_VERIFY_BUILD_V6'},[ch.port2]);}catch(_){finish({state:'unavailable',remote:null,verified:null});}
  });
 })().then(result=>{lastVerification=result;return result;}).finally(()=>{verifying=null;});
 return verifying;
}
// Separate cheap release discovery from expensive verification. Do not force a
// navigation on a legacy or partially initialized page that has no safety gate.
let releaseFlight=null,reloading=false,lastReleaseCheck=-Infinity,lastInteraction=-Infinity,postCount=0,lastPost=-Infinity;
let retryAfter=0,releaseFailures=0,verifiedRelease=null,observedSlowUntil=0;
let phase='idle',reason='INITIAL',reloadStarted=0,indicator=null,lockedBody=null,previousInert=false;
function lockNavigation(){
 if(!window.MoitV3Primary)return true;
 const body=document.body;if(!body||!('inert' in body))return false;
 lockedBody=body;previousInert=body.inert;body.inert=true;return body.inert===true;
}
function unlockNavigation(){if(lockedBody){lockedBody.inert=previousInert;lockedBody=null;}}
function resetNavigation(){reloading=false;unlockNavigation();}
function primaryHeadTicket(){
 const primary=window.MoitV3Primary;if(!primary)return null;
 const status=primary.info(),h=primary.head();
 if(!status.confirmed||status.dirty||status.pending||!h||h.headId!==status.tabId||!Number.isSafeInteger(h.generation)||h.generation<1||!Number.isSafeInteger(h.revision)||h.revision<1||typeof h.scope!=='string'||typeof h.draftId!=='string')throw Error('PRIMARY_HEAD_UNCONFIRMED');
 return {headId:h.headId,scope:h.scope,draftId:h.draftId,generation:h.generation,revision:h.revision};
}
function lastAutomaticUpdate(){try{const v=JSON.parse(sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')||'null');return v?.to===build&&valid(v.from)&&Number.isFinite(v.at)?v.at:null;}catch(_){return null;}}
function mark(p,r){phase=p;reason=r;renderStatus();}
function status(){return {current:valid(build)?build:null,pending:verifiedRelease?.id||null,phase,reason,retryAfter,interval:discoveryInterval(),lastCheckedAt:Number.isFinite(lastReleaseCheck)?lastReleaseCheck:null,lastAutomaticUpdate:lastAutomaticUpdate(),verification:lastVerification,worker:{...workerDiagnostic,recovering:workerRecovery,controllerURL:sw.controller?.scriptURL||null,activeURL:reg?.active?.scriptURL||null,installingURL:reg?.installing?.scriptURL||null,waitingURL:reg?.waiting?.scriptURL||null}};}
// A passive footer only: no overlays, buttons, user actions or network traffic.
function renderStatus(){
 if(!document.body||typeof document.createElement!=='function'||!valid(build))return;
 try{
  if(!indicator?.isConnected){indicator=document.createElement('div');indicator.id='moitReleaseStatus';indicator.dir='rtl';indicator.style.cssText='font:11px system-ui,sans-serif;color:#64748b;text-align:center;padding:5px 8px;overflow-wrap:anywhere';(document.querySelector('footer')||document.body).appendChild(indicator);}
  const labels={CURRENT:'النظام محدث',INITIAL:'التحقق التلقائي جاهز',MANIFEST:'جارٍ التحقق من الإصدار',STAGING:'جارٍ تجهيز تحديث',VERIFIED:'التحديث جاهز',RELOAD_REQUESTED:'جارٍ تطبيق التحديث',PAGE_OR_CONNECTION_BUSY:'التحديث ينتظر انتهاء العمل',PAGE_SAFETY_GATE:'التحديث ينتظر حفظ العمل',PAGE_HANDOFF_FAILED:'التحديث ينتظر حفظ المسودة',SESSION_STORAGE_UNAVAILABLE:'التحديث مؤجل: التخزين غير متاح',RELOAD_COOLDOWN:'التحديث مؤجل لإعادة المحاولة',WORKER_PROTOCOL:'جارٍ ترقية محرك التحديث',VERIFY_FAILED:'سيعاد التحقق من التحديث تلقائياً',DISCOVERY_FAILED:'سيعاد فحص الاتصال تلقائياً',OFFLINE:'بانتظار عودة الإنترنت',PAGE_BUSY:'التحديث ينتظر انتهاء العمل',UNCONTROLLED:'جارٍ تهيئة التحديث',GATE_UNAVAILABLE:'بانتظار اكتمال تهيئة الصفحة',RELOAD_FAILED:'سيعاد تطبيق التحديث تلقائياً'};
  const at=lastAutomaticUpdate(),value=(labels[reason]||'التحديث التلقائي نشط')+' · '+build.slice(0,8)+(at?' · آخر تحديث تلقائي '+new Date(at).toLocaleString('ar-YE'): '');
  if(indicator.textContent!==value)indicator.textContent=value;
  indicator.title='Build: '+build+' | '+reason+(verifiedRelease?' | Pending: '+verifiedRelease.id:'');
 }catch(_){}
}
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
  // Keep interaction available during verification and saving. Only after
  // an approved gate, lock user interaction and recheck the exact same gate.
  // The synchronous final decision and navigation ticket cannot be interleaved
  // with another input event. No new manual input is accepted during reload.
  const primary=window.MoitV3Primary;
  if(primary&&(!lockNavigation()||window.moitPrepareMandatoryUpdate(remote)!==true)){unlockNavigation();mark('pending','PAGE_SAFETY_GATE');return false;}
  if(!pendingFresh()){unlockNavigation();return false;}
  const ticket={from:build,to:remote,at:now};
  if(primary)ticket.primaryHead=primaryHeadTicket();
  const raw=JSON.stringify(ticket);sessionStorage.setItem(key,raw);
  if(sessionStorage.getItem(key)!==raw){unlockNavigation();mark('pending','SESSION_STORAGE_UNAVAILABLE');return false;}
 }catch(_){unlockNavigation();mark('pending','PAGE_HANDOFF_FAILED');return false;}
 reloading=true;reloadStarted=Date.now();mark('applying','RELOAD_REQUESTED');
 try{location.reload();return true}catch(_){resetNavigation();releaseFailure('RELOAD_FAILED');return false;}
}
function enforce(){
 if(reloading||releaseFlight||!valid(build))return releaseFlight;
 if(navigator.onLine===false){mark('idle','OFFLINE');return;}
 if(!sw.controller){mark('idle','UNCONTROLLED');return;}
 // Avoid starting additional incumbent verification work during controller handoff.
 if(waitingTarget(reg)){void activateWaiting(reg);mark('pending','WORKER_PROTOCOL');return;}
 if(typeof window.moitPrepareMandatoryUpdate!=='function'){mark('idle','GATE_UNAVAILABLE');return;}
 if(Date.now()<retryAfter||Date.now()-lastReleaseCheck<5000)return;
 if(!idle()){mark('idle','PAGE_BUSY');return;}
 lastReleaseCheck=Date.now();
 releaseFlight=(async()=>{
  mark('discovering','MANIFEST');
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000),started=Date.now();
  let remote;
  try{const response=await window.fetch('./moit-build.json',{cache:'no-store',credentials:'same-origin',signal:ctrl.signal});if(!response.ok)throw Error('RELEASE_HTTP');remote=(await response.json()).id;if(!valid(remote))throw Error('RELEASE_ID')}
  finally{clearTimeout(timer);if(Date.now()-started>1500)observedSlowUntil=Date.now()+120000}
  if(remote===build){releaseSuccess();verifiedRelease=null;mark('idle','CURRENT');return;}
  if(verifiedRelease?.id!==remote||!pendingFresh())verifiedRelease=null;
  if(!idle()){mark('idle','PAGE_BUSY');return;}
  if(!verifiedRelease){
    mark('verifying','STAGING');
    const v=await verify();
    if(v.state!=='ready'||v.remote!==remote||v.verified!==remote){
     if(v.failure?.code==='WORKER_PROTOCOL'||v.failure?.code==='WORKER_RESPONSE_MISMATCH'){
      // Transport identity recovery has its own bounded clock. Do not
      // exponentially postpone recovery because the application release
      // itself has not failed verification.
      workerRecovery=true;verifiedRelease=null;retryAfter=0;mark('pending','WORKER_PROTOCOL');void ensureWorkerUpgrade();return;
     }
     releaseFailure('VERIFY_FAILED');return;
    }
    verifiedRelease={id:remote,worker:sw.controller,at:Date.now()};
  }
  releaseSuccess();mark('pending','VERIFIED');
  // For authoritative candidate pages, apply on the next ordinary local
  // scheduler tick rather than racing the independent release broadcast.
  if(!window.MoitV3Primary)applyVerified();
 })().catch(()=>{releaseFailure('DISCOVERY_FAILED')}).finally(()=>{releaseFlight=null});
 return releaseFlight;
}
function tick(){
 renderStatus();
 if(waitingTarget(reg)&&navigator.onLine!==false){void activateWaiting(reg);return;}
 // A cancelled or stalled navigation must not disable the scheduler forever.
 if(reloading&&Date.now()-reloadStarted>=30000){resetNavigation();mark('pending','RELOAD_COOLDOWN');}
 if(navigator.onLine!==false&&(workerRecovery||wrongScript()||abandonedRegistration(reg)))void ensureWorkerUpgrade();
 if(reloading||releaseFlight)return;
 if(navigator.onLine===false){mark('idle','OFFLINE');return;}
 if(pendingFresh()){applyVerified();return;}
 if(verifiedRelease)verifiedRelease=null;
 if(Date.now()-lastReleaseCheck>=discoveryInterval())void enforce();
}
window.MoitUpdate54=Object.freeze({verify,enforce,status});
let reg=null,checking=false,lastCheck=-Infinity;
function pin(){if(waitingTarget(reg)||!/^[a-f0-9]{16}$/.test(build||''))return;try{sw.controller?.postMessage({type:'MOIT_BUILD_PIN',build})}catch(_){}}
async function check(){
 if(!reg||checking||starting||workerUpgradeFlight||navigator.onLine===false||postCount)return;
 if(waitingTarget(reg)){void activateWaiting(reg);return;}
 if(wrongScript()||workerRecovery||abandonedRegistration(reg)){void ensureWorkerUpgrade();return;}
 // Do not update a target already progressing through installation.
 if(targetInProgress(reg))return;
 if(Date.now()-lastCheck<(typeof window.moitPrepareMandatoryUpdate==='function'?300000:5000))return;
 checking=true;lastCheck=Date.now();try{await reg.update()}catch(_){}finally{checking=false;pin()}
}
let starting=null,workerUpgradeFlight=null,lastWorkerUpgrade=-Infinity;
let activationFlight=null,lastActivationAt=-Infinity,lastActivationWorker=null;
const observedRegistrations=new WeakSet(),observedInstalling=new WeakSet();
function activateWaiting(r){
 const w=waitingTarget(r);if(!w||navigator.onLine===false||activationFlight||w===lastActivationWorker&&Date.now()-lastActivationAt<15000)return activationFlight;
 lastActivationWorker=w;lastActivationAt=Date.now();workerDiagnostic.activationAttempts=(workerDiagnostic.activationAttempts||0)+1;
 workerDiagnostic.activationState='REQUESTING';
 activationFlight=new Promise(resolve=>{
  let ch,timer,done=false;
  const finish=result=>{if(done)return;done=true;clearTimeout(timer);ch?.port1.close();resolve(result);};
  try{ch=new MessageChannel();timer=setTimeout(()=>finish(null),5000);ch.port1.onmessage=e=>finish(e.data);w.postMessage({type:'MOIT_VERIFIED_ACTIVATION_V6',worker:requiredWorker,protocol:requiredProtocol},[ch.port2]);}catch(_){finish(null);}
 }).then(result=>{
  if(sw.controller===w&&w.state==='activated'){workerDiagnostic.activationState='ACTIVE';return;}
  workerDiagnostic.activationState=result?.accepted===true&&result.worker===requiredWorker&&result.protocol===requiredProtocol&&valid(result.build)?'REQUEST_ACCEPTED':'WAITING';
  workerDiagnostic.activationCode=typeof result?.code==='string'?result.code:'NO_ACK';
 }).finally(()=>{activationFlight=null;});
 return activationFlight;
}
function observeRegistration(r){
 if(!r||observedRegistrations.has(r))return;observedRegistrations.add(r);
 const inspect=()=>{const w=r.installing;if(w&&typeof w.addEventListener==='function'&&!observedInstalling.has(w)){observedInstalling.add(w);w.addEventListener('statechange',inspect);}if(waitingTarget(r))void activateWaiting(r);};
 if(typeof r.addEventListener==='function')r.addEventListener('updatefound',inspect);inspect();
}
function ensureWorkerUpgrade(){
 if(workerUpgradeFlight||starting||checking||navigator.onLine===false||Date.now()-lastWorkerUpgrade<15000)return workerUpgradeFlight;
 // Do not replace a correct worker already progressing through installation.
 if(waitingTarget(reg))return activateWaiting(reg);
 if(targetInProgress(reg))return null;
 lastWorkerUpgrade=Date.now();workerDiagnostic.attempts++;workerDiagnostic.lastAttempt=lastWorkerUpgrade;
 workerUpgradeFlight=(async()=>{
  try{
   const current=sw.controller,identity=await workerIdentity(current);
   if(current===sw.controller&&targetWorker(current)&&identity?.protocol===requiredProtocol&&identity?.worker===requiredWorker){
    workerRecovery=false;workerDiagnostic.lastError=null;return;
   }
   // Re-register the desired URL, rather than asking the potentially legacy
   // registration object to update its own URL. Same scope, no unregister.
   const r=await sw.register(workerScript,{scope:'./',updateViaCache:'none'});
   reg=r;observeRegistration(r);
   if(!targetInProgress(r)&&!liveTarget(sw.controller)&&!liveTarget(r.active))await r.update();
   workerDiagnostic.lastError=null;pin();
  }catch(e){workerDiagnostic.lastError=e?.name||'WORKER_REGISTER_FAILED';}
 })().finally(()=>{workerUpgradeFlight=null;});
 return workerUpgradeFlight;
}
function start(){
 if(reg)return Promise.resolve(reg);
 if(starting)return starting;
 if(workerUpgradeFlight)return workerUpgradeFlight.then(()=>reg);
 let finish;
 const pending=new Promise(resolve=>{finish=resolve;});starting=pending;
 void (async()=>{try{reg=await sw.register(workerScript,{scope:'./',updateViaCache:'none'});observeRegistration(reg);pin();return reg;}catch(e){workerDiagnostic.lastError=e?.name||'WORKER_REGISTER_FAILED';return null;}})().then(result=>{starting=null;finish(result);if(result)void check();});
 return pending;
}
// The active worker is the sole broadcaster of a fully verified generation.
// It coordinates tabs without a second verification or repeated asset download.
sw.addEventListener('message',e=>{
 const d=e.data||{};
 if(e.source!==sw.controller||d.type!=='MOIT_RELEASE_READY'||d.protocol!==requiredProtocol||d.worker!==requiredWorker||!valid(d.id)||!Number.isFinite(d.at)||Math.abs(Date.now()-d.at)>30000||reloading||releaseFlight||typeof window.moitPrepareMandatoryUpdate!=='function')return;
 if(d.id===build){verifiedRelease=null;releaseSuccess();mark('idle','CURRENT');return;}
 verifiedRelease={id:d.id,worker:sw.controller,at:Date.now()};lastReleaseCheck=Date.now();releaseSuccess();mark('pending','VERIFIED');if(!window.MoitV3Primary)applyVerified();
});
sw.addEventListener('controllerchange',()=>{
 workerDiagnostic.controllerChanges++;workerDiagnostic.lastController=sw.controller?.scriptURL||null;
 verifiedRelease=null;lastVerification=null;lastReleaseCheck=-Infinity;retryAfter=0;pin();
 if(wrongScript()){workerRecovery=true;void ensureWorkerUpgrade();}
 else if(targetWorker(sw.controller)){workerRecovery=false;workerDiagnostic.lastError=null;workerDiagnostic.activationState=sw.controller.state==='activated'?'ACTIVE':'ACTIVATING';}
 void enforce();
});
function wake(){if(reg)void check();else void start();tick()}
window.addEventListener('online',()=>{retryAfter=0;releaseFailures=0;lastReleaseCheck=-Infinity;wake()});
window.addEventListener('focus',wake);
window.addEventListener('pageshow',e=>{if(e?.persisted&&reloading)resetNavigation();wake();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pin();wake()}});
// Registration must not wait for external assets or document load.
// Existing single-flight guards coalesce load, focus and online events.
if(document.readyState!=='complete')window.addEventListener('load',start,{once:true});
if(navigator.onLine!==false)void start();
setInterval(()=>{pin();if(reg)void check();else if(navigator.onLine!==false)void start()},60000);
setInterval(tick,5000);
})();
