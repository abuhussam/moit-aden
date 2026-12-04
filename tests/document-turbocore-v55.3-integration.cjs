'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const h=fs.readFileSync('index.html','utf8'),source=fs.readFileSync('ai-client-v54.7.js','utf8'),patchSource=fs.readFileSync('tools/patch-v55.3-text-batch.cjs','utf8');
const box={};new Function('globalThis',source)(box);const AI=box.MoitAi547,R=AI.MoitDocumentTurboRouter;
let n=0;const eq=(a,b,k)=>{assert.deepEqual(a,b,k);n++},ok=(v,k)=>{assert.ok(v,k);n++};
const seg=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+a.length);assert(i>=0&&j>i);return h.slice(i,j)};
const P=new Function(seg('    const MoitGeminiPromptEngine=','    const MoitAdaptive55=')+';return MoitGeminiPromptEngine')();
const adaptive=new Function(seg('    const MoitAdaptive55=','    // END V55_ADAPTIVE_RETRY')+';return MoitAdaptive55')();
const E=new Function('MoitAi547','MoitAdaptive55','moitUUID','moitOcrError542',seg('    function parseNumStrict(','    function parseNum(val)')+seg('    const OcrP2 = (() => {','    function promptPage542')+';return OcrP2')(AI,adaptive,()=> 'fixture',(code,msg)=>Object.assign(Error(msg||code),{code}));
const cap={contract:R.VERSION,enabled:true,freeOnly:true,quotaVerified:true,structuredOutput:false,schemaMode:'JSON_MODE_STRICT_VALIDATION',model:'gemini-fixture',maxPages:4,maxWireBytes:100000,maxInputTokens:50000,maxOutputTokens:8192,textBatch:true};
const catalog=[1,2,3,4].map(i=>({id:'f'+i,name:'صنف اختبار '+i,unit:'50 كجم',cat:'اختبار'}));
const prompt=P.prices(catalog.map(c=>c.id+'|'+c.name+'|'+c.unit).join('\n'));
const cells=(...v)=>v.map((s,i)=>({s,x:600-200*i}));
const page=i=>{const rows=[cells('اسم الصنف','الوزن','السعر الحالي'),cells(catalog[i-1].name,'50 كجم','37000'),cells('جدول اسعار السلع','بيانات عامة','')];return {fromPdf:true,hasRaster:false,rotated:false,fileHash:'a'.repeat(64),pageNum:i,textRows:rows,extractedText:rows.map(r=>r.map(c=>c.s).join(' | ')).join('\n'),mime:'image/jpeg'};};
const job=()=>E.create([1,2,3,4].map(page),JSON.stringify(['url','المعلا','session','2026-12-04']),'prices');
const result=id=>{const c=catalog[Number(id.replace('page-',''))-1];return {items:[{id:c.id,sourceName:c.name,sourceUnit:c.unit,price:37000,conf:'high',row:2}],fx:{}};};
const options=(j,send,batch)=>({catalog,current:()=>true,cloud:()=>true,geminiOnly:true,send,batch});
const manifest=p=>JSON.parse(p.prompt.split('\n=== خلايا الصفحة V553_BATCH ===\n')[1]);
async function main(){
 let j=job(),wire=[],singles=[];
 const send=async p=>{singles.push(p.id);return result(p.id)};
 const batch={cap,prompt,send:async(p,id)=>{wire.push(id);eq(p.ocrBatchContract,R.VERSION,'batch contract');const m=manifest(p);eq(m.map(x=>x.pageId),['page-1','page-2','page-3','page-4'],'stable page IDs');return {pages:m.filter(x=>x.pageId!=='page-3').map(x=>({pageId:x.pageId,state:'complete',result:result(x.pageId)}))};}};
 await E.run(j,options(j,send,batch));
 eq(wire,['batch-1-2-3-4'],'one generation transport');eq(singles,[],'no singleton repeat');eq(E.summary(j).complete,3,'three preserved');eq(j.pages[2].code,'MISSING_PAGE','missing page explicit');eq(j.pages[2].force,true,'force singleton recovery');eq(E.merge(j).items.length,3,'three results retained');
 await E.run(j,options(j,send,batch));eq(singles,['page-3'],'only missing page recovered');eq(wire.length,1,'successful batch not repeated');eq(E.summary(j).complete,4,'all complete after explicit retry');eq(E.merge(j).items.length,4,'all records retained');
 j=job();singles=[];await E.run(j,options(j,send,null));eq(singles.length,4,'legacy path unchanged');
 j=job();wire=[];singles=[];const bad={...batch,send:async()=>{wire.push('unknown');throw Object.assign(Error('lost'),{code:'AI_RESULT_UNKNOWN',executionUnknown:true})}};await E.run(j,options(j,send,bad));eq(wire.length,1,'one unknown request');eq(j.pages.every(p=>p.code==='AI_RESULT_UNKNOWN'),true,'unknown pages not retryable');await E.run(j,options(j,send,bad));eq(wire.length,1,'never regenerate unknown');eq(singles.length,0,'no unsafe singleton fallback');
 j=job();wire=[];singles=[];await E.run(j,options(j,send,{...batch,send:async()=>{wire.push('quota');throw Object.assign(Error('daily'),{code:'QUOTA_DAILY'})}}));eq(wire.length,1,'daily limit no additional generation');eq(singles.length,0,'daily limit no fallback');
 j=job();let live=true;const cancelled={...options(j,send,{...batch,send:async()=>{live=false;return {pages:[]}}}),current:()=>live};await assert.rejects(E.run(j,cancelled),e=>e.code==='CANCELLED');n++;eq(j.pages.every(p=>p.result===null),true,'late cancellation no accepted results');
 // Transport must not dispatch a batch when an old or disabled server responds.
 for(const advertised of [false,true]){
  let calls=0,capCalls=0;const c=AI.create({uuid:()=> 'fixture',post:async d=>{
   if(d.action==='ai_capabilities_v547'){capCalls++;return {status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicOcrEnabled:true,publicWorkflowPolicy:'DIRECT',...(advertised?{turboBatch:cap}:{})};}
   calls++;return {status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:'{"pages":[]}'};
  }});
  const got=await c.documentBatchCapability('fixture',()=>true,'المعلا');eq(!!got,advertised,'server capability');
  const p={action:'gemini_brief',ocrWorkflowVersion:'v55.2.4',ocrDocumentClass:'PUBLIC_PRICES',ocrBatchContract:R.VERSION,prompt:'fixture',aiJobId:'j',aiPageId:'batch-1-2'};
  const opt={session:'fixture',scope:'المعلا',current:()=>true,attest:()=>true,legacy:()=>{throw Error('legacy')}};
  if(advertised)await c.run(p,opt);else{await assert.rejects(c.run(p,opt),e=>e.code==='OCR_BACKEND_UPDATE_REQUIRED');n++;}
  eq(calls,advertised?1:0,'generation gated');eq(capCalls,1,'reuse authenticated capability');
 }
 // Execute the exact server helper template authored by the offline patch, not a reimplementation.
 const ha=patchSource.indexOf(' const helpers=');const hb=patchSource.indexOf('\n replace("function v552PublicRouteClass_',ha);
 const helper=new Function(patchSource.slice(ha,hb)+';return helpers')();
 let policy=null;const now=Date.now(),project={model:cap.model,expiresAt:now+600000,tpm:250000};
 const B=new Function('props_','ai547Enabled_','ai542Limits_','v55ActiveRegistry_','v55ProjectForDir_','v552DocumentResultOK_','v552DocumentSchema_',helper+';return {cap:v553BatchCapability_,manifest:v553BatchManifest_,normalize:v553BatchNormalize_}')(()=>({getProperty:k=>k==='V553_TEXT_BATCH_POLICY'?(policy?JSON.stringify(policy):null):k==='V552_PUBLIC_OCR_ENABLED'?'YES':null}),()=>true,()=>({verified:true,tpm:250000}),()=>({}),()=>project,v=>v&&Array.isArray(v.items)&&v.fx,()=>({type:'object'}));
 eq(B.cap('المعلا'),null,'default off');policy={enabled:true,freeOnly:true,schemaMode:'JSON_MODE_STRICT_VALIDATION',model:cap.model,expiresAt:now+300000,maxPages:4,maxInputTokens:50000,maxWireBytes:100000,maxOutputTokens:8192};
 eq(B.cap('المعلا').contract,R.VERSION,'server capability after explicit policy');eq(B.cap('ADMIN'),null,'admin not eligible');policy.model='gemini-other';eq(B.cap('المعلا'),null,'wrong model');policy.model=cap.model;
 const group=[1,2].map(i=>({id:'page-'+i,publicSource:true,fromPdf:true,hasRaster:false,rotated:false,coordinateRowsVerified:true,mode:'prices',rows:2,text:'[x=600] اسم الصنف | [x=400] الوزن | [x=100] السعر الحالي\n[x=600] قمح | [x=400] 50 كجم | [x=100] 37000'}));
 const payload=R.priceBatchPayload(group,prompt,cap),pages=B.manifest(payload.prompt);eq(pages.map(p=>p.pageId),['page-1','page-2'],'client/server manifest contract');
 eq(B.manifest(payload.prompt.replace('"rows":2','"rows":1')),null,'manifest row count mismatch');
 const good={pageId:'page-1',state:'complete',result:result('page-1')};
 eq(B.normalize({pages:[good]},pages,'المعلا').pages[1],{pageId:'page-2',state:'incomplete',result:null},'server missing page explicit');
 eq(B.normalize({pages:[good,good]},pages,'المعلا'),null,'duplicate result rejected');
 eq(B.normalize({pages:[{...good,pageId:'foreign'}]},pages,'المعلا'),null,'foreign page rejected');
 console.log('v55.3 integrated batch acceptance: '+n+' checks passed; intercepted transport only; no Gemini calls');
}
main().catch(e=>{console.error(e);process.exitCode=1});
