'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ai-client-v54.7.js','utf8'),h=fs.readFileSync('index.html','utf8');
const box={};new Function('globalThis',a)(box);const ai=box.MoitAi547;
const norm=s=>String(s||'').trim();
const roster=[{name:'وكيل تجريبي',addr:'موقع',phone:'رقم محلي'}];
// v56 source integrity: legacy tests explicitly expected registry autofill;
// that behaviour is now forbidden for direct public document transcription.
assert.deepEqual(ai.gasDirectIdentity556({agent:'وكيل تجريبي',qty:0},roster,norm),{agent:'وكيل تجريبي',loc:'',phone:''});
assert.deepEqual(ai.gasDirectIdentity556({agent:'وكيل جديد',loc:'سوق',phone:'770'},roster,norm),{agent:'وكيل جديد',loc:'سوق',phone:'770'});
assert.deepEqual(ai.gasDirectIdentity556({agent:'ROW-1',loc:'عنوان المصدر',phone:'770000001'},roster,norm),{agent:'',loc:'عنوان المصدر',phone:'770000001'});
assert.equal(ai.gasDirectIdentity556({agent:'وكيل جديد',phone:'٧٧٠٠٠٠٠٠٠'},roster,norm).phone,'٧٧٠٠٠٠٠٠٠');
assert.equal(ai.gasDirectIdentity556({agent:'وكيل تجريبي',phone:'770000001'},roster,norm).phone,'770000001');
assert.equal(ai.gasDirectIdentity556({agent:'وكيل تجريبي',phone:'770'},roster,norm).phone,'770');
assert.equal(ai.gasDirectIdentity556({agent:'UNREADABLE_AGENT',phone:'770000001'},roster,norm).phone,'770000001');
assert.equal(ai.gasDirectIdentity556({agent:'وكيل تجريبي'},[...roster,...roster],norm).phone,'');
assert.deepEqual(ai.gasDirectIdentity556({agent:null,loc:'عنوان',phone:'00967770000001'}),{agent:'',loc:'عنوان',phone:'00967770000001'});
assert.deepEqual(ai.gasDirectIdentity556({agent:' اسم المصدر ',loc:null,phone:null}),{agent:'اسم المصدر',loc:'',phone:''});
assert.equal(ai.gasDirectIdentity556({agent:'وكيل تجريبي',loc:'عنوان الكشف'},roster,norm).loc,'عنوان الكشف');
const start=h.indexOf('const gasPrompt = '),end=h.indexOf("commitBtn?.addEventListener('click'",start),gas=h.slice(start,end);
assert.ok(start>0&&end>start);
assert.ok(!gas.includes('prepareGasView554(')&&!gas.includes('gasIdentity554('));
assert.match(gas,/geminiOnly:true/);assert.match(gas,/gasDirectIdentity556\(r\)/);
assert.ok(!gas.includes('r.loc=matches.length')&&!gas.includes('r.phone=matches.length'),'name editing cannot overwrite source cells');
assert.match(h,/if \(locEl\) locEl\.value = item\.loc \?\? '';/);
assert.match(h,/if \(phEl\) phEl\.value = item\.phone \?\? '';/);
assert.match(h,/if \(ntEl\) ntEl\.value = item\.notes \?\? '';/);
const ops=fs.readFileSync('ops.html','utf8');
assert.match(ops,/agent: direct \? nm : \(match \? match\.name : nm\)/);
assert.ok(!ops.includes("r.loc=r.loc||m[0].addr")&&!ops.includes("r.phone=r.phone||m[0].phone"),'ops name editing preserves source cells');
assert.match(h,/ocrGasRoute:'gas-public-v1',ocrPublicSource:true/);
assert.match(h,/preparePriceOcrFile\(files\[i\],prepId,'prices',true\)/);
assert.match(h,/preparePriceOcrFile\(files\[i\],prepId,'gas',true\)/);
assert.match(h,/rows\.find\(tr => nk&&normArGasName/);
const selectPrice=h.match(/r\.checked=(!priceJob\.externalPaddle56&&priceOcrReviewEligible556\(r,complete,input\));/);
assert.ok(selectPrice,'default Gemini selection retained; external JSON starts unchecked');
const select=new Function('priceJob','priceOcrReviewEligible556','r','complete','input','return '+selectPrice[1]);
for(const [external,eligible,expected] of [[false,true,true],[false,false,false],[true,true,false],[true,false,false]])assert.equal(select({externalPaddle56:external},()=>eligible,{},true,{}),expected);
const gasPayload={action:'gemini_vision',prompt:'public commercial fixture',imageBase64:'dGVzdA==',mimeType:'image/jpeg',ocrWorkflowVersion:'v55.2.4',ocrDocumentClass:'PUBLIC_GAS',ocrGasRoute:'gas-public-v1',ocrPublicSource:true,aiJobId:'fixture-job',aiPageId:'page-1'};
const opt={session:'test-session',scope:'المعلا',current:()=>true,legacy:()=>{throw Error('no legacy')},attest:()=>true};
(async()=>{
for(const enabled of [false,true]){
 let calls=0;
 const c=ai.create({uuid:()=> 'fixture-request',post:async d=>{
  if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicOcrEnabled:true,publicWorkflowPolicy:'DIRECT',gasRedaction:'gas-allowlist-v1',...(enabled?{gasDirect:'gas-public-v1'}:{})};
  calls++;assert.equal(d.ocrGasRoute,'gas-public-v1');assert.equal(d.imageBase64,gasPayload.imageBase64);assert.equal(d.aiPageId,'page-1');
  return {status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:'{"rows":[]}'};
 }});
 if(enabled){assert.equal((await c.run(gasPayload,opt)).status,'success');assert.equal(calls,1);}
 else{await assert.rejects(c.run(gasPayload,opt),e=>e.code==='OCR_BACKEND_UPDATE_REQUIRED');assert.equal(calls,0);}
}
let now=0,requests=[],statusCount=0;
const recovery=ai.create({clock:()=>now,uuid:()=> 'gas-recovery',sleep:async n=>{now+=n},post:async(d,ms)=>{
 requests.push({action:d.action,id:d.aiRequestId,ms});
 if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicOcrEnabled:true,publicWorkflowPolicy:'DIRECT',gasDirect:'gas-public-v1'};
 if(d.action==='gemini_vision'){assert.equal(ms,45000);now+=45000;throw Error('lost initial response');}
 if(d.action==='ai_status_v547'){
  statusCount++;if(statusCount===1){now+=1000;throw Error('transient status failure');}
  if(statusCount===2)return {status:'success',aiRequestId:d.aiRequestId,state:'RUNNING'};
  return {status:'success',aiRequestId:d.aiRequestId,state:'COMPLETED',result:{status:'success',aiRequestId:d.aiRequestId,aiJobId:'fixture-job',aiPageId:'page-1',text:'{"rows":[]}'}};
 }
 throw Error('unexpected action');
}});
assert.equal((await recovery.run(gasPayload,opt)).status,'success');
assert.equal(requests.filter(x=>x.action==='gemini_vision').length,1);
assert.equal(statusCount,3);
assert.equal(new Set(requests.filter(x=>x.id).map(x=>x.id)).size,1);
assert.equal(requests.filter(x=>x.action==='ai_cancel_v547').length,0);
console.log('Direct Gemini contract, identity and transient status recovery: PASS (mock only, zero provider calls)');
})().catch(e=>{console.error(e);process.exitCode=1});

