/* v56 isolated public-document journal. Reuses the existing durable outbox database.
 * No provider calls, secrets or report writes. No automatic dispatch from unknown states. */
(function(root){
'use strict';
const DB='MOIT_Durable_Outbox_v548',STORE='state',VERSION=1;
const err=code=>Object.assign(Error(code),{code});
const text=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const uid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{8,120}$/.test(v);
const scopeOK=v=>['ADMIN','صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'].includes(v);
const kinds=['PUBLIC_GAS','PUBLIC_PRICES','PUBLIC_REPORT'];
const allowedMime=['image/jpeg','image/png','image/webp','application/pdf'];
const clone=v=>structuredClone(v);
async function hash(bytes){return Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
const hashText=s=>hash(new TextEncoder().encode(s));
function boundedJson(v){
 const walk=(x,depth)=>{if(depth>16)throw err('DRAFT_SCHEMA');if(x===null||typeof x==='boolean'||typeof x==='string'&&x.length<=200000||typeof x==='number'&&Number.isFinite(x))return;if(Array.isArray(x)){if(x.length>5000)throw err('DRAFT_SCHEMA');x.forEach(z=>walk(z,depth+1));return;}if(!x||Object.getPrototypeOf(x)!==Object.prototype)throw err('DRAFT_SCHEMA');for(const [k,z] of Object.entries(x)){if(/^(?:__proto__|prototype|constructor|sessionToken|session|authorization|apiKey|pin|accessToken|password|recoverySecret)$/i.test(k))throw err('DRAFT_SECRET');walk(z,depth+1);}};
 walk(v,0);if(JSON.stringify(v).length>4*1024*1024)throw err('DRAFT_RESULT_SIZE');return clone(v);
}
function open(){return new Promise((resolve,reject)=>{
 if(!root.indexedDB){reject(err('DRAFT_STORAGE_UNAVAILABLE'));return;}
 let settled=false;const r=root.indexedDB.open(DB,VERSION),timer=setTimeout(()=>fail('DRAFT_STORAGE_TIMEOUT'),8000);
 function fail(code){if(settled)return;settled=true;clearTimeout(timer);reject(err(code));}
 r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'});};
 r.onblocked=()=>fail('DRAFT_STORAGE_BLOCKED');r.onerror=()=>fail('DRAFT_STORAGE_UNAVAILABLE');
 r.onsuccess=()=>{if(settled){r.result.close();return;}settled=true;clearTimeout(timer);r.result.onversionchange=()=>r.result.close();resolve(r.result);};
});}
async function transact(mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let value,problem;const stop=e=>{problem=e;try{tx.abort();}catch(_){}};
 tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(problem||err('DRAFT_STORAGE_FAILED'));tx.onerror=()=>{};
 try{fn(store,v=>{value=v;},stop);}catch(e){stop(e);}
});}finally{db.close();}}
function read(key){return transact('readonly',(s,done,stop)=>{const r=s.get(key);r.onsuccess=()=>{if(r.result&&!r.result.job)stop(err('DRAFT_STORAGE_CORRUPT'));else done(r.result?.job||null);};r.onerror=()=>stop(err('DRAFT_STORAGE_FAILED'));});}
function mutate(key,expected,apply){return transact('readwrite',(s,done,stop)=>{const r=s.get(key);r.onerror=()=>stop(err('DRAFT_STORAGE_FAILED'));r.onsuccess=()=>{try{if(r.result&&!r.result.job)throw err('DRAFT_STORAGE_CORRUPT');const old=r.result?.job||null;if(expected===null?old!==null:!old||old.rev!==expected)throw err('DRAFT_CONFLICT');const next=apply(old);if(next===null){s.delete(key);done(null);return;}next.rev=(old?.rev||0)+1;next.updatedAt=Date.now();s.put({id:key,job:next});done(clone(next));}catch(e){stop(e);}};});}
function page(job,id){const p=job.pages.find(x=>x.id===id);if(!p)throw err('DRAFT_PAGE_MISMATCH');return p;}
function match(p,r){if(!r||r.requestId!==p.requestId||r.jobId!==p.jobId||r.pageId!==p.id)throw err('DRAFT_RECEIPT_MISMATCH');}
async function create({endpoint,scope,kind,current}){
 if(!text(endpoint,2048)||!scopeOK(scope)||!kinds.includes(kind)||typeof current!=='function')throw err('DRAFT_SCOPE');
 const url=new URL(endpoint);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw err('DRAFT_SCOPE');
 const owner=await hashText(JSON.stringify([url.href,scope,kind])),prefix='ocr56:'+owner+':';
 const guard=()=>{if(!current())throw err('AUTH_REQUIRED');};
 const key=id=>{if(!uid(id))throw err('DRAFT_ID');return prefix+id;};
 const checkOwner=(j,id)=>{if(!j||j.owner!==owner||j.scope!==scope||j.kind!==kind||j.id!==id||j.key!==key(id)||!Number.isSafeInteger(j.rev)||j.rev<1||!Array.isArray(j.pages)||!j.pages.length)throw err('DRAFT_STORAGE_CORRUPT');};
 const change=async(id,rev,fn)=>{guard();const v=await mutate(key(id),rev,old=>{guard();checkOwner(old,id);if(old.commit)throw err('DRAFT_COMMIT_LOCKED');return fn(old);});guard();return v;};
 async function start({id,source,context,pages}){
  guard();if(!uid(id)||!(source instanceof Blob)||!source.size||!allowedMime.includes(source.type)||source.size>64*1024*1024||!Array.isArray(pages)||!pages.length||pages.length>100)throw err('DRAFT_SCHEMA');
  const ctx=boundedJson(context??{}),sourceHash=await hash(await source.arrayBuffer()),seen=new Set(),prepared=[];let total=source.size;
  for(const p of pages){if(!text(p.id,120)||seen.has(p.id)||!(p.blob instanceof Blob)||!p.blob.size||!allowedMime.includes(p.blob.type)||(total+=p.blob.size)>96*1024*1024)throw err('DRAFT_SCHEMA');seen.add(p.id);prepared.push({id:p.id,jobId:id,sourceHash:await hash(await p.blob.arrayBuffer()),blob:p.blob,state:'pending',requestId:null,result:null,errorCode:null});}
  guard();return mutate(key(id),null,()=>{guard();return {key:key(id),owner,scope,kind,id,source,sourceHash,context:ctx,pages:prepared,review:null,commit:null,createdAt:Date.now()};});
 }
 async function load(id){guard();const v=await read(key(id));guard();if(v){checkOwner(v,id);if(!(v.source instanceof Blob)||!hex(v.sourceHash)||await hash(await v.source.arrayBuffer())!==v.sourceHash)throw err('DRAFT_SOURCE_HASH');const seen=new Set();for(const p of v.pages){if(!text(p.id,120)||seen.has(p.id)||p.jobId!==id||!(p.blob instanceof Blob)||!hex(p.sourceHash)||await hash(await p.blob.arrayBuffer())!==p.sourceHash||!['pending','running','unknown','failed','complete'].includes(p.state)||p.engine!==undefined&&!['gemini','local'].includes(p.engine)||p.state==='pending'&&(p.requestId!==null||p.engine!==undefined)||p.state!=='pending'&&!uid(p.requestId)||p.state==='complete'&&p.result===null||p.state!=='complete'&&p.result!==null)throw err('DRAFT_PAGE_CORRUPT');seen.add(p.id);}guard();}return v;}
 async function list(){guard();const all=await transact('readonly',(s,done,stop)=>{const r=s.getAllKeys();r.onsuccess=()=>done(r.result.filter(k=>typeof k==='string'&&k.startsWith(prefix)).map(k=>k.slice(prefix.length)));r.onerror=()=>stop(err('DRAFT_STORAGE_FAILED'));});guard();return all;}
 async function beforeDispatch(id,rev,pageId,requestId,engine='gemini'){if(!['gemini','local'].includes(engine)||!uid(requestId))throw err('DRAFT_REQUEST_ID');return change(id,rev,j=>{const p=page(j,pageId);if(p.state!=='pending'||j.pages.some(q=>q.requestId===requestId))throw err('DRAFT_DISPATCH_BLOCKED');p.state='running';p.requestId=requestId;p.engine=engine;return j;});}
 async function outcome(id,rev,pageId,receipt,{state,result=null,code=null}={}){return change(id,rev,j=>{const p=page(j,pageId);match(p,receipt);if(!['running','unknown'].includes(p.state)||!['complete','unknown','failed'].includes(state)||state==='complete'&&result===null||state!=='complete'&&result!==null)throw err('DRAFT_TRANSITION');if(code!==null&&(!text(code,64)||!/^[A-Z_0-9]+$/.test(code)))throw err('DRAFT_SCHEMA');p.state=state;p.result=state==='complete'?boundedJson(result):null;p.errorCode=code;return j;});}
 async function releaseUnsent(id,rev,pageId,receipt,proof){const code=proof?.code;if(proof?.preAdmission!==true||proof?.providerCalls!==0||proof?.generationCalls!==0||!['QUOTA_DAILY','RATE_LIMIT','AI_POLICY_UNVERIFIED','AUTH_REQUIRED','OCR_BACKEND_UPDATE_REQUIRED','AI_FEATURE_OFF','AI_DEADLINE_BEFORE_DISPATCH'].includes(code))throw err('DRAFT_NOT_SAFE');return change(id,rev,j=>{const p=page(j,pageId);match(p,receipt);if(p.state!=='running')throw err('DRAFT_NOT_SAFE');p.state='pending';p.requestId=null;delete p.engine;p.errorCode=code;return j;});}
 async function saveReview(id,rev,review){return change(id,rev,j=>{j.review=boundedJson(review);return j;});}
 async function markCommit(id,rev,expected){if(!expected||!uid(expected.operationId)||!hex(expected.payloadHash)||!uid(expected.reportId)||!scopeOK(expected.directorate)||expected.directorate==='ADMIN'||!/^\d{4}-\d{2}-\d{2}$/.test(expected.visitDate)||!Number.isSafeInteger(expected.revision)||expected.revision<1)throw err('DRAFT_COMMIT_ID');return change(id,rev,j=>{if(!j.pages.every(p=>p.state==='complete')||j.review===null)throw err('DRAFT_INCOMPLETE');if(scope!=='ADMIN'&&expected.directorate!==scope)throw err('DRAFT_SCOPE');j.commit={...boundedJson({operationId:expected.operationId,payloadHash:expected.payloadHash,reportId:expected.reportId,directorate:expected.directorate,visitDate:expected.visitDate,revision:expected.revision}),state:'unknown'};return j;});}
 async function confirmCommit(id,rev,receipt){guard();return mutate(key(id),rev,j=>{guard();checkOwner(j,id);if(!j.commit||!receipt||!['operationId','payloadHash','reportId','directorate','visitDate','revision'].every(k=>j.commit[k]===receipt[k])||receipt.state!=='COMMITTED'||receipt.status!=='success'||receipt.auditLogged!==true||receipt.evidenceFailedCount!==0)throw err('DRAFT_RECEIPT_MISMATCH');return null;});}
 function view(j){if(!j)return null;return {...j,pages:j.pages.map(p=>({...p,state:p.state==='running'?'unknown':p.state})),canCommit:!j.commit&&j.pages.length>0&&j.pages.every(p=>p.state==='complete')&&j.review!==null};}
 return Object.freeze({start,load,list,beforeDispatch,outcome,releaseUnsent,saveReview,markCommit,confirmCommit,view});
}
root.MoitTaskJournal56=Object.freeze({create});
})(globalThis);
