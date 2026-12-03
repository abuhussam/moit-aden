'use strict';
// Private-source integration suite: runs the actual patched Code.gs in a Node VM.
// No production credentials/services are used; do not commit the private input.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {applyBackendPhase1}=require('../tools/v5494/patch-backend-phase1.cjs');
const file=process.argv[2];
if(!file){console.error('BLOCKED: pass the current private Code.gs');process.exitCode=2;}
else run();
function run(){
 const helpers=fs.readFileSync(path.join(__dirname,'../tools/v5494/phase1-helpers.gs.txt'),'utf8');
 const original=fs.readFileSync(file,'utf8'),first=applyBackendPhase1(original,helpers),phase2=process.argv.includes('--phase2');
 const candidate=phase2?require('../tools/v5494/patch-backend-phase2.cjs').applySchedulerPhase2(first.code,fs.readFileSync(path.join(__dirname,'../tools/v5494/phase2-scheduler.gs.txt'),'utf8')):first;
 let checks=0,mockCalls=0;
 const ok=(v,m)=>{assert.ok(v,m);checks++};
 function make(mode='success'){
  let now=Date.UTC(2026,11,3,7),held=false,seq=0,fetches=0,failOn=null,onWrite=null;
  const properties=Object.create(null),cache=new Map(),logs=[],key='fixture-key-not-a-credential';
  const store={getProperty:k=>Object.hasOwn(properties,k)?properties[k]:null,setProperty(k,v){if(failOn===k)throw Error('fixture persistence failure');properties[k]=String(v);if(onWrite)onWrite(k);return store;},deleteProperty(k){delete properties[k]},getProperties:()=>({...properties})};
  const cacheStore={get(k){const v=cache.get(k);return v&&v.until>now?v.value:null;},put(k,value,ttl){cache.set(k,{value,until:now+ttl*1000});},remove(k){cache.delete(k)}};
  class Clock extends Date{constructor(...args){super(...(args.length?args:[now]))}static now(){return now}}
  const session='S-'+ 'a'.repeat(60),otherSession='S-'+ 'b'.repeat(60),dir='المعلا';
  const auth={role:'directorate',dir,epoch:'0',expires:now+3600000};
  for(const tok of [session,otherSession])cacheStore.put('V53_'+tok,JSON.stringify(auth),3600);
  const deny=()=>{throw Error('LIVE_SERVICE_FORBIDDEN')};
  const context={
   Date:Clock,PropertiesService:{getScriptProperties:()=>store},CacheService:{getScriptCache:()=>cacheStore},
   LockService:{getScriptLock:()=>({tryLock(){if(held)return false;held=true;return true},waitLock(){if(held)throw Error('LOCK_BUSY');held=true},releaseLock(){assert.ok(held);held=false}})},
   Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},computeDigest:(_,s)=>Array.from(crypto.createHash('sha256').update(String(s)).digest()),getUuid:()=>('00000000-0000-4000-8000-'+String(++seq).padStart(12,'0')),newBlob:s=>({getBytes:()=>Buffer.from(String(s))}),formatDate:(d,tz)=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;},sleep:ms=>{assert.ok(!held,'sleep outside lock');now+=ms;}},
   Logger:{log:s=>logs.push(String(s))},SpreadsheetApp:new Proxy({},{get:()=>deny}),DriveApp:new Proxy({},{get:()=>deny}),
   ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({value,setMimeType(){return this}})},
   UrlFetchApp:{fetch(url,opt){assert.ok(!held,'provider outside ScriptLock');assert.ok(url.startsWith('https://generativelanguage.googleapis.com/v1beta/models/'));assert.equal(opt.headers['x-goog-api-key'],key);assert.equal(opt.followRedirects,false);assert.ok(Number.isSafeInteger(opt.timeoutSeconds)&&opt.timeoutSeconds>=1&&opt.timeoutSeconds<=90);fetches++;mockCalls++;now+=50;
    if(mode==='network')throw Error('fixture timeout');
    if(mode==='persistence-after-response')failOn='V542_AI_STATE';
    const code=mode==='503'?503:mode==='429daily'?429:200;
    let body=mode==='429daily'?{error:{details:[{violations:[{quotaMetric:'requests_per_day'}]}]}}:mode==='503'?{error:{status:'UNAVAILABLE'}}:{candidates:[{finishReason:mode==='max-tokens'?'MAX_TOKENS':'STOP',content:{parts:[{text:mode==='bad-json'?'not json':'{"items":[],"fx":{}}'}]}}],usageMetadata:{promptTokenCount:100}};
    return {getResponseCode:()=>code,getContentText:()=>JSON.stringify(body),getAllHeaders:()=>({'Retry-After':'1'})};
   }}
  };
  vm.createContext(context,{codeGeneration:{strings:false,wasm:false}});
  new vm.Script(candidate.code+'\n;globalThis.__api={doPost,ai542KeyId_,ai542Limits_,ai547Policy_,ai5494PolicyDigest_,ai5494PublicHash_,ai542Read_,ai542Clean_,ai542Write_,authorizeAndTestGemini,preflightV5494ReadOnly,ai542AdminTestKeys_,SPREADSHEET_ID,EVIDENCE_FOLDER_ID};',{filename:'private-candidate.gs'}).runInContext(context,{timeout:10000});
  const a=context.__api;
  Object.assign(properties,{V54_RUNTIME_MODE:'PRODUCTION',MOIT_SPREADSHEET_ID:a.SPREADSHEET_ID,MOIT_EVIDENCE_FOLDER_ID:a.EVIDENCE_FOLDER_ID,V547_AI_ENABLED:'YES',V542_AI_LIMITS_VERIFIED:'YES',V542_AI_RPM:'6',V542_AI_RPD:'100',V542_AI_TPM:'100000',V542_AI_MAX_WORKERS:'3',GEMINI_API_KEYS:key});
  if(phase2)properties.V5494_FAIR_SCHEDULER='YES';
  properties.V547_AI_POLICY=JSON.stringify({freeOnly:true,expiresAt:now+3600000,approvedKeyRefs:[a.ai542KeyId_(key)],authorizedWorkerLimit:3,model:'gemini-fixture-flash'});
  properties.V5494_FREE_APPROVAL=JSON.stringify({freeTier:true,billingDisabled:true,evidenceRef:'fixture-approval',verifiedAt:now-1000,expiresAt:now+1200000,policyDigest:a.ai5494PolicyDigest_(a.ai547Policy_(),a.ai542Limits_())});
  const payload=(over={})=>({action:'gemini_brief',fastJson:true,prompt:'public synthetic fixture',sessionToken:session,aiRequestId:'AI-'+now+'-fixture-'+String(++seq).padStart(6,'0'),aiJobId:'fixture-job',aiPageId:'p1',aiDeadlineAt:now+65000,aiDataClass:'PUBLIC_REDACTED',aiPrivacyConfirmed:true,...over});
  const approve=d=>{const h=a.ai5494PublicHash_(d,auth,[{text:d.prompt}],true);const old=JSON.parse(properties.V5494_PUBLIC_PAYLOAD_APPROVALS||'{"hashes":[]}');properties.V5494_PUBLIC_PAYLOAD_APPROVALS=JSON.stringify({expiresAt:now+600000,hashes:[...new Set([...old.hashes,h])]});};
  const post=d=>JSON.parse(a.doPost({postData:{contents:JSON.stringify(d)}}).value);
  const status=(d,tok=session)=>post({action:'ai_status_v547',aiRequestId:d.aiRequestId,sessionToken:tok});
  return {a,key,session,otherSession,properties,cache,logs,payload,approve,post,status,fetches:()=>fetches,setFail:k=>{failOn=k},setHook:f=>{onWrite=f},now:()=>now,dir};
 }
 let f=make(),d=f.payload();f.approve(d);f.properties.V547_AI_ENABLED='NO';ok(f.post(d).code==='AI_FEATURE_OFF'&&f.fetches()===0,'legacy denied');
 f=make();d=f.payload();f.approve(d);delete f.properties.V5494_FREE_APPROVAL;ok(f.post(d).code==='AI_POLICY_UNVERIFIED'&&f.fetches()===0,'unverified policy denied');
 f=make();d=f.payload();ok(f.post(d).code==='OCR_PRIVACY_REQUIRED'&&f.fetches()===0,'unapproved exact payload denied');
 f=make();d=f.payload({aiPrivacyConfirmed:false});f.approve(d);ok(f.post(d).code==='OCR_PRIVACY_REQUIRED'&&f.fetches()===0,'attestation required');
 f=make();d=f.payload();f.approve(d);let res=f.post(d);ok(res.status==='success'&&f.fetches()===1,'actual patched gemini path');ok(res.verificationState==='UNVERIFIED_PROVIDER_RESPONSE'&&res.metrics.generationCalls===1,'response distinct from verified field');
 res=f.post(d);ok(res.status==='success'&&res.idempotentReplay===true&&f.fetches()===1,'same request replay');ok(f.status(d).state==='COMPLETED','status recovery');
 ok(f.status(d,f.otherSession).state==='NOT_FOUND','session isolation');
 res=f.post({...d,sessionToken:f.otherSession});ok(res.code==='AI_RESULT_UNKNOWN'&&f.fetches()===1,'same ID across renewed session fenced');
 const changed={...d,prompt:'different synthetic fixture'};f.approve(changed);ok(f.post(changed).code==='AI_REQUEST_CONFLICT'&&f.fetches()===1,'changed payload conflict');
 for(const k of f.cache.keys())if(k.startsWith('V542_R_'))f.cache.delete(k);
 ok(f.post(d).code==='AI_RESULT_EXPIRED'&&f.fetches()===1,'cache eviction not regeneration');ok(f.status(d).state==='RESULT_EXPIRED','expired result status');
 for(const mode of ['network','503','persistence-after-response']){
  f=make(mode);d=f.payload();f.approve(d);res=f.post(d);ok(res.code==='AI_RESULT_UNKNOWN'&&res.executionUnknown===true&&f.fetches()===1,mode+' unknown');
  f.post(d);ok(f.fetches()===1,mode+' no repeated generation');
 }
 for(const [mode,code] of [['bad-json','MALFORMED_JSON'],['max-tokens','MAX_TOKENS'],['429daily','QUOTA_DAILY']]){
  f=make(mode);d=f.payload();f.approve(d);res=f.post(d);ok(res.code===code&&f.fetches()===1,mode+' typed error');
  f.post(d);ok(f.fetches()===1,mode+' no repeated generation');
  if(mode==='429daily'){const next=f.payload();f.approve(next);ok(f.post(next).code==='QUOTA_DAILY'&&f.fetches()===1,'shared daily stop');}
 }
 f=make();d=f.payload();f.approve(d);f.setFail('V5494_DISPATCH_FENCES');f.post(d);ok(f.fetches()===0,'fence persistence failure prevents dispatch');
 f=make();d=f.payload();f.approve(d);f.setFail('V542_AI_STATE');f.post(d);ok(f.fetches()===0,'state persistence failure prevents dispatch');
 f=make();d=f.payload();f.approve(d);f.setHook(k=>{if(k==='V542_AI_STATE')delete f.properties.V5494_FREE_APPROVAL});f.post(d);ok(f.fetches()===0,'approval rechecked at reservation');
 f=make();d=f.payload({aiDeadlineAt:f.now()+2000});f.approve(d);ok(f.post(d).code==='AI_DEADLINE'&&f.fetches()===0,'deadline before dispatch');
 f=make();d=f.payload();f.approve(d);let st=f.a.ai542Read_();f.a.ai542Clean_(st,f.now(),f.a.ai542Limits_());st.parallel=1;st.leases.fixture={dir:'ADMIN',key:f.a.ai542KeyId_(f.key),until:f.now()+420000,strict:true};f.a.ai542Write_(st);
 res=f.post(d);ok(res.code==='AI_QUEUE_BUSY'&&f.fetches()===0,'queue no generation');ok(f.status(d).state==='QUEUED','queue status');
 res=f.post({action:'ai_cancel_v547',aiRequestId:d.aiRequestId,sessionToken:f.session});ok(res.state==='CANCELLED','queued cancellation');ok(f.post(d).code==='AI_CANCELLED'&&f.fetches()===0,'cancelled ticket not dispatched');
 f=make();const before=JSON.stringify(f.properties);const diag=f.a.authorizeAndTestGemini();ok(diag.readOnly&&diag.readyForCloud===false&&f.fetches()===0,'manual diagnostic no provider');ok(JSON.stringify(f.properties)===before,'no diagnostic writes');ok(!JSON.stringify(diag).includes(f.key)&&!f.logs.join('').includes(f.key),'no key disclosure');
 ok(f.a.ai542AdminTestKeys_([f.key]).discoveryCalls===0&&f.fetches()===0,'admin external test disabled by default');
 console.log(JSON.stringify({checks,mockProviderCalls:mockCalls,realProviderCalls:0,protectedNonAi:candidate.protectedNonAi,phase2,scope:'supplied private Code.gs in Node VM; mocked services; not real Apps Script or Sheets'}));
}
