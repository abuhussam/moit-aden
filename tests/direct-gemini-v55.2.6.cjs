'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const a=fs.readFileSync('ai-client-v54.7.js','utf8'),h=fs.readFileSync('index.html','utf8');
const box={};new Function('globalThis',a)(box);const ai=box.MoitAi547;
const norm=s=>String(s||'').trim();
const roster=[{name:'وكيل تجريبي',addr:'موقع',phone:'رقم محلي'}];
assert.deepEqual(ai.gasDirectIdentity556({agent:'وكيل تجريبي',qty:0},roster,norm),{agent:'وكيل تجريبي',loc:'موقع',phone:'رقم محلي'});
assert.deepEqual(ai.gasDirectIdentity556({agent:'وكيل جديد',loc:'سوق',phone:'not-trusted'},roster,norm),{agent:'وكيل جديد',loc:'سوق',phone:''});
assert.equal(ai.gasDirectIdentity556({agent:'ROW-1'},roster,norm).agent,'');
assert.equal(ai.gasDirectIdentity556({agent:'وكيل تجريبي'},[...roster,...roster],norm).phone,'');
const start=h.indexOf('const gasPrompt = '),end=h.indexOf("commitBtn?.addEventListener('click'",start),gas=h.slice(start,end);
assert.ok(start>0&&end>start);
assert.ok(!gas.includes('prepareGasView554(')&&!gas.includes('gasIdentity554('));
assert.match(gas,/geminiOnly:true/);assert.match(gas,/gasDirectIdentity556/);
assert.match(h,/ocrGasRoute:'gas-public-v1',ocrPublicSource:true/);
assert.match(h,/preparePriceOcrFile\(files\[i\],prepId,'prices',true\)/);
assert.match(h,/preparePriceOcrFile\(files\[i\],prepId,'gas',true\)/);
assert.match(h,/rows\.find\(tr => nk&&normArGasName/);
assert.match(h,/r\.checked=priceOcrReviewEligible556/);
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
console.log('Direct Gemini contract and identity: PASS (mock only, zero provider calls)');
})().catch(e=>{console.error(e);process.exitCode=1});
