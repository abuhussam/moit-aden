'use strict';
// Opt-in connected field candidate only. The reference builder and protected
// hosting generation remain unchanged until G0 and integrated gates pass.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function runtime(){
 // This function is serialized as source inside the existing district script.
 // Returned callbacks are not used for administration or report writes.
 const M=window.MoitV33PublicRegistry,live=new Map(),flights=new Map(),localReads=new Map(),controllers=new Map();
 let storePromise=null,epoch=0,networkEpoch=0,policy='unknown',blocked=false,focusAt=0;
 const selected=()=>document.getElementById('directorateSelect')?.value||'';
 const error=code=>Object.assign(Error(code),{code});
 const valid=dir=>M.SCOPES.includes(dir);
 const authRegistry=dir=>v54DirRegistry?.dir===dir&&v54DirRegistry.token&&v54DirRegistry.token===moitDirSession(dir)?v54DirRegistry:null;
 const visible=dir=>authRegistry(dir)||live.get(dir)||null;
 function render(dir,state){
  if(selected()!==dir)return;
  if(!authRegistry(dir)){
   if(!moitDirSession(dir)){v54DirRegistry=live.get(dir)||null;v3RegistryState=state;}
   else if(v3RegistryState!=='LOADING')v3RegistryState=state;
  }
  refreshGasAgentsDatalist();
 }
 function drop(scope){
  if(scope)live.delete(scope);else live.clear();
  if(v54DirRegistry&&!v54DirRegistry.token&&(!scope||v54DirRegistry.dir===scope))v54DirRegistry=null;
  if(!scope||scope===selected()){
   if(typeof closeGasAgentDropdown==='function')closeGasAgentDropdown();
   if(selected())render(selected(),'STALE_AUTHORIZED');
  }
 }
 function policyNotice(event,source){
  if(source!=='remote')return;
  if(event.kind==='policy'){epoch++;policy='unknown';blocked=false;localReads.clear();drop();}else drop(event.scope);
  const dir=selected();
  if(valid(dir)&&(event.kind==='policy'||event.scope===dir))void hydrate(dir);
 }
 async function getStore(){
  if(!storePromise)storePromise=(async()=>{
   try{
    const endpoint=document.querySelector('meta[name=moit-v54-production-endpoint]')?.content;
    if(!endpoint||!window.crypto?.subtle)return null;
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint));
    const ns='moit-aden-v33-'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('').slice(0,32);
    const store=M.create({namespace:ns,allowBusinessContacts:true});store.subscribe(policyNotice);return store;
   }catch(_){return null;}
  })();
  return storePromise;
 }
 function registry(dir,projection,readAt,persistStatus,local){
  return {dir,token:'',enabled:true,rows:projection.rows,contract:'gas-agent-v2',readAt,envelope:{status:'success',enabled:true,contract:projection.contract,rows:projection.rows},persistStatus,local};
 }
 async function hydrate(dir){
  if(!valid(dir)||blocked)return null;
  if(live.has(dir)){const r=live.get(dir);const fresh=navigator.onLine&&v54DirRegistry===r&&['FRESH','EMPTY_CONFIRMED'].includes(v3RegistryState);if(!fresh)render(dir,navigator.onLine?'CACHED':'OFFLINE');return r;}
  if(localReads.has(dir))return localReads.get(dir);
  const started=epoch;
  const work=(async()=>{
   const store=await getStore(),result=store?await store.read(dir):{status:'CACHE_UNAVAILABLE'};
   if(started!==epoch||blocked)return null;
   if(live.has(dir))return live.get(dir);
   if(result.status==='CACHED'||result.status==='CONFIRMED_EMPTY'){
    if(policy===M.NAMES&&result.snapshot.contract===M.BUSINESS)return null;
    const r=result.snapshot;
    live.set(dir,registry(dir,{contract:r.contract,rows:r.rows},r.lastSuccessfulSyncAt,r.contract===M.BUSINESS?'business':'names-only',true));
    render(dir,navigator.onLine?'CACHED':'OFFLINE');return live.get(dir);
   }
   return null;
  })();
  localReads.set(dir,work);
  try{return await work;}finally{if(localReads.get(dir)===work)localReads.delete(dir);}
 }
 async function readPublic(dir,maxAge=0){
  if(!valid(dir))throw error('INVALID_SCOPE');
  if(flights.has(dir))return flights.get(dir);
  const r=live.get(dir);
  if(navigator.onLine&&maxAge>0&&r&&!r.local&&Date.now()-r.readAt<maxAge&&(authRegistry(dir)||v54DirRegistry===r&&['FRESH','EMPTY_CONFIRMED'].includes(v3RegistryState)))return r.envelope;
  if(!navigator.onLine)throw error('OFFLINE');
  const started=epoch,network=networkEpoch;
  const work=(async()=>{
   let controller,timer;
   try{
   const store=await getStore();let ticket=null;
   if(store)try{ticket=await store.begin(dir);}catch(_){}
   if(started!==epoch||network!==networkEpoch)throw error('STALE_TICKET');
   if(!navigator.onLine)throw error('OFFLINE');
   if(!live.has(dir))render(dir,'LOADING');
   const endpoint=document.querySelector('meta[name=moit-v54-production-endpoint]')?.content;
   if(!endpoint)throw error('REGISTRY_ENDPOINT_MISSING');
   controller=new AbortController();controllers.set(dir,controller);timer=setTimeout(()=>controller.abort(),30000);
    const response=await fetch(endpoint,{method:'POST',signal:controller.signal,body:JSON.stringify({action:'agent_registry_choices_v3',directorate:dir})});
    const j=await response.json();
    if(controller.signal.aborted||!navigator.onLine)throw error('OFFLINE');
    if(started!==epoch||network!==networkEpoch)throw error('STALE_TICKET');
    const revocation=j&&j.status==='error'&&['FEATURE_DISABLED','PUBLIC_ACCESS_REVOKED','FORBIDDEN'].includes(j.code)&&(response.ok||response.status===403);
    if(revocation){
     let durable=false;
     if(store&&ticket){try{const revoked=await store.invalidate(dir,ticket,j.code==='FEATURE_DISABLED'?'FEATURE_DISABLED':'PUBLIC_ACCESS_REVOKED');if(revoked.status==='STALE_TICKET')throw error('STALE_TICKET');durable=revoked.status==='INVALIDATED';}catch(e){if(e.code==='STALE_TICKET')throw e;}}
     epoch++;blocked=true;policy='disabled';drop();
     if(selected()===dir&&!moitDirSession(dir)){window.__moitV3AgentConnectivity?.failure(error(durable?j.code:'REVOCATION_STORAGE_UNAVAILABLE'));render(dir,durable?'REVOKED':'REVOCATION_STORAGE_UNAVAILABLE');}
     throw error(j.code);
    }
    if(!response.ok)throw error('PUBLIC_CHOICES_HTTP');
    const projection=M.validateProjection(j,dir,{allowBusinessContacts:true});
    let persisted=false,policyChanged=false,readAt=Date.now();
    if(store&&ticket){
     let committed;
     try{committed=await store.commit(dir,j,ticket);}catch(_){
      // A names-only downgrade must not leave an older business snapshot
      // readable after a failed IDB write. Invalidate using the same CAS.
      if(projection.contract===M.NAMES){
       try{const result=await store.invalidate(dir,ticket,'PUBLIC_ACCESS_REVOKED');if(result.status==='STALE_TICKET')throw error('STALE_TICKET');}
       catch(e){if(e.code==='STALE_TICKET')throw e;}
      }
     }
     if(committed?.status==='STALE_TICKET')throw error('STALE_TICKET');
     if(committed?.status==='COMMITTED'){persisted=true;policyChanged=committed.policyChanged===true;readAt=committed.snapshot.lastSuccessfulSyncAt;}
    }
    if(started!==epoch||network!==networkEpoch||controller.signal.aborted)throw error('STALE_TICKET');
    const next=projection.contract;
    // Global policy changes invalidate older in-memory results, including
    // contacts from any previously authorized business response.
    if(policyChanged||policy!==next||next===M.NAMES&&!persisted){epoch++;localReads.clear();drop();}
    policy=next;blocked=false;
    const value=registry(dir,projection,readAt,persisted?(next===M.BUSINESS?'business':'names-only'):'unavailable',false);
    live.set(dir,value);
    if(selected()===dir&&!moitDirSession(dir)){window.__moitV3AgentConnectivity?.success();render(dir,value.rows.length?'FRESH':'EMPTY_CONFIRMED');}
    else if(selected()===dir&&!authRegistry(dir))render(dir,'CACHED');
    return value.envelope;
   }catch(e){
    if(started===epoch&&network===networkEpoch&&selected()===dir&&!moitDirSession(dir)){window.__moitV3AgentConnectivity?.failure(e);render(dir,live.has(dir)?'STALE_AUTHORIZED':'ERROR');}
    throw e;
   }finally{clearTimeout(timer);if(controllers.get(dir)===controller)controllers.delete(dir);}
  })();
  flights.set(dir,work);
  try{return await work;}finally{if(flights.get(dir)===work)flights.delete(dir);}
 }
 async function refresh(authenticate=false,force=false){
  const dir=selected();if(!valid(dir)){v3RenderAgentSync();return;}
  if(location.protocol==='file:'){v3RenderAgentSync();return;}
  const seq=v54DirRegistrySeq,token=moitDirSession(dir);
  const current=()=>selected()===dir&&seq===v54DirRegistrySeq;
  if(!live.has(dir)&&!authRegistry(dir)&&navigator.onLine)render(dir,'LOADING');
  await hydrate(dir);
  if(!current())return;
  if(!navigator.onLine){render(dir,'OFFLINE');return;}
  const age=authenticate||force?0:120000;
  const publicWork=async()=>{
   try{await readPublic(dir,age);}
   catch(e){
    if(e.code==='STALE_TICKET'&&selected()===dir&&navigator.onLine){try{await readPublic(dir,0);return;}catch(x){e=x;}}
    if(authenticate&&selected()===dir&&!token)showToast('تعذر تحديث السجل العام؛ يمكن متابعة الإدخال اليدوي','⚠️');
   }
  };
  if(!token){await publicWork();return;}
  // Only the original authenticated reader can populate the admin registry.
  // The public store is never an input to writes or session management.
  await Promise.all([publicWork(),(async()=>{try{await v3ReadCentralGasAgents(dir,token,age);}catch(e){if(authenticate&&selected()===dir&&token===moitDirSession(dir))showToast('تعذر تحديث السجل المركزي؛ البيانات السابقة ليست تحديثاً مؤكداً','⚠️');}})()]);
 }
 function onFocus(){
  const now=Date.now();if(now-focusAt<1000)return;focusAt=now;
  const dir=selected();if(!valid(dir))return;
  if(!window.BroadcastChannel){drop(dir);}
  void refresh(false,false);
 }
 // An offline transition invalidates only network work; durable snapshots remain.
 window.addEventListener('offline',()=>{networkEpoch++;for(const c of controllers.values())c.abort();controllers.clear();flights.clear();});
 window.addEventListener('focus',onFocus);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)onFocus();});
 return Object.freeze({refresh,readPublic,visible,hydrate});
}
function enhance(html){
 function once(a,b){assert.equal(html.split(a).length,2,'V3.3 integration anchor: '+a.slice(0,100));html=html.replace(a,()=>b);}
 const store=fs.readFileSync(path.join(__dirname,'../v33-public-registry-store.js'),'utf8');assert(!/<\/script/i.test(store));
 once("timeZone:'Asia/Aden',hour:'2-digit',minute:'2-digit',hour12:true}).format(registry.readAt)","timeZone:'Asia/Aden',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true}).format(registry.readAt)");
 const head=html.indexOf('</head>');assert(head>0&&head<html.indexOf('<body'),'actual head boundary');html=html.slice(0,head)+'<script id="moit-v33-public-registry-store">'+store+'</script>\n'+html.slice(head);
 const a=html.indexOf('    async function v3ReadPublicGasAgents(dir,maxAge=0){'),b=html.indexOf('    function getCustomGasAgentsMap()',a);
 assert(a>0&&b>a&&html.indexOf('    async function refreshCentralGasAgents(authenticate=false,force=false)',a)<b);
 html=html.slice(0,a)+'    const v33PublicRuntime=('+runtime.toString()+')();\n    async function v3ReadPublicGasAgents(dir,maxAge=0){return v33PublicRuntime.readPublic(dir,maxAge);}\n    async function refreshCentralGasAgents(authenticate=false,force=false){return v33PublicRuntime.refresh(authenticate,force);}\n\n'+html.slice(b);
 once("const registry=v54DirRegistry?.dir===dir&&v54DirRegistry.token===moitDirSession(dir)?v54DirRegistry:null;","const registry=v33PublicRuntime.visible(dir);");
 once("const registry=v54DirRegistry?.dir===dir&&v54DirRegistry.token===token?v54DirRegistry:null;","const registry=v33PublicRuntime.visible(dir);");
 once("const raw=v54DirRegistry?.dir===directorate&&v54DirRegistry.token===moitDirSession(directorate)&&v54DirRegistry.contract==='gas-agent-v2'&&v54DirRegistry.rows.every(a=>a.directorate===directorate)?v54DirRegistry:null;","const candidate=v33PublicRuntime.visible(directorate);const raw=candidate?.contract==='gas-agent-v2'&&candidate.rows.every(a=>a.directorate===directorate)?candidate:null;");
 once("if(typeof closeGasAgentDropdown==='function')closeGasAgentDropdown();\n    }","if(typeof closeGasAgentDropdown==='function')closeGasAgentDropdown();\n      refreshGasAgentsDatalist();\n    }");
 once("const permission=confirmed&&registry.token?","let permission=confirmed&&registry.token?");
 once(" if(!online||state==='OFFLINE')"," if(confirmed&&!registry.token){if(registry.persistStatus==='unavailable')permission+=' | غير محفوظ للاستخدام دون اتصال';else if(registry.persistStatus==='business')permission+=' | بيانات الاتصال التجارية محفوظة على هذا الجهاز';else if(registry.persistStatus==='names-only')permission+=' | الأسماء محفوظة محليًا فقط';}\n if(state==='REVOCATION_STORAGE_UNAVAILABLE')return {kind:'error',title:'أُلغي تفويض القائمة — تعذر تأكيد تنظيف التخزين',detail:dir,help:'أوقفت القراءة في هذه الجلسة؛ يلزم إعادة الاتصال والتحقق قبل استخدام نسخة محلية في جلسة جديدة'};\n if(state==='REVOKED')return {kind:'error',title:'القراءة العامة غير مفعلة',detail:dir,help:'تم إلغاء عرض القائمة المحلية؛ يمكن متابعة الإدخال اليدوي'};\n if(confirmed&&state==='CACHED'&&online)return {kind:'stale',title:'قائمة محلية — التحديث في الخلفية',detail,help:permission};\n if(!online||state==='OFFLINE')");
 return html;
}
module.exports={enhance};
