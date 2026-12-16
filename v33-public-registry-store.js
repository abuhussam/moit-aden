'use strict';
// V3.3 G1 candidate. Isolated public projection store; no report, session,
// transport or production wiring. Never persist authenticated registry data.
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else Object.defineProperty(root,'MoitV33PublicRegistry',{value:api,configurable:false});
})(typeof globalThis==='object'?globalThis:this,function(root){
 const DB='MOIT_Public_Agent_Registry_v1',VERSION=1,NAMES='agent-choices-v3',BUSINESS='agent-choices-v3-business';
 const SCOPES=Object.freeze(['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة']);
 const basic=['agentId','directorate','name','revision','status','type'];
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const fail=code=>Object.assign(new Error(code),{code});
 function scopeOf(scope){if(!SCOPES.includes(scope))throw fail('INVALID_SCOPE');return scope;}
 function namespaceOf(ns){if(typeof ns!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(ns))throw fail('INVALID_NAMESPACE');return ns;}
 function str(s,max,nonempty=false){return typeof s==='string'&&s.length<=max&&(!nonempty||!!s.trim())&&!/[\u0000-\u001f\u007f]/.test(s);}
 function names(rows){return rows.map(a=>Object.fromEntries(basic.map(k=>[k,a[k]])));}
 function validateProjection(envelope,scope,{allowBusinessContacts=false}={}){
  scopeOf(scope);
  if(!envelope||typeof envelope!=='object'||Array.isArray(envelope)||Object.keys(envelope).some(k=>!['status','enabled','contract','rows'].includes(k))||envelope.status!=='success'||envelope.enabled!==true||![NAMES,BUSINESS].includes(envelope.contract)||!Array.isArray(envelope.rows)||envelope.rows.length>10000)throw fail('INVALID_PROJECTION');
  const business=envelope.contract===BUSINESS,allowed=[...basic,...(business?['addr','phone']:[])],ids=new Set();
  const rows=envelope.rows.map(row=>{
   if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!allowed.includes(k))||allowed.some(k=>!own(row,k))||row.directorate!==scope||row.status!=='ACTIVE'||!['agent','showroom'].includes(row.type)||!str(row.agentId,200,true)||!str(row.name,300,true)||!Number.isSafeInteger(row.revision)||row.revision<1||ids.has(row.agentId))throw fail('INVALID_ROW');
   if(business&&(!str(row.addr,300)||typeof row.phone!=='string'||!/^[0-9٠-٩۰-۹+ ()-]{0,30}$/.test(row.phone)))throw fail('INVALID_CONTACT');
   ids.add(row.agentId);
   return Object.fromEntries((business&&allowBusinessContacts?allowed:basic).map(k=>[k,row[k]]));
  });
  return {contract:business&&allowBusinessContacts?BUSINESS:NAMES,rows};
 }
 async function hash(contract,rows){
  if(!root.crypto?.subtle)throw fail('HASH_UNAVAILABLE');
  const bytes=new TextEncoder().encode(JSON.stringify([contract,rows]));
  const digest=await root.crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 }
 function create({namespace,allowBusinessContacts=false,indexedDB=root.indexedDB}={}){
  namespaceOf(namespace); if(typeof allowBusinessContacts!=='boolean')throw fail('INVALID_POLICY');
  const key=scope=>namespace+'|'+scopeOf(scope),policyKey=namespace+'|policy';
  let connection=null,opening=null,closed=false,channel=null,changeSerial=0;
  const listeners=new Set();
  const deliver=(event,source)=>{
   changeSerial++;
   for(const listener of [...listeners]){try{listener(event,source);}catch(_){}}
  };
  function getChannel(){
   if(closed||!root.BroadcastChannel)return null;
   if(channel)return channel;
   try{
    channel=new root.BroadcastChannel(DB+'|'+namespace);
    channel.onmessage=e=>{
     const x=e.data;
     if(x&&Object.keys(x).length===2&&['snapshot','policy'].includes(x.kind)&&SCOPES.includes(x.scope))deliver(Object.freeze({kind:x.kind,scope:x.scope}),'remote');
    };
   }catch(_){channel=null;}
   return channel;
  }
  function publish(kind,scope){
   const event=Object.freeze({kind,scope});
   deliver(event,'local');
   try{getChannel()?.postMessage(event);}catch(_){}
  }
  function subscribe(listener){
   if(closed||typeof listener!=='function')throw fail('INVALID_SUBSCRIBER');
   listeners.add(listener);getChannel();
   return ()=>listeners.delete(listener);
  }
  function open(){
   if(closed)return Promise.reject(fail('STORE_CLOSED'));
   if(connection)return Promise.resolve(connection);
   if(opening)return opening;
   if(!indexedDB)return Promise.reject(fail('IDB_UNAVAILABLE'));
   opening=new Promise((resolve,reject)=>{
    let request,settled=false;
    const finish=(err,db)=>{if(settled){if(db)db.close();return;}settled=true;clearTimeout(timer);if(err)reject(err);else resolve(db);};
    const timer=setTimeout(()=>finish(fail('IDB_OPEN_TIMEOUT')),3000);
    try{request=indexedDB.open(DB,VERSION);}catch(e){finish(e);return;}
    request.onupgradeneeded=()=>{if(settled||closed){request.transaction.abort();return;}const db=request.result;if(!db.objectStoreNames.contains('snapshots'))db.createObjectStore('snapshots',{keyPath:'key'});if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'key'});};
    request.onblocked=()=>finish(fail('IDB_BLOCKED'));
    request.onerror=()=>finish(request.error||fail('IDB_OPEN_FAILED'));
    request.onsuccess=()=>{const db=request.result;if(settled||closed){db.close();finish(fail('STORE_CLOSED'));return;}connection=db;db.onversionchange=()=>{db.close();if(connection===db)connection=null;};db.onclose=()=>{if(connection===db)connection=null;};finish(null,db);};
   }).finally(()=>{opening=null;});
   return opening;
  }
  async function tx(mode,work){
   const db=await open();
   return new Promise((resolve,reject)=>{
    let t,result,error;
    try{t=db.transaction(['snapshots','meta'],mode);}catch(e){reject(e);return;}
    const abort=e=>{error=e;try{t.abort();}catch(_){}};
    const get=(store,k,cb)=>{const r=t.objectStore(store).get(k);r.onsuccess=()=>{try{cb(r.result);}catch(e){abort(e);}};};
    t.oncomplete=()=>resolve(result);
    t.onabort=()=>reject(error||t.error||fail('IDB_ABORTED'));
    t.onerror=()=>{}; // Native request failures abort the transaction.
    try{work({t,get,put:(store,row)=>t.objectStore(store).put(row),remove:(store,k)=>t.objectStore(store).delete(k),done:x=>{result=x;},abort});}catch(e){abort(e);}
   });
  }
  const policyOf=x=>x||{key:policyKey,epoch:0,mode:'unknown'};
  function validPolicy(p){if(!Number.isSafeInteger(p.epoch)||p.epoch<0||!['unknown','names','business','disabled'].includes(p.mode))throw fail('INVALID_POLICY_STATE');return p;}
  async function begin(scope){
   const k=key(scope);
   return tx('readwrite',({get,put,done})=>get('meta',policyKey,p=>get('meta',k,m=>{
    p=validPolicy(policyOf(p));const generation=(m?.generation??0)+1;
    if(!Number.isSafeInteger(generation)||generation<1)throw fail('INVALID_GENERATION');
    put('meta',{key:k,generation,settled:false});
    done(Object.freeze({namespace,scope,generation,epoch:p.epoch}));
   })));
  }
  function checkTicket(ticket,scope){if(!ticket||ticket.namespace!==namespace||ticket.scope!==scope||!Number.isSafeInteger(ticket.generation)||ticket.generation<1||!Number.isSafeInteger(ticket.epoch)||ticket.epoch<0)throw fail('INVALID_TICKET');}
  // Read all affected scopes inside the same transaction as a policy change.
  // Names hashes are computed at initial commit, avoiding async crypto in IDB.
  function scrubAll(api,mode,done){
   let remaining=SCOPES.length;
   for(const scope of SCOPES)api.get('snapshots',key(scope),r=>{
    if(r){
     if(mode==='disabled')api.remove('snapshots',key(scope));
     else if(r.contract===BUSINESS){
      if(typeof r.namesFingerprint!=='string'||!Array.isArray(r.rows)){api.remove('snapshots',key(scope));}
      else api.put('snapshots',{...r,contract:NAMES,rows:names(r.rows),fingerprint:r.namesFingerprint});
     }
    }
    if(--remaining===0)done();
   });
  }
  async function commit(scope,envelope,ticket){
   const k=key(scope);checkTicket(ticket,scope);
   const projection=validateProjection(envelope,scope,{allowBusinessContacts});
   const plain=names(projection.rows);
   const [fingerprint,namesFingerprint]=await Promise.all([hash(projection.contract,projection.rows),hash(NAMES,plain)]);
   const result=await tx('readwrite',api=>api.get('meta',policyKey,p=>api.get('meta',k,m=>{
    p=validPolicy(policyOf(p));
    if(m?.generation!==ticket.generation||m.settled===true||p.epoch!==ticket.epoch){api.done({status:'STALE_TICKET'});return;}
    // Server authorization and locally permitted persisted projection are distinct.
    const mode=envelope.contract===BUSINESS?'business':'names';
    const changed=p.mode!==mode;
    const next=changed?{key:policyKey,epoch:p.epoch+1,mode}:p;
    if(!Number.isSafeInteger(next.epoch))throw fail('INVALID_EPOCH');
    const save=()=>{
     if(changed)api.put('meta',next);
     api.put('meta',{key:k,generation:ticket.generation,settled:true});
     const record={key:k,schemaVersion:VERSION,namespace,directorate:scope,contract:projection.contract,rows:projection.rows,lastSuccessfulSyncAt:Date.now(),generation:ticket.generation,confirmedEmpty:projection.rows.length===0,fingerprint,namesFingerprint};
     api.put('snapshots',record);api.done({status:'COMMITTED',snapshot:record,policyChanged:changed});
    };
    if(p.mode==='disabled')scrubAll(api,'disabled',save);else if(mode==='names'&&p.mode==='business')scrubAll(api,'names',save);else save();
   })));
   if(result.status==='COMMITTED')publish(result.policyChanged?'policy':'snapshot',scope);
   return result;
  }
  async function invalidate(scope,ticket,reason){
   if(reason!=='FEATURE_DISABLED'&&reason!=='PUBLIC_ACCESS_REVOKED')throw fail('INVALID_REVOCATION');
   const k=key(scope);checkTicket(ticket,scope);
   const revoke=purge=>tx('readwrite',api=>api.get('meta',policyKey,p=>api.get('meta',k,m=>{
    p=validPolicy(policyOf(p));
    if(m?.generation!==ticket.generation||m.settled===true||p.epoch!==ticket.epoch){api.done({status:'STALE_TICKET'});return;}
    const next={key:policyKey,epoch:p.epoch+1,mode:'disabled'};if(!Number.isSafeInteger(next.epoch))throw fail('INVALID_EPOCH');
    api.put('meta',next);api.put('meta',{key:k,generation:ticket.generation,settled:true});if(!purge){api.done({status:'QUARANTINED'});return;}scrubAll(api,'disabled',()=>api.done({status:'INVALIDATED'}));
   })));
   // A failed delete aborts ALL stores, including the policy marker.
   // Retry just the CAS-protected denial. Never re-enable residual snapshots.
   let result;
   try{result=await revoke(true);}catch(original){
    try{result=await revoke(false);}catch(_){publish('policy',scope);throw original;}
    if(result.status==='QUARANTINED'){publish('policy',scope);throw fail('REVOCATION_PURGE_PENDING');}
   }
   if(result.status==='INVALIDATED')publish('policy',scope);
   return result;
  }
  async function read(scope,attempt=0){
   const k=key(scope);getChannel();const serial=changeSerial;
   try{
    const pair=await tx('readonly',({get,done})=>get('meta',policyKey,p=>get('snapshots',k,r=>done({policy:validPolicy(policyOf(p)),record:r}))));
    const r=pair.record;
    if(pair.policy.mode==='disabled'||!r)return {status:'NO_CACHE'};
    try{
     if(r.key!==k||r.schemaVersion!==VERSION||r.namespace!==namespace||r.directorate!==scope||!Number.isFinite(r.lastSuccessfulSyncAt)||r.lastSuccessfulSyncAt<0||!Number.isSafeInteger(r.generation)||r.generation<1||typeof r.confirmedEmpty!=='boolean'||!Array.isArray(r.rows)||r.confirmedEmpty!==(r.rows.length===0))throw fail('INVALID_SNAPSHOT');
     const projected=validateProjection({status:'success',enabled:true,contract:r.contract,rows:r.rows},scope,{allowBusinessContacts:true});
     const [actual,plainHash]=await Promise.all([hash(projected.contract,projected.rows),hash(NAMES,names(projected.rows))]);
     if(actual!==r.fingerprint||plainHash!==r.namesFingerprint)throw fail('SNAPSHOT_HASH_MISMATCH');
     if(r.contract===BUSINESS&&pair.policy.mode!=='business')throw fail('POLICY_MISMATCH');
     // An instance without contact permission never returns business data.
     const allowedRecord=['key','schemaVersion','namespace','directorate','contract','rows','lastSuccessfulSyncAt','generation','confirmedEmpty','fingerprint','namesFingerprint'];
     if(Object.keys(r).some(k=>!allowedRecord.includes(k)))throw fail('INVALID_SNAPSHOT_FIELDS');
     const result=r.contract===BUSINESS&&!allowBusinessContacts?{...r,contract:NAMES,rows:names(projected.rows),fingerprint:r.namesFingerprint}:{...r,rows:projected.rows};
     // Digest verification is asynchronous. A concurrent policy downgrade
     // or snapshot replacement can complete during it. Recheck the durable
     // policy and snapshot identity after the digest; never return known stale
     // data. Subscribers must invalidate rendered choices on later notices.
     let latest;
     try{latest=await tx('readonly',({get,done})=>get('meta',policyKey,p=>get('snapshots',k,current=>done({policy:validPolicy(policyOf(p)),record:current}))));}
     catch(e){return {status:'CACHE_UNAVAILABLE',code:e.code||e.name||'IDB_ERROR'};}
     if(latest.policy.mode==='disabled'||!latest.record)return {status:'NO_CACHE'};
     if(latest.policy.epoch!==pair.policy.epoch||latest.policy.mode!==pair.policy.mode||latest.record.generation!==r.generation||latest.record.fingerprint!==r.fingerprint||serial!==changeSerial){
      if(attempt<2)return read(scope,attempt+1);
      return {status:'CACHE_UNAVAILABLE',code:'SNAPSHOT_CHANGED_DURING_READ'};
     }
     return {status:r.confirmedEmpty?'CONFIRMED_EMPTY':'CACHED',snapshot:result};
    }catch(e){return {status:'CACHE_CORRUPT',code:e.code||'INVALID_SNAPSHOT'};}
   }catch(e){return {status:'CACHE_UNAVAILABLE',code:e.code||e.name||'IDB_ERROR'};}
  }
  function close(){closed=true;connection?.close();connection=null;channel?.close();channel=null;listeners.clear();}
  return Object.freeze({begin,commit,read:scope=>read(scope),invalidate,subscribe,close});
 }
 return Object.freeze({create,validateProjection,SCOPES,NAMES,BUSINESS,DB,VERSION});
});
