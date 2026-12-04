'use strict';
// Offline evidence gate. Does not authenticate the underlying field observations,
// authorize a deploy, or invoke either model. Keep evidence files out of Git.
const {evaluate:score}=require('./V56_PRODUCTION_ACCEPTANCE.cjs');
const scopes=['ADMIN','صيرة (كريتر)','خور مكسر','المعلا','التواهي','المنصورة','الشيخ عثمان','دار سعد','البريقة'];
const kinds=['PUBLIC_PRICES','PUBLIC_GAS','PUBLIC_REPORT'];
const checks=['sessionIsolation','noDuplicateDispatch','unknownStatusOnly','offlineRestart','lostAckRecovery','reviewBeforeCommit','rollbackRehearsal','freeOnlyVerified','liveModelQualified','liveHttpsHost','productionSessionResolver','chromium','firefox','noProductionRegression'];
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const commit=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
function verify(e,expectedCommit){
 const failures=[],fail=(code,id)=>failures.push({code,id});
 if(!commit(expectedCommit)||e?.candidateCommit!==expectedCommit||e?.fixtureOnly!==false)fail('RELEASE_IDENTITY');
 if(!sha(e?.candidateBuild)||e?.accuracy?.candidateBuild!==e?.candidateBuild)fail('BUILD_MISMATCH');
 const used=new Set();
 function proof(x,id){
  if(!x||x.result!=='PASS'||x.commit!==expectedCommit||x.build!==e?.candidateBuild||x.source!=='live-reviewed'||!sha(x.evidenceHash)||used.has(x.evidenceHash)){fail('EVIDENCE_REQUIRED',id);return;}
  used.add(x.evidenceHash);
 }
 for(const key of checks)proof(e?.operational?.[key],key);
 const matrix=new Map();
 for(const row of Array.isArray(e?.routes)?e.routes:[]){
  if(!row||!scopes.includes(row.scope)||!kinds.includes(row.kind)){fail('ROUTE_INVALID');continue;}
  const k=row.scope+'|'+row.kind;
  if(matrix.has(k)){fail('ROUTE_DUPLICATE',k);continue;}
  matrix.set(k,row);
 }
 for(const scope of scopes)for(const kind of kinds){
  const key=scope+'|'+kind;
  const row=matrix.get(key);proof(row,key);
  if(row&&(row.lostTasks!==0||row.duplicateDispatches!==0||row.crossScopeResults!==0||row.unreviewedCommits!==0||row.paidCalls!==0))fail('ROUTE_INTEGRITY',key);
 }
 let accuracy;
 try{accuracy=score(e?.accuracy);}catch(_){accuracy=null;}
 if(accuracy?.status!=='PASS_EVIDENCE_ONLY')fail('ACCURACY_HOLD');
 return {status:failures.length?'HOLD':'PASS_EVIDENCE_ONLY',candidateCommit:expectedCommit,routeCount:matrix.size,requiredRoutes:scopes.length*kinds.length,accuracyStatus:accuracy?.status||'HOLD',failures,providerCalls:0,readOnly:true,manualReleaseApprovalRequired:true};
}
function selfTest(){
 const assert=require('node:assert/strict'),checksRun=[],ok=(value,label)=>{assert.equal(value,true,label);checksRun.push(label);};
 const c='a'.repeat(40),b='b'.repeat(64),e={candidateCommit:c,candidateBuild:b,fixtureOnly:false,accuracy:{candidateBuild:b},operational:{},routes:[]};let n=0;
 const p=()=>({result:'PASS',commit:c,build:b,source:'live-reviewed',evidenceHash:(++n).toString(16).padStart(64,'0')});
 for(const k of checks)e.operational[k]=p();
 for(const scope of scopes)for(const kind of kinds)e.routes.push({scope,kind,...p(),lostTasks:0,duplicateDispatches:0,crossScopeResults:0,unreviewedCommits:0,paidCalls:0});
 ok(verify({},c).status==='HOLD','empty evidence blocks release');
 ok(verify(e,c).failures.length===1&&verify(e,c).failures[0].code==='ACCURACY_HOLD','complete matrix without measured accuracy still holds');
 const mutate=(change,code,label)=>{const x=JSON.parse(JSON.stringify(e));change(x);ok(verify(x,c).failures.some(f=>f.code===code),label);};
 mutate(x=>x.fixtureOnly=true,'RELEASE_IDENTITY','fixture evidence not production');
 mutate(x=>x.routes.pop(),'EVIDENCE_REQUIRED','missing route');
 mutate(x=>x.routes.push(x.routes[0]),'ROUTE_DUPLICATE','duplicate route');
 mutate(x=>x.routes[0].crossScopeResults=1,'ROUTE_INTEGRITY','cross scope');
 mutate(x=>x.routes[0].paidCalls=1,'ROUTE_INTEGRITY','paid call');
 mutate(x=>delete x.routes[0].lostTasks,'ROUTE_INTEGRITY','missing not zero');
 mutate(x=>x.operational.firefox.result='SKIPPED','EVIDENCE_REQUIRED','skipped browser');
 mutate(x=>x.operational.liveHttpsHost.commit='f'.repeat(40),'EVIDENCE_REQUIRED','stale commit evidence');
 mutate(x=>x.routes[1].evidenceHash=x.routes[0].evidenceHash,'EVIDENCE_REQUIRED','reused evidence');
 return {passed:checksRun.length,checks:checksRun,fixtureOnly:true,providerCalls:0};
}
module.exports={verify,selfTest};
if(require.main===module){
 const arg=process.argv[2];
 if(arg==='--self-test')console.log(JSON.stringify(selfTest(),null,2));
 else {const fs=require('node:fs');if(!arg||!process.argv[3])throw Error('Usage: node docs/V56_GOLD_MASTER.cjs PRIVATE_EVIDENCE.json EXPECTED_COMMIT');const report=verify(JSON.parse(fs.readFileSync(arg,'utf8')),process.argv[3]);console.log(JSON.stringify(report,null,2));if(report.status!=='PASS_EVIDENCE_ONLY')process.exitCode=2;}
}
