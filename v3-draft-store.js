/* V3 draft storage foundation. Not enabled in production UI until cutover qualification. */
(function(global){
'use strict';
const DB='MOIT_V3_DraftCore', VERSION=1;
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
  r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('drafts',{keyPath:['scope','draftId']});const a=db.createObjectStore('attachments',{keyPath:['scope','digest','slot']});a.createIndex('byDigest',['scope','digest']);};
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
  const raw=structuredClone(state),refs=[],newRecords=[],groups=new Map();
  for(const [rowIndex,row] of (Array.isArray(raw.logRows)?raw.logRows:[]).entries()){
   if(!Array.isArray(row?.photos))continue;
   for(const [photoIndex,p] of row.photos.entries()){
    const bytes=jpeg(p);if(!bytes)continue;
    const d=await hash(bytes);if(typeof d!=='string'||!d)throw err('INVALID_DIGEST');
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
 async function save({scope,draftId,expectedRevision,generation,state}){
  if(typeof draftId!=='string'||!draftId||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!Number.isSafeInteger(generation)||generation<0)throw err('INVALID_WRITE');
  const key=scopeKey(scope);validateState(scope,state);const input=structuredClone(state);
  for(let attempt=0;attempt<3;attempt++){
   const p=await prepare(key,input);
   try{
    await run(db,['drafts','attachments'],'readwrite',(t,set,fail)=>{
     const drafts=t.objectStore('drafts'),attachments=t.objectStore('attachments'),q=drafts.get([key,draftId]);
     q.onsuccess=()=>{
      const prior=q.result;if((prior?.revision??0)!==expectedRevision||prior&&generation<=prior.generation){fail(err('DRAFT_CONFLICT'));return;}
      for(const a of p.newRecords)attachments.add(a);
      for(const ref of p.refs){const a=attachments.get([key,ref.digest,ref.slot]);a.onsuccess=()=>{if(!a.result||a.result.size!==ref.size)fail(err('MISSING_ATTACHMENT'));};}
      drafts.put({scope:key,draftId,revision:expectedRevision+1,generation,state:p.raw,refs:p.refs});set(true);
     };
    });
   }catch(e){if(e?.name==='ConstraintError'&&attempt<2)continue;throw e;}
   const saved=await restore(scope,draftId);
   if(!saved||saved.revision!==expectedRevision+1||saved.generation!==generation||JSON.stringify(saved.state)!==JSON.stringify(input))throw err('DURABILITY_READBACK_MISMATCH');
   return {...saved,status:'DURABLE'};
  }
  throw err('WRITE_RETRY_EXHAUSTED');
 }
 const stats=()=>run(db,['drafts','attachments'],'readonly',(t,set)=>{let d,a;const done=()=>{if(d!==undefined&&a!==undefined)set({drafts:d,attachments:a.length,blobBytes:a.reduce((n,x)=>n+x.size,0)});};const q=t.objectStore('drafts').count(),r=t.objectStore('attachments').getAll();q.onsuccess=()=>{d=q.result;done();};r.onsuccess=()=>{a=r.result;done();};});
 return Object.freeze({save,restore,stats,close:()=>db.close()});
}
global.MoitV3DraftCore=Object.freeze({create});
})(globalThis);
