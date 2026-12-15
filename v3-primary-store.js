/* V3 authoritative candidate. Explicit loopback only; existing devices remain protected. */
(function(global){
'use strict';
const requested=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URL(location.href).searchParams.get('v3Primary')==='1';
if(!requested)return;
const DB='MOIT_V3_PrimaryCandidate', TAB='moit_v3_primary_tab', fail=code=>Object.assign(Error(code),{code});
const scopeOf=s=>({directorate:s.directorate,date:s.visitDate,shift:s.shift||'',cloudReportId:s.cloudReportId||'',cloudRevision:s.cloudRevision??0});
const comparable=s=>{const {_savedAt,_savedAtIso,...rest}=s||{};return JSON.stringify(rest);};
const reportKey=k=>['moit_aden_last_saved_report_v2','moit_aden_last_saved_report_v1','moit_aden_saved_history_v1','moit_aden_saved_reports_v1','MOIT_DIR_AUTODRAFT_V40'].includes(k)||k.startsWith('moit_v567_scoped_draft_v1_')||k.startsWith('moit_v548_recovery_');
// Retire ONLY ordinary report snapshots; recovery/outbox evidence is not disposable.
const retireKey=k=>['moit_aden_last_saved_report_v2','moit_aden_last_saved_report_v1','moit_aden_saved_history_v1','moit_aden_saved_reports_v1','MOIT_DIR_AUTODRAFT_V40'].includes(k)||k.startsWith('moit_v567_scoped_draft_v1_');
const legacySources=()=>Object.keys(localStorage).filter(reportKey).sort();
const snapshotSources=()=>new Map(legacySources().map(key=>[key,localStorage.getItem(key)]));
let frozenSources=null;
const now=()=>new Date().toISOString();
let db=null,tabId='',head=null,committed=null,adapter=null,initialBase=null,approvedBranches=null,mismatchFields=[],startupTicket=null,phase='OPENING',lastError='',dirty=false,queued=null,timer=0,first=0,chain=Promise.resolve(),pending=0,checkpoint=null,checkpointFlight=null,activation=null,foreign=false;
const revisions=new Map(),priceRefs=new Map();
let committedContent=null;
const perf={collectCalls:0,collectMs:0,compareCalls:0,compareMs:0,commitCalls:0,commitMs:0,queueDelayMs:0};
function collect(){const t=performance.now(),s=adapter.collect();perf.collectCalls++;perf.collectMs+=performance.now()-t;return s;}
function setCommitted(state){committed=state;committedContent=comparable(state);}
function compareContent(snapshot){const t=performance.now(),content=comparable(snapshot);perf.compareCalls++;perf.compareMs+=performance.now()-t;return content;}
const rememberPrice=(id,scope,state)=>priceRefs.set(JSON.stringify([id,scope]),{draftId:id,scope,directorate:state.directorate,visitDate:state.visitDate,prices:structuredClone(state.prices||{}),reportExtra:{priceCatalogRevision:state.reportExtra?.priceCatalogRevision},source:'local'});
// Single public state invariant: no durable indication while any current
// work is dirty, queued, pending, failed, or fenced off. Keep snapshot-level
// isDurable separate: it is needed for exact pinned submission verification.
const info=()=>{
 const blocked=foreign||phase==='BLOCKED',busy=!!(dirty||queued||pending);
 const confirmed=!blocked&&!busy&&!lastError&&phase==='DURABLE'&&!!committed&&!!head;
 const visible=blocked?'BLOCKED':phase==='OPENING'?'OPENING':lastError?'ERROR':pending?'SAVING':busy?'DIRTY':confirmed?'DURABLE':'READY';
 return {phase:visible,error:lastError,pending,dirty:busy,confirmed,authoritative:blocked?'NONE':'INDEXEDDB_CANDIDATE',tabId,headGeneration:head?.generation||0,cutoverQualified:false,mismatchFields:[...mismatchFields]};
};
function emit(){global.dispatchEvent(new CustomEvent('moit-v3-primary-state',{detail:info()}));}
function status(p,e=''){phase=p;lastError=e;emit();}
function checkFence(){
 if(foreign)throw fail('LEGACY_WRITER_DETECTED');
 if(!frozenSources)return;
 const keys=legacySources();if(keys.length!==frozenSources.size||keys.some(key=>!frozenSources.has(key)||localStorage.getItem(key)!==frozenSources.get(key))){foreign=true;throw fail('LEGACY_SOURCE_CHANGED');}
}
global.addEventListener('storage',e=>{if(e.key===null||reportKey(e.key||'')){foreign=true;status('BLOCKED','LEGACY_WRITER_DETECTED');}});
async function acquire(id){
 return new Promise((resolve,reject)=>{
  navigator.locks.request('moit-v3-primary:'+id,{ifAvailable:true},async lock=>{if(!lock){resolve(false);return;}resolve(true);await new Promise(()=>{});}).catch(reject);
 });
}
async function prepareLegacy(){
 return navigator.locks.request('moit-v3-primary-migration',async()=>{
  const originals=snapshotSources(),heads=await db.listHeads();let fence=await db.readMigrationFence();
  if(fence){
   const retirement=await db.readRetirement(),entries=retirement?.entries||[];
   const records=new Map(fence.records.map(r=>[r.key,r]));
   if([...originals.keys()].some(k=>!records.has(k)))throw fail('LEGACY_SOURCE_CHANGED');
   if(entries.some(e=>!retireKey(e.key)||records.get(e.key)?.sourceId!==e.sourceId||!['PLANNED','REMOVED'].includes(e.state)))throw fail('RETIREMENT_JOURNAL_INVALID');
   for(const r of fence.records){
    const archived=await db.readArchivedSource(r.sourceId),entry=entries.find(e=>e.key===r.key);
    if(!archived||archived.key!==r.key||archived.status!==r.status||typeof archived.raw!=='string')throw fail('LEGACY_ARCHIVE_MISSING');
    if(!originals.has(r.key)){if(!entry)throw fail('LEGACY_SOURCE_CHANGED');}
    else if(entry?.state==='REMOVED'||archived.raw!==originals.get(r.key))throw fail('LEGACY_SOURCE_CHANGED');
   }
   frozenSources=originals;checkFence();
  }else{
   if(heads.length&&originals.size)throw fail('LEGACY_WRITER_AFTER_CUTOVER');
   const records=[],copied=new Map();
   for(const [key,raw] of originals){
    if(typeof raw!=='string')throw fail('LEGACY_SOURCE_CHANGED');
    const r=await db.archiveLegacy(key,raw);
    records.push({key,sourceId:r.sourceId,status:r.status});
    copied.set(key,r);
    if(r.status!=='VERIFIED')throw fail('LEGACY_QUARANTINE_REQUIRES_REVIEW');
   }
   const priorKey=sessionStorage.getItem('moit_v567_current_draft');
   let initial=null;
   for(const key of [priorKey,'moit_aden_last_saved_report_v2','moit_aden_last_saved_report_v1']){
    if(key&&copied.get(key)?.drafts.length===1){initial=copied.get(key).drafts[0];break;}
   }
   if(!initial&&originals.size)throw fail('LEGACY_ACTIVE_DRAFT_AMBIGUOUS');
   frozenSources=originals;checkFence();
   fence=await db.sealMigrationFence(records,initial);checkFence();
  }
  if(!fence.initial)return null;
  const initial=await db.restore(fence.initial.scope,fence.initial.draftId);
  if(!initial||initial.revision!==fence.initial.revision)throw fail('LEGACY_INITIAL_DRAFT_MISSING');
  return initial.state;
 });
}
async function init(){
 try{
  if(!navigator.locks||!crypto.randomUUID)throw fail('TAB_FENCE_UNAVAILABLE');
  db=await MoitV3DraftCore.create(DB);
  const migrated=await prepareLegacy();
  for(const r of await db.priceReferences())priceRefs.set(JSON.stringify([r.draftId,r.scope]),r);
  const previous=sessionStorage.getItem(TAB);let source=null;
  const releaseRaw=sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1');
  if(releaseRaw){
   const release=JSON.parse(releaseRaw),build=document.querySelector('meta[name="moit-build-id"]')?.content;
   if(release?.to===build&&release.primaryHead&&!release.primaryRestored){
    const t=release.primaryHead;
    if(t.headId!==previous||typeof t.scope!=='string'||typeof t.draftId!=='string'||!Number.isSafeInteger(t.generation)||t.generation<1||!Number.isSafeInteger(t.revision)||t.revision<1)throw fail('UPDATE_HANDOFF_IDENTITY');
    startupTicket=t;
   }
  }
  if(previous&&/^tab:[a-f0-9-]{36}$/.test(previous)){source=await db.restoreHead(previous);tabId=previous;}
  else{
   const heads=await db.listHeads();
   if(heads.length===1){tabId=heads[0].headId;source=await db.restoreHead(tabId);}
   else if(heads.length>1)throw fail('MULTIPLE_HEADS_REQUIRE_EXPLICIT_RECOVERY');
  }
  if(!tabId)tabId='tab:'+crypto.randomUUID();
  if(!await acquire(tabId)){if(startupTicket)throw fail('UPDATE_HANDOFF_TAB_BUSY');tabId='tab:'+crypto.randomUUID();if(!await acquire(tabId))throw fail('TAB_FENCE_UNAVAILABLE');head=null;}
  else{
   // Read under the acquired tab fence. A reload must not trust a snapshot
   // read before ownership was established.
   if(startupTicket){
    source=await db.restoreHead(tabId);const h=source?.head,t=startupTicket;
    if(!h||h.headId!==t.headId||h.generation<t.generation||h.generation===t.generation&&(h.scope!==t.scope||h.draftId!==t.draftId||h.revision!==t.revision))throw fail('UPDATE_HANDOFF_HEAD_MISMATCH');
   }
   head=source?.head||null;
  }
  sessionStorage.setItem(TAB,tabId);if(sessionStorage.getItem(TAB)!==tabId)throw fail('TAB_ID_NOT_DURABLE');
  if(head&&source){setCommitted(source.saved.state);revisions.set(head.scope,source.saved.revision);}
  initialBase=source?.head?.base||null;checkFence();status('READY');return source?.saved.state||migrated||null;
 }catch(e){status('BLOCKED',e.code||e.name||'STARTUP_FAILED');throw e;}
}
function start(form){if(activation)return activation;adapter=form;
 activation=(async()=>{
  const main=document.querySelector('main');if(main)main.inert=true;status('OPENING');
  try{const saved=await init();if(saved){form.apply(saved);if(initialBase)form.restoreBase?.(initialBase);if(comparable(form.collect())!==comparable(saved)){const actual=form.collect(),expected=JSON.parse(comparable(saved));mismatchFields=[...new Set([...Object.keys(actual),...Object.keys(expected)])].filter(k=>JSON.stringify(actual[k])!==JSON.stringify(expected[k]));throw fail('STARTUP_ROUNDTRIP_MISMATCH');}
   if(!head&&!await commit(form.collect()))throw fail('STARTUP_SAVE_FAILED');}
   if(head&&committed&&!pending&&!queued&&!lastError&&isDurable(form.collect())){dirty=false;status('DURABLE');}
   if(startupTicket){
    if(!info().confirmed||!isCurrentDurable(form.collect()))throw fail('UPDATE_HANDOFF_NOT_DURABLE');
    // Keep the normal release marker for diagnostics and cooldown and mark
    // the one-time pending handoff as verified.
    const marker=JSON.parse(sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1'));
    if(JSON.stringify(marker?.primaryHead)!==JSON.stringify(startupTicket))throw fail('UPDATE_HANDOFF_TICKET_CHANGED');
    const restored={...marker,primaryRestored:{headId:head.headId,generation:head.generation,revision:head.revision,scope:head.scope}};
    // Retain original ticket and verified restoration for diagnostics; future
    // ordinary reloads are governed by the normal tab fence.
    const raw=JSON.stringify(restored);sessionStorage.setItem('MOIT_MANDATORY_RELOAD_V1',raw);
    if(sessionStorage.getItem('MOIT_MANDATORY_RELOAD_V1')!==raw)throw fail('UPDATE_HANDOFF_TICKET_UNVERIFIED');
   }
   if(main)main.inert=false;form.onReady?.();return true;
  }catch(e){status('BLOCKED',e.code||e.name||'STARTUP_FAILED');form.onError?.(lastError);return false;}
 })();return activation;
}
function isDurable(snapshot){return !!committed&&!foreign&&phase!=='BLOCKED'&&committedContent===compareContent(snapshot);}
function snapshotWithStamp(s){const copy=structuredClone(s);copy._savedAt=copy.visitDate+' ('+new Date().toLocaleTimeString('ar-YE',{hour:'2-digit',minute:'2-digit'})+')';copy._savedAtIso=now();return copy;}
function commit(snapshot){
 if(foreign||phase==='BLOCKED'||!db||!tabId)return Promise.resolve(false);
 const started=performance.now();perf.commitCalls++;
 const data=structuredClone(snapshot),rawBase=adapter?.cloudBase?.(),base=rawBase&&rawBase.reportId===data.cloudReportId&&Number(rawBase.revision)===Number(data.cloudRevision)?structuredClone(rawBase):null;
 // Change the phase before emitting, not only after the IDB promise settles.
 pending++;dirty=true;phase='SAVING';emit();
 const job=chain.then(async()=>{
  if(phase==='BLOCKED'||!db||!tabId)throw fail('PRIMARY_NOT_READY');
  checkFence();
  if(isDurable(data)&&JSON.stringify(head?.base||null)===JSON.stringify(base))return true;
  const scope=scopeOf(data),key=JSON.stringify([scope.directorate,scope.date,scope.shift,scope.cloudReportId,scope.cloudRevision]);
  const id=tabId;
  let rev=revisions.get(key);
  if(rev===undefined){const old=await db.restore(scope,id);rev=old?.revision||0;revisions.set(key,rev);}
  const gen=(head?.generation||0)+1;
  const saved=await db.save({scope,draftId:id,expectedRevision:rev,generation:gen,state:snapshotWithStamp(data),head:{headId:id,expectedGeneration:gen-1,generation:gen,base}});
  head=saved.head;revisions.set(key,saved.revision);setCommitted(saved.state);rememberPrice(id,key,committed);
  checkFence();return true;
 });
 chain=job.catch(()=>{});
 return job.then(ok=>{if(foreign||phase==='BLOCKED')return false;lastError='';return ok;},e=>{if(foreign||phase==='BLOCKED'){phase='BLOCKED';lastError=lastError||e.code||e.name||'LEGACY_WRITER_DETECTED';return false;}lastError=e.code||e.name||'SAVE_FAILED';if(['HEAD_CONFLICT','DRAFT_CONFLICT','LEGACY_SOURCE_CHANGED','LEGACY_WRITER_DETECTED'].includes(lastError)){foreign=true;phase='BLOCKED';}else phase='ERROR';return false;}).finally(()=>{
  perf.commitMs+=performance.now()-started;pending--;
  // A newer event or queued write stays dirty even if the older job succeeded.
  if(foreign||phase==='BLOCKED'){phase='BLOCKED';dirty=true;emit();return;}
  try{dirty=!!queued||pending>0||!!lastError||!adapter||!isDurable(collect());}
  catch(e){dirty=true;lastError=e.code||e.name||'FORM_VERIFY_FAILED';}
  phase=lastError?'ERROR':pending?'SAVING':dirty?'DIRTY':'DURABLE';emit();
  if(!pending&&queued)armAutosave();
 });
}
const CURRENT=Symbol('collect-on-flush');
function scheduleCurrent(){if(!adapter||phase==='OPENING'||phase==='BLOCKED')return false;const dir=document.getElementById('directorateSelect')?.value,date=document.getElementById('visitDateInput')?.value;if(!dir||!date)return false;return queue(CURRENT);}
function schedule(snapshot){
 if(phase==='OPENING'||phase==='BLOCKED')return false;
 if(!snapshot?.directorate||!snapshot?.visitDate)return false;
 if(isCurrentDurable(snapshot))return true;
 return queue(structuredClone(snapshot));
}
function armAutosave(){
 if(timer)clearTimeout(timer);timer=0;
 // A single in-flight autosave; retain only the newest pending form. Explicit
 // scope-transition/checkpoint writes still use the serialized commit chain.
 if(pending||!queued||foreign||phase==='BLOCKED')return;
 timer=setTimeout(()=>{
  timer=0;if(pending||!queued||foreign||phase==='BLOCKED')return;
  perf.queueDelayMs+=Date.now()-first;first=0;const next=queued;queued=null;
  try{const snapshot=next===CURRENT?collect():next;void commit(snapshot);}
  catch(e){queued=next;dirty=true;status('ERROR',e.code||e.name||'FORM_COLLECT_FAILED');}
 },Math.max(0,Math.min(16,80-(Date.now()-first))));
}
function queue(value){
 queued=value;dirty=true;if(!first)first=Date.now();status('DIRTY');armAutosave();return false;
}
async function flush(snapshot){
 if(phase==='OPENING'||phase==='BLOCKED')return false;
 if(timer)clearTimeout(timer);timer=0;first=0;queued=null;
 const ok=await commit(snapshot);
 return ok&&isDurable(snapshot);
}
function isCurrentDurable(snapshot){return info().confirmed&&isDurable(snapshot);}
async function flushCurrent(){if(!adapter)return false;const s=collect();return await flush(s)&&isCurrentDurable(collect());}
function checkpointReady(snapshot){return !!checkpoint&&checkpoint.content===comparable(snapshot)&&!foreign;}
async function saveCheckpoint(snapshot,reason){
 if(checkpointReady(snapshot))return true;
 if(checkpointFlight){await checkpointFlight;if(checkpointReady(snapshot))return true;}
 checkpointFlight=(async()=>{
  if(!await flush(snapshot))return false;
  const scope=scopeOf(snapshot),draftId='checkpoint:'+crypto.randomUUID();
  try{checkFence();await db.save({scope,draftId,expectedRevision:0,generation:1,state:snapshotWithStamp(snapshot)});checkpoint={content:comparable(snapshot),draftId,reason};rememberPrice(draftId,JSON.stringify([scope.directorate,scope.date,scope.shift,scope.cloudReportId,scope.cloudRevision]),snapshot);return true;}
  catch(e){lastError=e.code||e.name;emit();return false;}
 })();
 try{return await checkpointFlight;}finally{checkpointFlight=null;}
}
async function archiveRecovery(key,raw){if(!db||phase==='BLOCKED')throw fail('PRIMARY_NOT_READY');checkFence();const r=await db.archiveLegacy(key,raw);return !!r.sourceId;}
function requireCheckpoint(snapshot,reason){if(checkpointReady(snapshot))return true;void saveCheckpoint(snapshot,reason);return false;}
function evidenceDurable(key,photos){
 if(!committed||foreign||phase==='BLOCKED')return false;
 const k=typeof key==='string'?JSON.parse(key):key,s=committed;
 if(s.directorate!==k[0]||s.visitDate!==k[1]||(s.shift||'')!==k[2]||(s.cloudReportId||'')!==k[6]||(s.cloudRevision||0)!==k[7])return false;
 const row=s.logRows?.find(x=>x.violationId===k[3]&&(x.evidenceOwner||'')===k[4]&&(x.ownerReportId||'')===k[5]);
 return !!row&&JSON.stringify(row.photos||[])===JSON.stringify(photos);
}
// Bind the immutable source to BOTH the exact wire operation and its canonical payload.
function submissionScope(payload){
 if(!payload||typeof payload.operationId!=='string'||!payload.operationId.trim()||payload.operationId.length>200||!Number.isSafeInteger(payload.baseRevision)||payload.baseRevision<0)throw fail('INVALID_SUBMISSION_IDENTITY');
 return {directorate:payload.directorate,date:payload.visitDate,shift:payload.extraData?.shift||'',cloudReportId:payload.reportId||'',cloudRevision:payload.baseRevision};
}
async function submissionId(payload,formDigest){
 if(typeof global.moitCanonicalReportHash!=='function')throw fail('CANONICAL_HASH_UNAVAILABLE');
 const hash=await global.moitCanonicalReportHash(payload);
 if(!/^[a-f0-9]{64}$/i.test(hash))throw fail('INVALID_SUBMISSION_HASH');
 return 'submission:'+formDigest+':'+encodeURIComponent(payload.operationId)+':'+hash;
}
async function pinSubmission(snapshot,formDigest,payload){
 if(!/^[a-f0-9]{64}$/i.test(formDigest||'')||!isDurable(snapshot)||!adapter?.digest)return false;
 try{checkFence();
  const scope=submissionScope(payload);
  if(JSON.stringify(scope)!==JSON.stringify(scopeOf(snapshot))||await adapter.digest(snapshot)!==formDigest)throw fail('SUBMISSION_SCOPE_OR_DIGEST_MISMATCH');
  const id=await submissionId(payload,formDigest);
  if(!isDurable(snapshot))throw fail('SUBMISSION_STATE_CHANGED');
  let saved=await db.restore(scope,id);
  if(!saved)saved=await db.save({scope,draftId:id,expectedRevision:0,generation:1,state:snapshotWithStamp(snapshot)});
  if(comparable(saved.state)!==comparable(snapshot))throw fail('SUBMISSION_DIGEST_CONFLICT');
  checkFence();return true;
 }catch(e){lastError=e.code||e.name;emit();return false;}
}
async function recordReceipt(receipt,payload,formDigest){
 if(!/^[a-f0-9]{64}$/i.test(formDigest||'')||!adapter?.digest)return false;
 try{checkFence();
  const scope=submissionScope(payload),id=await submissionId(payload,formDigest);
  if(typeof global.moitReceiptOK!=='function'||!global.moitReceiptOK(receipt,payload)||receipt.payloadHash!==id.slice(-64))throw fail('RECEIPT_IDENTITY_MISMATCH');
  const source=await db.restore(scope,id);
  if(!source||await adapter.digest(source.state)!==formDigest)throw fail('RECEIPT_SOURCE_MISSING');
  const record={operationId:receipt.operationId,reportId:receipt.reportId,directorate:receipt.directorate,visitDate:receipt.visitDate,revision:receipt.revision,payloadHash:receipt.payloadHash,formDigest,auditLogged:receipt.auditLogged,evidenceFailedCount:receipt.evidenceFailedCount};
  return await db.recordReceipt(record,scope,id,source.revision);
 }catch(e){lastError=e.code||e.name;emit();return false;}
}
async function conflictBranches(snapshot){
 if(!db||phase==='BLOCKED')throw fail('PRIMARY_NOT_READY');checkFence();const result=[];
 for(const h of await db.listHeads()){
  if(h.headId===tabId)continue;const [dir,date]=JSON.parse(h.scope);
  if(dir!==snapshot.directorate||date!==snapshot.visitDate)continue;
  const x=await db.restoreHead(h.headId);if(x&&comparable(x.saved.state)!==comparable(snapshot))result.push({id:h.headId,generation:h.generation,scope:h.scope});
 }
 return result.sort((a,b)=>a.id.localeCompare(b.id));
}
async function canSubmit(snapshot){const branches=await conflictBranches(snapshot);return !branches.length||approvedBranches===JSON.stringify({scope:scopeOf(snapshot),content:comparable(snapshot),branches});}
async function approveConflicts(snapshot){approvedBranches=JSON.stringify({scope:scopeOf(snapshot),content:comparable(snapshot),branches:await conflictBranches(snapshot)});return true;}
async function exportRecovery(){
 const current=adapter?.collect?.()||null;let durable=null,error='',outbox=null,outboxError='';
 try{if(db)durable=await db.recoveryBundle();}catch(e){error=e.code||e.name||'EXPORT_FAILED';}
 // The queue is separately authoritative. Export it explicitly; never imply an
 // atomic cross-database snapshot. A concurrent queue mutation marks the export incomplete.
 try{if(!adapter?.exportOutbox)throw fail('OUTBOX_EXPORT_UNAVAILABLE');const before=await adapter.exportOutbox();const after=await adapter.exportOutbox();if(JSON.stringify(before)!==JSON.stringify(after))throw fail('OUTBOX_CHANGED_DURING_EXPORT');outbox=after;}catch(e){outboxError=e.code||e.name||'OUTBOX_EXPORT_FAILED';}
 return {format:'moit-v3-recovery-with-current-v1',durable,unsaved:current&&!isDurable(current)?{status:'UNCONFIRMED',state:current}:null,error,outbox,outboxError,atomicAcrossDatabases:false};
}
// Owner-authorized local retirement. Old builds do not honor Web Locks;
 // require a deliberate closed-tab confirmation, and retain immutable archives.
 // No deletion of recovery keys, pending queue, evidence, prices or shared caches.
async function retireLegacy(){
 if(!adapter?.cleanupSafe||!adapter.cleanupSafe())throw fail('CLEANUP_BUSY');
 if(!await flushCurrent()||!head||!isDurable(adapter.collect()))throw fail('CLEANUP_NOT_DURABLE');
 return navigator.locks.request('moit-v3-primary-migration',async()=>{
  checkFence();
  if(!adapter.cleanupSafe()||pending||queued||checkpointFlight||!isDurable(adapter.collect()))throw fail('CLEANUP_BUSY');
  const locks=await navigator.locks.query();
  if(locks.held.some(l=>l.name.startsWith('moit-v3-primary:')&&l.name!=='moit-v3-primary:'+tabId))throw fail('CLEANUP_OTHER_TAB');
  const queueBefore=await adapter.exportOutbox();
  if(queueBefore.rows.length)throw fail('CLEANUP_PENDING_OUTBOX');
  const fence=await db.readMigrationFence();if(!fence)throw fail('CLEANUP_FENCE_MISSING');
  let journal=await db.readRetirement();
  const entries=structuredClone(journal?.entries||[]),targets=[];
  for(const r of fence.records){
   if(!retireKey(r.key)||r.status!=='VERIFIED')continue;
   const a=await db.readArchivedSource(r.sourceId);
   if(!a||a.status!=='VERIFIED'||typeof a.raw!=='string')throw fail('CLEANUP_ARCHIVE_MISSING');
   const current=localStorage.getItem(r.key),prior=entries.find(e=>e.key===r.key);
   if(current===null){if(prior?.state==='PLANNED')targets.push({key:r.key,raw:null,entry:prior});continue;}
   if(prior?.state==='REMOVED'||current!==a.raw)throw fail('LEGACY_SOURCE_CHANGED');
   // Recheck exact round-trip of all original report versions and their images.
   const verified=await db.archiveLegacy(r.key,a.raw);
   if(verified.status!=='VERIFIED'||verified.sourceId!==r.sourceId)throw fail('CLEANUP_ARCHIVE_UNVERIFIED');
   const e=prior||{key:r.key,sourceId:r.sourceId,state:'PLANNED'};
   if(!prior)entries.push(e);
   targets.push({key:r.key,raw:current,entry:e});
  }
  if(!targets.length)return {removed:0,utf16Bytes:0};
  checkFence();
  if(!adapter.cleanupSafe()||pending||queued||!isDurable(adapter.collect()))throw fail('CLEANUP_BUSY');
  const queueAfter=await adapter.exportOutbox();
  if(JSON.stringify(queueBefore)!==JSON.stringify(queueAfter)||queueAfter.rows.length)throw fail('CLEANUP_PENDING_OUTBOX');
  const intent={id:'legacy-retirement-v1',entries,updatedAt:now()};
  journal=await db.writeRetirement(journal,intent);
  // No await between comparison and removal. This is not a cross-tab atomic CAS;
  // retained raw archives and detection of any reappearing key protect recovery.
  let removed=0,utf16Bytes=0;
  for(const target of targets){
   if(!adapter.cleanupSafe()||pending||queued||!isDurable(adapter.collect()))throw fail('CLEANUP_BUSY');
   checkFence();
   if(localStorage.getItem(target.key)!==target.raw)throw fail('LEGACY_SOURCE_CHANGED');
   if(target.raw!==null){
    localStorage.removeItem(target.key);
    if(localStorage.getItem(target.key)!==null)throw fail('CLEANUP_REMOVE_FAILED');
    frozenSources.delete(target.key);removed++;utf16Bytes+=2*(target.key.length+target.raw.length);
   }
   target.entry.state='REMOVED';
  }
  checkFence();
  await db.writeRetirement(journal,{id:'legacy-retirement-v1',entries,updatedAt:now()});
  checkFence();return {removed,utf16Bytes};
 });
}
async function recoverableHeads(){if(!db)return [];return (await db.listHeads()).map(h=>({headId:h.headId,scope:JSON.parse(h.scope),updatedAt:h.updatedAt}));}
function chooseHead(id){if(!/^tab:[a-f0-9-]{36}$/.test(id))throw fail('INVALID_HEAD');sessionStorage.setItem(TAB,id);location.reload();}
function updateGate(snapshot){
 if(phase==='OPENING'||phase==='BLOCKED'||foreign||pending||queued||checkpointFlight||!isCurrentDurable(snapshot)){if(!foreign&&phase!=='OPENING'&&phase!=='BLOCKED'&&!pending&&!queued&&!checkpointFlight)void flush(snapshot);return false;}
 // The durable head itself is the handoff. No image data goes into sessionStorage.
 return !!head;
}
global.addEventListener('beforeunload',e=>{if(phase==='BLOCKED'||dirty||pending||queued){e.preventDefault();e.returnValue='';}});
global.MoitV3Primary=Object.freeze({start,schedule,scheduleCurrent,flush,flushCurrent,isDurable,isCurrentDurable,evidenceDurable,updateGate,saveCheckpoint,requireCheckpoint,info,head:()=>head?structuredClone(head):null,committed:()=>committed?structuredClone(committed):null,listDrafts:async()=>db?db.listDrafts():[],restoreDraft:async(scope,id)=>{checkFence();return db.restore(scope,id);},priceReferences:dir=>[...priceRefs.values()].filter(x=>x.directorate===dir),archiveRecovery,pinSubmission,recordReceipt,listReceipts:async()=>db.listReceipts(),canSubmit,approveConflicts,recoverableHeads,chooseHead,accounting:async()=>db.accounting(),performanceStats:()=>({primary:{...perf},core:db?.performanceStats()||null}),exportRecovery,legacySources,retireLegacy});
})(globalThis);
