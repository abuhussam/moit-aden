/* V3 compatibility preview only: old LocalStorage remains authoritative. */
(function(global){
'use strict';
const enabled=()=>['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URL(location.href).searchParams.get('v3StoragePreview')==='1';
if(!enabled())return;
const exactKeys=new Set(['MOIT_DIR_AUTODRAFT_V40','moit_aden_last_saved_report_v2','moit_aden_last_saved_report_v1','moit_aden_saved_history_v1','moit_aden_saved_reports_v1','moit_aden_custom_gas_agents_v1','moit_aden_offline_outbox_v1']);
const prefixes=['moit_v567_scoped_draft_v1_','moit_v548_recovery_','moit_aden_radar_reference_v1_','moit_aden_prices_v2_'];
const recognized=k=>exactKeys.has(k)||prefixes.some(p=>k.startsWith(p));
const scopeOf=s=>({directorate:s.directorate,date:s.visitDate,shift:s.shift||'',cloudReportId:s.cloudReportId||'',cloudRevision:s.cloudRevision??0});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const dbPromise=Promise.resolve().then(()=>MoitV3DraftCore.create('MOIT_V3_DraftCore_Preview'));
let dbError=null;
dbPromise.catch(e=>{dbError=e;notify();});
const pending=new Map(),durable=new Map();
let seq=0,timer=0,firstPendingAt=0,flight=null,migration=null,status='LEGACY_COMPAT',lastError='',captureCount=0;
const errorCode=e=>String(e?.code||e?.name||'ERROR').slice(0,80);
const state=()=>({status:dbError?'STORAGE_ERROR':status,pending:pending.size,writing:!!flight,migrating:!!migration,error:lastError||(dbError?errorCode(dbError):''),captured:captureCount,authoritative:'LEGACY',cutover:false});
function notify(){global.dispatchEvent(new CustomEvent('moit-v3-preview-state',{detail:state()}));}
function schedule(){
 if(timer)clearTimeout(timer);
 const delay=Math.max(0,Math.min(160,800-(Date.now()-firstPendingAt)));
 timer=setTimeout(()=>{timer=0;void flush().catch(()=>{});},delay);
}
function capture(legacyKey,report){
 if(!legacyKey||!report?.directorate||!report?.visitDate)return;
 let scope,id,value;try{scope=scopeOf(report);id=JSON.stringify([legacyKey,scope]);value=structuredClone(report);}catch(e){status='STORAGE_ERROR';lastError=errorCode(e);notify();return;}
 if(same(pending.get(id)?.value,value)||(!pending.has(id)&&same(durable.get(id)?.value,value)))return;
 pending.set(id,{id,legacyKey,scope,value,seq:++seq});
 if(!firstPendingAt)firstPendingAt=Date.now();
 status='DIRTY';schedule();notify();
}
async function write(db,job){
 let draftId=durable.get(job.id)?.draftId||'active:'+job.legacyKey;
 let prior=await db.restore(job.scope,draftId);
 if(prior&&same(prior.state,job.value))return {draftId,value:job.value,revision:prior.revision,generation:prior.generation};
 // A resumed identity may only overwrite a revision this tab has observed.
 // A pre-existing different revision on startup is retained as a separate branch.
 if(prior&&(!durable.has(job.id)||durable.get(job.id).revision!==prior.revision)){
  draftId='conflict:'+crypto.randomUUID();prior=null;
 }
 try{
  const result=await db.save({scope:job.scope,draftId,expectedRevision:prior?.revision||0,generation:(prior?.generation||0)+1,state:job.value});
  return {draftId,value:job.value,revision:result.revision,generation:result.generation};
 }catch(e){
  if(e.code!=='DRAFT_CONFLICT')throw e;
  draftId='conflict:'+crypto.randomUUID();
  const result=await db.save({scope:job.scope,draftId,expectedRevision:0,generation:1,state:job.value});
  return {draftId,value:job.value,revision:result.revision,generation:result.generation};
 }
}
function flush(){
 if(flight)return flight;
 if(timer){clearTimeout(timer);timer=0;}
 if(!pending.size)return Promise.resolve(state());
 flight=(async()=>{
  try{
   const db=await dbPromise;
   while(pending.size){
    status='WRITING';notify();
    const jobs=[...pending.values()];
    for(const job of jobs){
     const result=await write(db,job);durable.set(job.id,result);captureCount++;
     if(pending.get(job.id)?.seq===job.seq)pending.delete(job.id);
    }
   }
   status='DURABLE_COPY';lastError='';firstPendingAt=0;
   return state();
  }catch(e){status='STORAGE_ERROR';lastError=errorCode(e);throw e;}
  finally{flight=null;notify();}
 })();
 return flight;
}
function inventory(){
 const records=[],unknown=[];
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key)continue;
  const raw=localStorage.getItem(key);if(raw===null)continue;
  if(recognized(key))records.push({key,raw});
  else unknown.push({key,bytes:2*(key.length+raw.length),status:'PROTECTED_UNKNOWN'});
 }
 return {records,unknown};
}
function migrate(){
 if(migration)return migration;
 migration=(async()=>{
  const db=await dbPromise,{records,unknown}=inventory(),results=[];
  for(const {key,raw} of records){
   const result=await db.archiveLegacy(key,raw);
   results.push({key,bytes:2*(key.length+raw.length),status:result.status,reason:result.reason,changed:localStorage.getItem(key)!==raw});
   await new Promise(r=>setTimeout(r,0));
  }
  const latest=inventory(),snapshot=new Map(records.map(x=>[x.key,x.raw]));
  const sourceChanged=results.some(x=>x.changed)||latest.records.length!==records.length||latest.records.some(x=>snapshot.get(x.key)!==x.raw);
  return {status:sourceChanged?'SOURCE_CHANGED':results.some(x=>x.status!=='VERIFIED')||unknown.length?'RECOVERY_REQUIRED':'VERIFIED_COPY',results,unknown,cutover:false,deleted:0};
 })().finally(()=>{migration=null;notify();});
 notify();return migration;
}
async function recoveryBundle(){await flush();const db=await dbPromise;return db.recoveryBundle();}
async function dryRun(){
 const {records,unknown}=inventory();
 const estimate=navigator.storage?.estimate?await navigator.storage.estimate().catch(()=>null):null;
 return {status:'VERIFY_PENDING',eligibleBytes:0,deletedBytes:0,protectedSources:records.length+unknown.length,estimate,reason:'NO_VERIFIED_CLOUD_RECEIPT_AND_REFERENCE_FENCE',cutover:false};
}
function installDiagnostics(){
 const panel=document.getElementById('moit567DraftPanel');if(!panel)return;
 const details=document.createElement('details');details.className='rounded-xl border border-slate-200 p-2 mt-2';
 const summary=document.createElement('summary');summary.textContent='تجربة V3 المحلية — الحفظ القديم ما زال الأساسي';
 const output=document.createElement('div');output.id='moitV3PreviewStatus';output.setAttribute('role','status');output.className='text-xs font-bold mt-2';
 const buttons=document.createElement('div');buttons.className='flex flex-wrap gap-2 mt-2';
 const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='rounded-lg bg-slate-100 px-2 py-2 text-xs';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){output.textContent='تعذر إكمال التجربة: '+errorCode(e);}finally{b.disabled=false;}};buttons.append(b);};
 const render=()=>{const x=state();output.textContent='نسخة IndexedDB التجريبية: '+x.status+' · معلق '+x.pending+' · الحفظ الأساسي القديم مستمر';};
 add('تحقق من حفظ النسخة',async()=>{await flush();render();});
 add('نسخ الإرث دون حذف',async()=>{const x=await migrate();output.textContent='الترحيل التجريبي: '+x.status+' · مصادر '+x.results.length+' · المحذوف 0';});
 add('معاينة مساحة التخزين',async()=>{const x=await dryRun();output.textContent='المصادر المحمية '+x.protectedSources+' · المساحة المؤهلة للحذف 0';});
 add('تنزيل نسخة استرداد',async()=>{const x=await recoveryBundle(),url=URL.createObjectURL(new Blob([JSON.stringify(x)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='MOIT-V3-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 details.append(summary,output,buttons);panel.append(details);global.addEventListener('moit-v3-preview-state',render);render();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installDiagnostics,{once:true});else installDiagnostics();
global.MoitV3StoragePreview=Object.freeze({capture,flush,migrate,recoveryBundle,dryRun,state,listDrafts:async()=>{const db=await dbPromise;return db.listDrafts();}});
})(globalThis);
