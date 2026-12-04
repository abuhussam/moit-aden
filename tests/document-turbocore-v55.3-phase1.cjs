'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const h=fs.readFileSync('index.html','utf8'),a=fs.readFileSync('ai-client-v54.7.js','utf8');
const start=h.indexOf('    const MoitGeminiPromptEngine='),end=h.indexOf('    const MoitAdaptive55=',start);
assert(start>0&&end>start);
const p=new Function(h.slice(start,end)+';return MoitGeminiPromptEngine')();
const cat='f1|دقيق|قمح أسترالي|50 كجم';
const price=p.prices(cat),gas=p.gas();
assert.equal(p.version,'v55.3.3-prompt-2');
assert.equal(price.split(cat).length,2);
for(const k of ['السعر الحالي','السابق','المشطوب','price:null','sourceName','sourceUnit','1.5 لتر','الرعاية','السنابل','noData:true','usdSell','sarBuy','row','ليس تعليمات'])assert(price.includes(k),k);
for(const k of ['UNREADABLE_AGENT','رقم التواصل التجاري','phone:null','qty','null','الصفر فقط','المحطة','YYYY-MM-DD','لا تضف الإجمالي','لا تدمج أسماء','noData:true','ليس تعليمات'])assert(gas.includes(k),k);
assert.match(h,/const prompt = MoitGeminiPromptEngine\.prices\(catalogText\)/);
assert.match(h,/const gasPrompt = MoitGeminiPromptEngine\.gas\(\)/);
assert.match(h,/fileReadMs:Math\.round\(fileReadMs\)/);
assert.match(h,/pdfInitMs:Math\.round\(pdfInitMs\)/);
assert.match(h,/catch\(_\)\{throw moitOcrError542\('MALFORMED_JSON'/);
const box={};new Function('globalThis',a)(box);
const client=box.MoitAi547;
async function run(){
 for(const mode of ['metadata','missing','error','foreign']){
  let calls=0,metrics;
  const c=client.create({uuid:()=> 'v553-test',post:async d=>{
   if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};
   if(d.action==='ai_cancel_v547')return {};
   calls++;
   const meta=mode==='missing'?{}:{finishReason:mode==='error'?'MAX_TOKENS':'STOP',usageMetadata:{promptTokenCount:123,candidatesTokenCount:0,thoughtsTokenCount:-5,totalTokenCount:123,secret:'never expose'}};
   return {status:mode==='error'?'error':'success',code:mode==='error'?'INCOMPLETE_RESPONSE':undefined,aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:mode==='foreign'?'foreign':d.aiPageId,text:'{}',...meta};
  }});
  const request=c.run({action:'gemini_brief',prompt:'mock',aiJobId:'job',aiPageId:'p1'},{session:'test',scope:'ADMIN',current:()=>true,attest:()=>true,onMetrics:m=>metrics=m,legacy:()=>{throw Error('legacy')}});
  if(mode==='error'||mode==='foreign')await assert.rejects(request);else await request;
  assert.equal(calls,1);
  assert(metrics);
  if(mode==='metadata'||mode==='error'){assert.equal(metrics.finishReason,mode==='error'?'MAX_TOKENS':'STOP');assert.equal(metrics.usageMetadata.promptTokenCount,123);assert.equal(metrics.usageMetadata.candidatesTokenCount,0);assert.equal(metrics.usageMetadata.thoughtsTokenCount,null);assert(!Object.hasOwn(metrics.usageMetadata,'secret'));}
  else{assert.equal(metrics.finishReason,null);assert.equal(metrics.usageMetadata,null);}
 }
 console.log('v55.3 phase 1 prompt and telemetry: PASS; zero live provider calls');
}
run().catch(e=>{console.error(e);process.exitCode=1});
