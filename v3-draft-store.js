/* V3 draft storage foundation. Not enabled in production UI until cutover qualification. */
(function(global){
'use strict';
const DB='MOIT_V3_DraftCore', VERSION=5;
const err=(code)=>Object.assign(new Error(code),{code});
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async b=>hex(await crypto.subtle.digest('SHA-256',b));
function scopeKey(scope){
 if(!scope||typeof scope.directorate!=='string'||!scope.directorate.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(scope.date)||typeof scope.shift!=='string')throw err('INVALID_SCOPE');
 return JSON.stringify([scope.directorate,scope.date,scope.shift,scope.cloudReportId||'',scope.cloudRevision??0]);
}
function open(name){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open(name,VERSION);
  r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains('drafts'))db.createObjectStore('drafts',{keyPath:['scope','draftId']});if(!db.objectStoreNames.contains('attachments')){const a=db.createObjectStore('attachments',{keyPath:['scope','digest','slot']});a.createIndex('byDigest',['scope','digest']);}if(!db.objectStoreNames.contains('migrationJournal'))db.createObjectStore('migrationJournal',{keyPath:'sourceId'});if(!db.objectStoreNames.contains('heads'))db.createObjectStore('heads',{keyPath:'headId'});if(!db.objectStoreNames.contains('migrationFence'))db.createObjectStore('migrationFence',{keyPath:'id'});if(!db.objectStoreNames.contains('receipts'))db.createObjectStore('receipts',{keyPath:'operationId'});};
  r.onerror=()=>reject(r.error||err('OPEN_FAILED'));
  r.onblocked=()=>reject(err('OPEN_BLOCKED'));
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();resolve(db);};
 });
}
function run(db,names,mode,body){
 return new Promise((resolve,reject)=>{
  let t,result,reason;
  try{t=db.transaction(names,mode);}catch(e){reject(e);return;}
  const fail=e=>{reason=e;try{t.abort();}catch(_){}};
  t.oncomplete=()=>resolve(result);
  t.onabort=()=>reject(reason||t.error||err('TX_ABORTED'));
  try{body(t,v=>{result=v},fail);}catch(e){fail(e);}
 });
}
function jpeg(value){
 if(typeof value!=='string'||!value.startsWith('data:image/jpeg;base64,'))return null;
 try{const raw=value.slice(23),decoded=atob(raw);if(btoa(decoded)!==raw)return null;return Uint8Array.from(decoded,c=>c.charCodeAt(0));}catch(_){return null;}
}
function toDataURL(bytes){
 let b='';for(let i=0;i<bytes.length;i+=16384)b+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return 'data:image/jpeg;base64,'+btoa(b);
}
function validateState(scope,state){
 if(!state||typeof state!=='object'||Array.isArray(state)||state.directorate!==scope.directorate||state.visitDate!==scope.date||(state.shift||'')!==scope.shift||(state.cloudReportId||'')!==(scope.cloudReportId||'')||(state.cloudRevision??0)!==(scope.cloudRevision??0))throw err('STATE_SCOPE_MISMATCH');
}
async function create(name=DB,{hash=digest}={}){
 const db=await open(name);
 const candidates=(scope,d)=>run(db,['attachments'],'readonly',(t,set)=>{const q=t.objectStore('attachments').index('byDigest').getAll(IDBKeyRange.only([scope,d]));q.onsuccess=()=>set(q.result);});
 async function prepare(scope,state){
  const raw=structuredClone(state),refs=[],newRecords=[],groups=new Map(),photoHashes=new Map();
  for(const [rowIndex,row] of (Array.isArray(raw.logRows)?raw.logRows:[]).entries()){
   if(!Array.isArray(row?.photos))continue;
   for(const [photoIndex,p] of row.photos.entries()){
    let photo=photoHashes.get(p);if(!photo){const bytes=jpeg(p);if(!bytes)continue;photo={bytes,d:await hash(bytes)};photoHashes.set(p,photo);}
    const {bytes,d}=photo;if(typeof d!=='string'||!d)throw err('INVALID_DIGEST');
    if(!groups.has(d)){
     const found=await candidates(scope,d);
     const group=[];
     for(const a of found){if(!(a.blob instanceof Blob)||a.blob.type!=='image/jpeg'||a.blob.size!==a.size)throw err('INVALID_ATTACHMENT');group.push({record:a,bytes:new Uint8Array(await a.blob.arrayBuffer())});}
     groups.set(d,group);
    }
    const group=groups.get(d);let item=group.find(x=>same(x.bytes,bytes));
    if(!item){const slot=group.reduce((m,x)=>Math.max(m,x.record.slot),-1)+1;const record={scope,digest:d,slot,size:bytes.length,blob:new Blob([bytes],{type:'image/jpeg'})};item={record,bytes};group.push(item);newRecords.push(record);}
    refs.push({rowIndex,photoIndex,digest:d,slot:item.record.slot,size:bytes.length});
    row.photos[photoIndex]=null;
   }
  }
  return {raw,refs,newRecords};
 }
 async function restore(scope,draftId){
  const key=scopeKey(scope);
  const read=await run(db,['drafts','attachments'],'readonly',(t,set,fail)=>{
   const q=t.objectStore('drafts').get([key,draftId]);
   q.onsuccess=()=>{
    const record=q.result;if(!record){set(null);return;}
    const blobs=[];let pending=record.refs.length;if(!pending){set({record,blobs});return;}
    for(const [i,ref] of record.refs.entries()){
     const a=t.objectStore('attachments').get([key,ref.digest,ref.slot]);
     a.onsuccess=()=>{if(!a.result||!(a.result.blob instanceof Blob)||a.result.blob.type!=='image/jpeg'||a.result.blob.size!==ref.size){fail(err('MISSING_ATTACHMENT'));return;}blobs[i]=a.result.blob;if(--pending===0)set({record,blobs});};
    }
   };
  });
  if(!read)return null;
  const {record,blobs}=read,state=record.state;
  for(const [i,ref] of record.refs.entries()){
   const row=state.logRows?.[ref.rowIndex];if(!Array.isArray(row?.photos)||row.photos[ref.photoIndex]!==null)throw err('INVALID_REFERENCE');
   const bytes=new Uint8Array(await blobs[i].arrayBuffer());if(await hash(bytes)!==ref.digest)throw err('ATTACHMENT_DIGEST_MISMATCH');row.photos[ref.photoIndex]=toDataURL(bytes);
  }
  validateState(scope,state);return {draftId,revision:record.revision,generation:record.generation,state};
 }
 async function save({scope,draftId,expectedRevision,generation,state,head=null}){
  if(typeof draftId!=='string'||!draftId||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!Number.isSafeInteger(generation)||generation<0)throw err('INVALID_WRITE');
  const key=scopeKey(scope);validateState(scope,state);const input=structuredClone(state);
  if(head&&(!head.headId||!Number.isSafeInteger(head.expectedGeneration)||head.expectedGeneration<0||!Number.isSafeInteger(head.generation)||head.generation!==head.expectedGeneration+1))throw err('INVALID_HEAD');
  for(let attempt=0;attempt<3;attempt++){
   const p=await prepare(key,input);
   try{
    await run(db,head?['drafts','attachments','heads']:['drafts','attachments'],'readwrite',(t,set,fail)=>{
     const drafts=t.objectStore('drafts'),attachments=t.objectStore('attachments'),q=drafts.get([key,draftId]);
     const commit=()=>{
      const prior=q.result;if((prior?.revision??0)!==expectedRevision||prior&&generation<=prior.generation){fail(err('DRAFT_CONFLICT'));return;}
      for(const a of p.newRecords)attachments.add(a);
      for(const ref of p.refs){const a=attachments.get([key,ref.digest,ref.slot]);a.onsuccess=()=>{if(!a.result||a.result.size!==ref.size)fail(err('MISSING_ATTACHMENT'));};}
      drafts.put({scope:key,draftId,revision:expectedRevision+1,generation,state:p.raw,refs:p.refs});
      if(head)t.objectStore('heads').put({headId:head.headId,scope:key,draftId,revision:expectedRevision+1,generation:head.generation,updatedAt:input._savedAtIso||new Date().toISOString(),base:head.base||null});
      set(true);
     };
     q.onsuccess=()=>{if(!head){commit();return;}const h=t.objectStore('heads').get(head.headId);h.onsuccess=()=>{if((h.result?.generation??0)!==head.expectedGeneration){fail(err('HEAD_CONFLICT'));return;}commit();};};
    });
   }catch(e){if(e?.name==='ConstraintError'&&attempt<2)continue;throw e;}
   const saved=await restore(scope,draftId);
   if(!saved||saved.revision!==expectedRevision+1||saved.generation!==generation||JSON.stringify(saved.state)!==JSON.stringify(input))throw err('DURABILITY_READBACK_MISMATCH');
   if(head){const h=await readHead(head.headId);if(!h||h.generation!==head.generation||h.draftId!==draftId||h.revision!==saved.revision)throw err('HEAD_READBACK_MISMATCH');}
   return {...saved,status:'DURABLE'};
  }
  throw err('WRITE_RETRY_EXHAUSTED');
 }
 const stats=()=>run(db,['drafts','attachments'],'readonly',(t,set)=>{let d,a;const done=()=>{if(d!==undefined&&a!==undefined)set({drafts:d,attachments:a.length,blobBytes:a.reduce((n,x)=>n+x.size,0)});};const q=t.objectStore('drafts').count(),r=t.objectStore('attachments').getAll();q.onsuccess=()=>{d=q.result;done();};r.onsuccess=()=>{a=r.result;done();};});
 async function readHead(headId){
  return run(db,['heads'],'readonly',(t,set)=>{const q=t.objectStore('heads').get(headId);q.onsuccess=()=>set(q.result||null);});
 }
 async function listHeads(){
  return run(db,['heads'],'readonly',(t,set)=>{const q=t.objectStore('heads').getAll();q.onsuccess=()=>set(q.result);});
 }
 async function restoreHead(headId){
  const h=await readHead(headId);if(!h)return null;
  const [directorate,date,shift,cloudReportId,cloudRevision]=JSON.parse(h.scope);
  const saved=await restore({directorate,date,shift,cloudReportId,cloudRevision},h.draftId);
  const latest=await readHead(headId);
  if(!saved||saved.revision!==h.revision||JSON.stringify(latest)!==JSON.stringify(h))throw err('HEAD_CHANGED_OR_MISSING');
  return {head:h,saved};
 }
 async function accounting(){
  return run(db,['drafts','attachments','migrationJournal','heads','migrationFence','receipts'],'readonly',(t,set)=>{
   const result={},names=['drafts','attachments','migrationJournal','heads','migrationFence','receipts'];let remaining=names.length;
   const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
   for(const name of names){const q=t.objectStore(name).getAll();q.onsuccess=()=>{const records=q.result;result[name]={count:records.length,jsonUtf8Bytes:records.reduce((n,r)=>n+bytes(r),0),blobBytes:name==='attachments'?records.reduce((n,r)=>n+r.size,0):0};if(--remaining===0)set(result);};}
  });
 }
 async function recordReceipt(record,scope,draftId,revision){
  if(!record||!record.operationId||!record.reportId||!record.payloadHash||record.directorate!==scope.directorate||record.visitDate!==scope.date)throw err('INVALID_RECEIPT_RECORD');
  const key=scopeKey(scope),value={...structuredClone(record),source:{scope:key,draftId,revision}};
  await run(db,['receipts','drafts','attachments'],'readwrite',(t,set,fail)=>{
   const drafts=t.objectStore('drafts'),receipts=t.objectStore('receipts'),q=drafts.get([key,draftId]);
   q.onsuccess=()=>{const d=q.result;if(!d||d.revision!==revision){fail(err('RECEIPT_SOURCE_MISSING'));return;}
    for(const ref of d.refs){const a=t.objectStore('attachments').get([key,ref.digest,ref.slot]);a.onsuccess=()=>{if(!a.result||a.result.size!==ref.size)fail(err('RECEIPT_ATTACHMENT_MISSING'));};}
    const old=receipts.get(value.operationId);old.onsuccess=()=>{if(old.result&&JSON.stringify(old.result)!==JSON.stringify(value)){fail(err('RECEIPT_CONFLICT'));return;}if(!old.result)receipts.add(value);set(true);};
   };
  });
  const saved=await run(db,['receipts'],'readonly',(t,set)=>{const q=t.objectStore('receipts').get(value.operationId);q.onsuccess=()=>set(q.result);});
  if(JSON.stringify(saved)!==JSON.stringify(value))throw err('RECEIPT_READBACK_FAILED');return true;
 }
 async function listReceipts(){return run(db,['receipts'],'readonly',(t,set)=>{const q=t.objectStore('receipts').getAll();q.onsuccess=()=>set(q.result);});}
 async function priceReferences(){
  return run(db,['drafts'],'readonly',(t,set)=>{const q=t.objectStore('drafts').getAll();q.onsuccess=()=>set(q.result.map(r=>({draftId:r.draftId,scope:r.scope,directorate:r.state.directorate,visitDate:r.state.visitDate,prices:r.state.prices,reportExtra:{priceCatalogRevision:r.state.reportExtra?.priceCatalogRevision},source:'local'})));});
 }
 async function listDrafts(){
  return run(db,['drafts'],'readonly',(t,set)=>{const q=t.objectStore('drafts').getAll();q.onsuccess=()=>set(q.result.map(r=>({scope:JSON.parse(r.scope),draftId:r.draftId,revision:r.revision,generation:r.generation,lastSavedAt:r.state?._savedAtIso||'',imageCount:r.refs.length})));});
 }
 function scopeOf(state){return {directorate:state.directorate,date:state.visitDate,shift:state.shift||'',cloudReportId:state.cloudReportId||'',cloudRevision:state.cloudRevision??0};}
 function journalGet(id){return run(db,['migrationJournal'],'readonly',(t,set)=>{const q=t.objectStore('migrationJournal').get(id);q.onsuccess=()=>set(q.result);});}
 function journalPut(record){return run(db,['migrationJournal'],'readwrite',(t,set)=>{t.objectStore('migrationJournal').put(record);set(true);});}
 async function journalList(){return run(db,['migrationJournal'],'readonly',(t,set)=>{const q=t.objectStore('migrationJournal').getAll();q.onsuccess=()=>set(q.result);});}
 // Every source version is immutable; leave original LocalStorage untouched.
 async function archiveLegacy(key,raw){
  if(typeof key!=='string'||typeof raw!=='string')throw err('INVALID_SOURCE');
  const hashRaw=await digest(new TextEncoder().encode(JSON.stringify([key,raw]))),sourceId='source:'+hashRaw;
  let entry=await journalGet(sourceId);
  if(entry&&entry.raw!==raw)throw err('SOURCE_DIGEST_COLLISION');
  if(!entry){entry={sourceId,key,raw,bytes:2*(key.length+raw.length),status:'DISCOVERED',drafts:[],reason:''};await journalPut(entry);}
  let parsed;try{parsed=JSON.parse(raw);}catch(_){entry.status='QUARANTINED';entry.reason='INVALID_JSON';await journalPut(entry);return {sourceId,status:entry.status,reason:entry.reason,drafts:[]};}
  let states=[];
  if(key==='moit_aden_saved_history_v1'||key==='moit_aden_saved_reports_v1'){
   if(Array.isArray(parsed))states=parsed.map((x,i)=>({state:x?.state,index:i}));else entry.reason='UNKNOWN_HISTORY_SCHEMA';
  }else if(key==='MOIT_DIR_AUTODRAFT_V40'){if(parsed?.fullState)states=[{state:parsed.fullState,index:0}];else entry.reason='PARTIAL_V40_PROTECTED';}
  else if(key.startsWith('moit_v548_recovery_')){if(parsed?.state)states=[{state:parsed.state,index:0}];else entry.reason='RECOVERY_OR_OUTBOX_PROTECTED';}
  else if(key.startsWith('moit_v567_scoped_draft_v1_')||['moit_aden_last_saved_report_v2','moit_aden_last_saved_report_v1'].includes(key)){states=[{state:parsed,index:0}];}
  else entry.reason='NON_DRAFT_SOURCE_PROTECTED';
  let incomplete=false;const copied=[];
  for(const item of states){
   const state=item.state;
   if(!state||typeof state!=='object'||Array.isArray(state)||typeof state.directorate!=='string'||typeof state.visitDate!=='string'||!state.prices||!Array.isArray(state.gasRows)||!Array.isArray(state.logRows)){incomplete=true;continue;}
   const scope=scopeOf(state);
   try{scopeKey(scope);validateState(scope,state);}catch(_){incomplete=true;continue;}
   const draftId='legacy:'+hashRaw+':'+item.index;
   let saved=await restore(scope,draftId);
   if(!saved){
    try{saved=await save({scope,draftId,expectedRevision:0,generation:1,state});}
    catch(e){if(e.code!=='DRAFT_CONFLICT')throw e;saved=await restore(scope,draftId);}
   }
   if(!saved||JSON.stringify(saved.state)!==JSON.stringify(state))throw err('LEGACY_ROUNDTRIP_MISMATCH');
   copied.push({scope,draftId,revision:saved.revision});
  }
  entry.drafts=copied;
  entry.status=states.length&&!incomplete&&copied.length===states.length?'VERIFIED':'QUARANTINED';
  if(incomplete)entry.reason='INCOMPLETE_OR_UNKNOWN_STATE';
  if(!states.length&&!entry.reason)entry.reason='NO_RECOGNIZED_DRAFT';
  await journalPut(entry);
  const verified=await journalGet(sourceId);
  if(!verified||verified.raw!==raw||verified.status!==entry.status||JSON.stringify(verified.drafts)!==JSON.stringify(copied))throw err('JOURNAL_VERIFY_FAILED');
  return {sourceId,status:entry.status,reason:entry.reason,drafts:copied};
 }
 // Read-only rollback bundle; no key deletion or automatic overwrite.
 async function readMigrationFence(){return run(db,['migrationFence'],'readonly',(t,set)=>{const q=t.objectStore('migrationFence').get('legacy-v1');q.onsuccess=()=>set(q.result||null);});}
 async function sealMigrationFence(records,initial){const fence={id:'legacy-v1',records:structuredClone(records),initial:structuredClone(initial),sealedAt:new Date().toISOString()};await run(db,['migrationFence'],'readwrite',(t,set)=>{t.objectStore('migrationFence').add(fence);set(true);});const read=await readMigrationFence();if(JSON.stringify(read)!==JSON.stringify(fence))throw err('MIGRATION_FENCE_VERIFY');return read;}
 // Durable per-source retirement intent, independent of the original migration fence.
 async function readRetirement(){return run(db,['migrationFence'],'readonly',(t,set)=>{const q=t.objectStore('migrationFence').get('legacy-retirement-v1');q.onsuccess=()=>set(q.result||null);});}
 async function writeRetirement(expected,next){
  await run(db,['migrationFence'],'readwrite',(t,set,fail)=>{
   const store=t.objectStore('migrationFence'),q=store.get('legacy-retirement-v1');
   q.onsuccess=()=>{if(JSON.stringify(q.result||null)!==JSON.stringify(expected||null)){fail(err('RETIREMENT_CHANGED'));return;}store.put(next);set(true);};
  });
  const read=await readRetirement();if(JSON.stringify(read)!==JSON.stringify(next))throw err('RETIREMENT_VERIFY_FAILED');return read;
 }
 async function recoveryBundle(){
  const sources=await journalList(),drafts=[];
  for(const x of await listDrafts()){
   const [directorate,date,shift,cloudReportId,cloudRevision]=x.scope;
   const restored=await restore({directorate,date,shift,cloudReportId,cloudRevision},x.draftId);
   if(!restored)throw err('RECOVERY_SOURCE_CHANGED');
   drafts.push({...x,state:restored.state});
  }
  return {format:'moit-v3-recovery-v1',sources,drafts,heads:await listHeads(),migrationFence:await readMigrationFence(),legacyRetirement:await readRetirement(),receipts:await listReceipts()};
 }
 return Object.freeze({save,restore,stats,listDrafts,readHead,listHeads,restoreHead,accounting,priceReferences,recordReceipt,listReceipts,archiveLegacy,readMigrationFence,sealMigrationFence,readRetirement,writeRetirement,readArchivedSource:journalGet,recoveryBundle,close:()=>db.close()});
}
global.MoitV3DraftCore=Object.freeze({create});
})(globalThis);
