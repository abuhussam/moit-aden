'use strict';
// Assessment only: never writes, repairs, merges or authorizes a quarantined identity.
// The exact server predicate is embedded from the repository's recovery engine.
function v341AssessRegistry(input,snapshotFactory,serverName,authorizedFullRead=false){
 const base=snapshotFactory(null),reasonCounts=Object.create(null),quarantined=[],acceptedRows=[];
 const bump=k=>reasonCounts[k]=(reasonCounts[k]||0)+1;
 const envelope=!!(input&&input.status==='success'&&input.enabled===true&&input.centralWriteContract==='gas-agent-v2'&&Array.isArray(input.rows));
 const receivedRows=Array.isArray(input?.rows)?input.rows.length:null;
 const result={state:'UNAVAILABLE',sourceComplete:'unknown',completionEvidence:'NONE',receivedRows,acceptedRows,quarantined,reasonCounts,officialReady:false};
 if(!envelope){bump(input?.code==='AUTH_REQUIRED'?'AUTH_REQUIRED':'INVALID_ENVELOPE');return result;}
 // All duplicates, including a malformed duplicate, are excluded.
 const ids=new Map(),idOf=a=>typeof a?.agentId==='string'||typeof a?.agentId==='number'?String(a.agentId).trim():'';
 for(const a of input.rows){const id=idOf(a);if(id)ids.set(id,(ids.get(id)||0)+1);}
 for(let i=0;i<input.rows.length;i++){
  const a=input.rows[i],reasons=[],id=idOf(a);
  if(!a||typeof a!=='object'||Array.isArray(a))reasons.push('INVALID_ROW');
  else{
   if(!id)reasons.push('MISSING_ID');
   else{if(typeof a.agentId!=='string'||a.agentId!==id||/[\u0000-\u001f\u007f]/u.test(id)||id.length>200)reasons.push('INVALID_ID');if(ids.get(id)>1)reasons.push('DUPLICATE_ID');}
   if(!base.dir(a.directorate))reasons.push('UNKNOWN_SCOPE');
   if(!['agent','showroom'].includes(a.type))reasons.push('INVALID_TYPE');
   if(!['ACTIVE','INACTIVE'].includes(a.status))reasons.push('INVALID_STATUS');
   if(!Number.isSafeInteger(a.revision)||a.revision<1)reasons.push('INVALID_REVISION');
   const showroom=a.type==='showroom'&&typeof a.name==='string'&&/^(?:معرض|معرض الشركة|معرض الشركه)$/u.test(base.strict(a.name));
   const front=base.validName(a.name)||showroom,back=serverName(a.name);
   if(!front||!back)reasons.push(front!==back?'NAME_POLICY_MISMATCH':'INVALID_NAME');
  }
  if(reasons.length){reasons.forEach(bump);quarantined.push({row:i+1,reasons});}
  else acceptedRows.push(a);
 }
 // Legacy contract is a full, authenticated administrative read, not a public choices response.
 // It does not independently attest row counts: preserve this distinction in diagnostics.
 const explicitPartial=input.complete===false||input.truncated===true||input.partial===true||input.hasMore===true||input.nextPageToken!=null&&input.nextPageToken!==''||input.scope&&input.scope!=='admin'&&input.scope!=='all';
 const total=input.totalRows??input.totalCount;
 const countBad=total!==undefined&&total!==null&&(!Number.isSafeInteger(total)||total!==receivedRows);
 const explicitProof=authorizedFullRead&&input.complete===true&&Number.isSafeInteger(total)&&total===receivedRows&&!explicitPartial;
 if(explicitPartial||countBad){result.sourceComplete=false;bump('PARTIAL_OR_STALE_RESPONSE');}
 else if(explicitProof){result.sourceComplete=true;result.completionEvidence='EXPLICIT_COUNT';}
 else if(authorizedFullRead){result.sourceComplete=true;result.completionEvidence='ADMIN_FULL_READ_CONTRACT';}
 else bump('UNVERIFIED_ADMIN_SCOPE');
 // Source evidence: owner-supplied baseline v54AgentRead_ enumerates all nonempty IDs,
 // validates, then scopes to s.role==='admin' or one directorate, with no pagination.
 // This is contract completeness, not independent proof of deployed-source parity.
 result.officialReady=result.sourceComplete===true&&!quarantined.length;
 result.state=result.officialReady?'COMPLETE':acceptedRows.length?'PARTIAL':'UNAVAILABLE';
 return result;
}
function v341Redacted(a){
 if(!a)return null;
 return {state:a.state,sourceComplete:a.sourceComplete,completionEvidence:a.completionEvidence,receivedRows:a.receivedRows,acceptedRows:a.acceptedRows.length,quarantinedRows:a.quarantined.length,reasonCounts:{...a.reasonCounts},quarantined:a.quarantined.map(x=>({row:x.row,reasons:x.reasons.slice()})),officialReady:a.officialReady,verifiedAt:a.verifiedAt??null,elapsedMs:a.elapsedMs??null};
}
module.exports={v341AssessRegistry,v341Redacted};
