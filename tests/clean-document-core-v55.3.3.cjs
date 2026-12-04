'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {HELPERS}=require('../tools/build-v55.3.3-clean-backend.cjs');
let n=0;const eq=(a,b,label)=>{assert.deepEqual(a,b,label);n++},ok=(a,label)=>{assert.ok(a,label);n++};
const day='2026-12-04',now=Date.now(),p={id:'p1',primaryKeyRef:'key1',scopes:['المعلا'],rpd:20},p2={id:'p2',primaryKeyRef:'key2',scopes:['صيرة (كريتر)'],rpd:20};
const st={day,daily:2,leases:{req:{key:'key1',policyRef:'ref',dir:'المعلا'}},stats:{},minute:[]};
const globalBlock=(x)=>x.global||null;
const base={dict_:v=>!!v&&typeof v==='object'&&!Array.isArray(v),check_:(v,c)=>{if(!v)throw Error(c)},text_:v=>v==null?'':String(v),v55ProjectIdOK_:v=>/^p[12]$/.test(v),normDateStr_:v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'',v55ActiveRef_:()=> 'ref',v55ActiveRegistry_:()=>({projects:[p,p2]}),ai542Blocked_:globalBlock,ai542Limits_:()=>({verified:true,rpd:20}),ai542Read_:()=>JSON.parse(JSON.stringify(st)),ai542Clean_:()=>{},ai547Enabled_:()=>true,v55ProjectForDir_:(scope)=>scope==='المعلا'?p:p2};
const S=new Function(...Object.keys(base),HELPERS+'\nfunction v55ProjectBlock_(s,p,t,now){return p?v5533ProviderBlock_(s,p,now):null;}\nreturn {v5533QuotaKind_,v5533RecordBlock_,v5533ProviderBlock_,v5533CleanBlocks_,v5533CheckBlocks_,v5533QuotaDecision_,v5533QuotaAdmission_};')(...Object.values(base));
const response=(...ids)=>({error:{details:[{violations:ids.map(quotaId=>({quotaId}))}]}});
eq(S.v5533QuotaKind_(response('GenerateRequestsPerDayPerProjectPerModel-FreeTier')),'daily','daily explicit');
eq(S.v5533QuotaKind_(response('GenerateRequestsPerMinutePerProject-FreeTier')),'minute','minute explicit');
for(const body of [null,response(),response('GenerateRequestsPerDay-FreeTier'),response('GenerateRequestsPerDayPerProjectPerModel-PaidTier'),response('GenerateRequestsPerDayPerProjectPerModel-FreeTier','Unknown')])eq(S.v5533QuotaKind_(body),null,'unknown stays global');
eq(S.v5533RecordBlock_(st,'req','key2',{quotaKind:'daily'},now),false,'foreign key');
eq(S.v5533RecordBlock_(st,'missing','key1',{quotaKind:'daily'},now),false,'no lease');
eq(S.v5533RecordBlock_(st,'req','key1',{quotaKind:'daily',retryAfterMs:60000},now),true,'bound project');
eq(S.v5533ProviderBlock_(st,p,now).quotaSource,'PROVIDER_PROJECT_DAILY','same project blocked');
eq(S.v5533ProviderBlock_(st,p2,now),null,'other approved fixed scope remains independent');
eq(S.v5533QuotaAdmission_('المعلا').quotaSource,'PROVIDER_PROJECT_DAILY','scope snapshot');
eq(S.v5533QuotaAdmission_('صيرة (كريتر)'),null,'not blocked');
eq(S.v5533QuotaDecision_({...st,daily:20},{rpd:20},p2,now).quotaSource,'LOCAL_GLOBAL_DAILY','global cap retained');
eq(S.v5533QuotaDecision_({...st,global:{code:'QUOTA_DAILY',quotaSource:'HISTORY_HOLD'}},{rpd:20},p2,now).quotaSource,'HISTORY_HOLD','never bypass history hold');
const next={...st,day:'2026-12-05',v5533ProjectBlocks:JSON.parse(JSON.stringify(st.v5533ProjectBlocks))};S.v5533CleanBlocks_(next,now+120000);eq(next.v5533ProjectBlocks,undefined,'expiry without reset of ledger');
assert.throws(()=>S.v5533CheckBlocks_({...st,v5533ProjectBlocks:{p1:{day:'invalid',until:0}}}),/AI_STATE_INVALID/);n++;
const box={};new Function('globalThis',fs.readFileSync('ai-client-v54.7.js','utf8'))(box);const AI=box.MoitAi547;
const payload={action:'gemini_vision',prompt:'fixture',imageBase64:'AAAA',ocrWorkflowVersion:'v55.2.4',ocrDocumentClass:'PUBLIC_GAS',ocrGasRoute:'gas-public-v1',ocrPublicSource:true};
const opt={session:'fixture',scope:'المعلا',current:()=>true,attest:()=>true,legacy:()=>{throw Error('legacy')}};
const capability={status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicOcrEnabled:true,publicWorkflowPolicy:'DIRECT',gasDirect:'gas-public-v1'};
(async()=>{
 for(const source of ['LOCAL_GLOBAL_DAILY','LOCAL_PROJECT_DAILY','HISTORY_HOLD','PROVIDER_OR_LEGACY_GLOBAL_DAILY','PROVIDER_PROJECT_DAILY']){
    let calls=[];const c=AI.create({uuid:()=> 'fixture-request',post:async d=>{calls.push(d.action);return {...capability,quotaAdmission:{contract:'moit-quota-admission-1',code:'QUOTA_DAILY',quotaSource:source}};}});
    await assert.rejects(c.run(payload,opt),e=>e.code==='QUOTA_DAILY'&&e.quotaSource===source&&e.preAdmission===true);n++;eq(calls,['ai_capabilities_v547'],'no document upload or generation');
 }
 let calls=[];const c=AI.create({uuid:()=> 'fixture-request',post:async d=>{calls.push(d.action);if(d.action==='ai_capabilities_v547')return {...capability,quotaAdmission:{contract:'unknown',code:'QUOTA_DAILY',quotaSource:'LOCAL_GLOBAL_DAILY'}};return {status:'error',code:'QUOTA_DAILY',quotaSource:'LOCAL_PROJECT_DAILY',aiRequestId:d.aiRequestId};}});
 await assert.rejects(c.run(payload,opt),e=>e.code==='QUOTA_DAILY'&&e.quotaSource==='LOCAL_PROJECT_DAILY');n++;eq(calls,['ai_capabilities_v547','gemini_vision'],'unknown advisory ignored; definitive quota refusal does not send cancellation');
 const admin={...opt,scope:'ADMIN'};
 for(const allowed of [false,true]){
   let sent=0;
   const c=AI.create({uuid:()=> 'admin-gas-fixture',post:async d=>{
     if(d.action==='ai_capabilities_v547')return {...capability,gasRedaction:'gas-allowlist-v1',gasDirectAdmin:allowed};
     sent++;return {status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:'{"rows":[]}'};
   }});
   eq(await c.gasImportMode(admin.session,admin.current,'ADMIN'),allowed?'direct':'redacted','explicit admin capability');
   if(allowed){eq((await c.run(payload,admin)).status,'success','admin direct permitted');eq(sent,1,'one generation');}
   else{await assert.rejects(c.run(payload,admin),e=>e.code==='OCR_BACKEND_UPDATE_REQUIRED');n++;eq(sent,0,'legacy admin must not send original');}
 }
 console.log('v55.3.3 clean document core: '+n+' isolated assertions PASS; no real provider calls');
})().catch(e=>{console.error(e);process.exitCode=1});
