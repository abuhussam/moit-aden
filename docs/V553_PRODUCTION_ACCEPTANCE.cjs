'use strict';
// Offline evidence evaluator. No network, credentials, provider or application writes.
// Usage: node docs/V553_PRODUCTION_ACCEPTANCE.cjs evidence.json
// --self-test runs fabricated fixtures ONLY; never an acceptance result.
function evaluate(evidence){
 const failures=[],rows=[],fail=(code,id)=>failures.push({code,...(id?{id}:{})});
 const kinds=['prices','gas','report'],hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/i.test(v),finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0,positive=v=>finite(v)&&v>0,integer=v=>Number.isSafeInteger(v)&&v>=0;
 const equal=(a,b)=>typeof a===typeof b&&a===b;
 const uniqueStrings=a=>Array.isArray(a)&&a.length>0&&a.every(v=>typeof v==='string'&&v.length>0)&&new Set(a).size===a.length;
 function valueMap(a){if(!Array.isArray(a))return null;const m=new Map();for(const v of a){if(!v||typeof v.key!=='string'||!v.key||m.has(v.key)||!(v.value===null||typeof v.value==='number'&&Number.isFinite(v.value)||typeof v.value==='string'))return null;m.set(v.key,v.value);}return m;}
 const n=Array.isArray(evidence?.documents)?evidence.documents.length:0;
 if(evidence?.completeCorpus!==true||evidence?.reviewedGroundTruth!==true||evidence?.pairedConditionsVerified!==true||evidence?.freeOnlyVerified!==true||evidence?.allAttemptsRecorded!==true)fail('UNVERIFIED_EVIDENCE');
 if(!hash(evidence?.baselineBuild)||!hash(evidence?.candidateBuild)||evidence.baselineBuild===evidence.candidateBuild)fail('BUILD_IDENTITY');
 const seen=new Set(),sourceHashes=new Set(),receiptHashes=new Set();
 for(const d of Array.isArray(evidence?.documents)?evidence.documents:[]){
   const id=d?.id;
   if(typeof id!=='string'||!id||seen.has(id)||!hash(d.sha256)||!kinds.includes(d.kind)||!uniqueStrings(d.pageIds)){fail('DOCUMENT_IDENTITY',id);continue;}seen.add(id);
   const sourceIdentity=d.kind+':'+d.sha256.toLowerCase();
   if(sourceHashes.has(sourceIdentity)){fail('DUPLICATE_DOCUMENT_SOURCE',id);continue;}sourceHashes.add(sourceIdentity);
   const exp=valueMap(d.expected);if(!exp||!exp.size){fail('GROUND_TRUTH_MISSING',id);continue;}
   let count=0,correct=0;
   for(const role of ['baseline','candidate']){
     const a=d[role],actual=valueMap(a?.values);
     if(!a||a.sourceHash!==d.sha256||typeof a.model!=='string'||!a.model||!positive(a.wallMs)||!integer(a.promptTokens)||a.promptTokens===0||!integer(a.generationCalls)||a.generationCalls===0||a.freeOnly!==true||a.complete!==true||!actual||!uniqueStrings(a.pageIds)||a.pageIds.length!==d.pageIds.length||d.pageIds.some(p=>!a.pageIds.includes(p))){fail('INCOMPLETE_ARM_'+role.toUpperCase(),id);continue;}
     if(a.measurementSource!=='live-provider'||a.buildHash!==evidence[role+'Build']||!hash(a.receiptHash)||receiptHashes.has(a.receiptHash.toLowerCase())){fail('UNVERIFIED_OR_REUSED_MEASUREMENT',id+':'+role);continue;}receiptHashes.add(a.receiptHash.toLowerCase());
     if(role==='candidate'){
       for(const [key,v] of exp){if(!actual.has(key)){fail('MISSING_FIELD',id+':'+key);}else if(!equal(actual.get(key),v)&&!(typeof v==='number'&&typeof actual.get(key)==='number'))fail('IDENTITY_OR_NULL_MISMATCH',id+':'+key);if(typeof v==='number'){count++;if(actual.has(key)&&equal(actual.get(key),v))correct++;}}
       for(const key of actual.keys())if(!exp.has(key))fail('UNEXPECTED_FIELD',id+':'+key);
     }
   }
   if(d.baseline?.model!==d.candidate?.model)fail('MODEL_MISMATCH',id);
   const a=d.baseline,b=d.candidate;
   if(!positive(a?.wallMs)||!positive(b?.wallMs)||!integer(a?.promptTokens)||!integer(b?.promptTokens)||!integer(a?.generationCalls)||!integer(b?.generationCalls))continue;
   if(d.eligibleFourPageBatch===true){if(d.kind!=='prices'||d.pageIds.length!==4||b.generationCalls>2)fail('FOUR_PAGE_REQUEST_TARGET',id);}
   rows.push({kind:d.kind,eligible:d.eligibleFourPageBatch===true,count,correct,before:a.wallMs,after:b.wallMs,beforeTokens:a.promptTokens,afterTokens:b.promptTokens});
 }
 const percentile=(a,p)=>a.length>=20?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]:null;
 const metrics={};
 for(const kind of kinds){
   const g=rows.filter(r=>r.kind===kind),total=g.reduce((a,b)=>a+b.count,0),correct=g.reduce((a,b)=>a+b.correct,0),p50Before=percentile(g.map(r=>r.before),.5),p50After=percentile(g.map(r=>r.after),.5),p95Before=percentile(g.map(r=>r.before),.95),p95After=percentile(g.map(r=>r.after),.95);
   const reduction=(a,b)=>a!==null&&b!==null&&a>0?(a-b)/a*100:null;
   const acc=total?correct/total*100:null;
   metrics[kind]={pairs:g.length,numericFields:total,exactNumericPercent:acc,p50Before,p50After,p95Before,p95After,p50Reduction:reduction(p50Before,p50After),p95Reduction:reduction(p95Before,p95After)};
   if(g.length<20)fail('INSUFFICIENT_PAIRED_SAMPLES',kind);
   if(acc===null||acc<99)fail('NUMERIC_ACCURACY_TARGET',kind);
   if(metrics[kind].p50Reduction===null||metrics[kind].p50Reduction<40)fail('P50_TARGET',kind);
   if(metrics[kind].p95Reduction===null||metrics[kind].p95Reduction<25)fail('P95_TARGET',kind);
 }
 const eligible=rows.filter(r=>r.eligible),bt=eligible.reduce((n,r)=>n+r.beforeTokens,0),at=eligible.reduce((n,r)=>n+r.afterTokens,0);
 metrics.eligibleBatch={pairs:eligible.length,actualPromptTokensBefore:eligible.length?bt:null,actualPromptTokensAfter:eligible.length?at:null,reductionPercent:bt>0?(bt-at)/bt*100:null};
 if(eligible.length<20||bt<=0||metrics.eligibleBatch.reductionPercent<25)fail('TOKEN_REDUCTION_TARGET_OR_SAMPLE_COUNT');
 return {status:failures.length?'HOLD':'PASS_EVIDENCE_ONLY',documentCount:n,evaluatedPairs:rows.length,metrics,failures,readOnly:true,providerCalls:0};
}
function selfTest(){
 const a=(x,msg)=>{if(!x)throw Error(msg)},digest=v=>require('node:crypto').createHash('sha256').update(v).digest('hex'),docs=[];
 for(const kind of ['prices','gas','report'])for(let i=0;i<20;i++){const expected=[{key:'numeric',value:42},{key:'unread',value:null},{key:'name',value:'fixture'}],pageIds=kind==='prices'?['1','2','3','4']:['1'];const h=digest(kind+i),arm=(role,wallMs,promptTokens,generationCalls)=>({sourceHash:h,model:'synthetic',measurementSource:'live-provider',buildHash:(role==='baseline'?'b':'c').repeat(64),receiptHash:digest(kind+i+role),wallMs,promptTokens,generationCalls,freeOnly:true,complete:true,pageIds,values:expected.map(x=>({...x}))});docs.push({id:kind+i,sha256:h,kind,pageIds,expected,eligibleFourPageBatch:kind==='prices',baseline:arm('baseline',100,100,4),candidate:arm('candidate',50,60,2)});}
 const e={completeCorpus:true,reviewedGroundTruth:true,pairedConditionsVerified:true,freeOnlyVerified:true,allAttemptsRecorded:true,baselineBuild:'b'.repeat(64),candidateBuild:'c'.repeat(64),documents:docs};
 a(evaluate({}).status==='HOLD','missing evidence');
 a(evaluate(e).status==='PASS_EVIDENCE_ONLY','synthetic positive');
 docs[0].candidate.values[1].value=0;a(evaluate(e).status==='HOLD','null is not zero');docs[0].candidate.values[1].value=null;
 docs[0].candidate.pageIds=['1','2'];a(evaluate(e).status==='HOLD','missing pages');docs[0].candidate.pageIds=docs[0].pageIds;
 docs[0].candidate.promptTokens=null;a(evaluate(e).status==='HOLD','unmeasured tokens');docs[0].candidate.promptTokens=60;
 docs[0].candidate.model='other';a(evaluate(e).status==='HOLD','model mismatch');
 docs[0].candidate.model='synthetic';
 const guard=(change,code)=>{const d=JSON.parse(JSON.stringify(e));change(d);a(evaluate(d).failures.some(f=>f.code===code),code);};
 guard(d=>{d.documents[1].sha256=d.documents[0].sha256;},'DUPLICATE_DOCUMENT_SOURCE');
 guard(d=>{d.documents[0].candidate.generationCalls=0;},'INCOMPLETE_ARM_CANDIDATE');
 guard(d=>{d.documents[0].candidate.promptTokens=0;},'INCOMPLETE_ARM_CANDIDATE');
 guard(d=>{d.documents[0].candidate.measurementSource='simulation';},'UNVERIFIED_OR_REUSED_MEASUREMENT');
 guard(d=>{d.documents[0].candidate.buildHash=d.baselineBuild;},'UNVERIFIED_OR_REUSED_MEASUREMENT');
 guard(d=>{d.documents[0].candidate.receiptHash=d.documents[0].baseline.receiptHash;},'UNVERIFIED_OR_REUSED_MEASUREMENT');
 return 'PASS: 12 synthetic evaluator checks, not production acceptance.';
}
if(typeof module!=='undefined'&&module.exports){
 module.exports={evaluate,selfTest};
 if(require.main===module){const p=process.argv[2];if(p==='--self-test')console.log(selfTest());else{if(!p)throw Error('Supply a reviewed evidence JSON file');const e=evaluate(JSON.parse(require('node:fs').readFileSync(p,'utf8')));console.log(JSON.stringify(e,null,2));if(e.status!=='PASS_EVIDENCE_ONLY')process.exitCode=2;}}
}