// Isolated route patch: exercise both the new public gas route and previous gate.
const {patch}=require('../tools/patch-v55.2.6-gas.cjs');
const fixture=`var release='v55.2.5-json-mode', responseMimeType='application/json';
function check_(v,code){if(!v)throw Error(code)}
function props_(){return {getProperty:()=> 'YES'}}
function v552PublicRouteClass_(d,s,parts){
 var kind='PUBLIC_GAS';
 check_(props_().getProperty('V552_PUBLIC_AUTO_POLICY')!=='NO','OCR_PUBLIC_POLICY_DISABLED');
 if (kind === 'PUBLIC_GAS') {
 check_(d.ocrRedactionVersion==='gas-allowlist-v1','OCR_REDACTION_REQUIRED');
 return 'PUBLIC_GAS_REDACTED';
 }
}
function v554GasPrompt_(){return ''}
function schema(kind){if (kind === 'PUBLIC_GAS') return obj({},[]);}
function preflightV555DocumentRoutesReadOnly(){return {status:'success'}}
function dispatch(a){if (a === 'ai_capabilities_v547') {return out_({documentContract:'v55.2.4',gasRedaction:'gas-allowlist-v1'});}}
function out_(o){return o}
`;
const patched=patch(fixture),core=new Function(patched+';return {route:v552PublicRouteClass_,caps:dispatch};')();
const documentParts=()=>[{text:'public fixture'},{inline_data:{mime_type:'image/jpeg',data:'synthetic'}}];
const direct={ocrGasRoute:'gas-public-v1',ocrPublicSource:true,ocrWorkflowVersion:'v55.2.4',action:'gemini_vision'};
const sample=documentParts();
assert.equal(core.route(direct,{role:'directorate'},sample),'PUBLIC_GAS');
assert.match(sample[0].text,/UNREADABLE_AGENT/);assert.match(sample[0].text,/phone:null/);
assert.equal(core.caps('ai_capabilities_v547').gasDirect,'gas-public-v1');
assert.equal(core.route({ocrRedactionVersion:'gas-allowlist-v1'},{role:'admin'},documentParts()),'PUBLIC_GAS_REDACTED');
for(const bad of [{...direct,ocrPublicSource:false},{...direct,action:'gemini_brief'}])assert.throws(()=>core.route(bad,{role:'directorate'},documentParts()),/OCR_ROUTE_MISMATCH/);
assert.throws(()=>core.route(direct,{role:'admin'},documentParts()),/OCR_ROUTE_MISMATCH/);
assert.throws(()=>patch(patched),/ALREADY_PATCHED/);assert.throws(()=>patch('old'),/INPUT_MUST/);
console.log('Backend patch contract: PASS (synthetic source only, no provider calls)');
