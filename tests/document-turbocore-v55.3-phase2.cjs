'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),source=fs.readFileSync('ai-client-v54.7.js','utf8');
const box={};new Function('globalThis',source)(box);const R=box.MoitAi547.MoitDocumentTurboRouter;
let checks=0;const eq=(a,b,label)=>{assert.deepEqual(a,b,label);checks++},ok=(a,label)=>{assert.ok(a,label);checks++};
const a=html.indexOf('    const MoitGeminiPromptEngine='),b=html.indexOf('    const MoitAdaptive55=',a);
const P=new Function(html.slice(a,b)+';return MoitGeminiPromptEngine')();
const pricePrefix='أنت خبير فائق الدقة في قراءة جداول أسعار السلع المكتوبة بخط اليد',gasPrefix='أنت نظام استخراج بيانات فائق الدقة لكشوفات توزيع الغاز المنزلي';
eq(P.prices('catalog').indexOf(pricePrefix),0,'actual v55.2.5 server discriminator');
eq(P.gas().indexOf(gasPrefix),0,'actual server gas discriminator');
const cap={contract:R.VERSION,enabled:true,freeOnly:true,quotaVerified:true,structuredOutput:true,model:'gemini-mock-flash',maxPages:4,maxWireBytes:100000,maxInputTokens:20000,maxOutputTokens:8192,textBatch:true};
const page=(n,extra={})=>({id:'p'+n,state:'queued',publicSource:true,mode:'prices',scope:'mock-scope',fileHash:'a'.repeat(64),fromPdf:true,hasRaster:false,rotated:false,coordinateRowsVerified:true,text:'صنف | سعر',rows:10,inputTokens:250,wireBytes:1000,...extra});
const pages=[1,2,3,4].map(n=>page(n)),options={promptTokens:500,promptWireBytes:3000};
const ids=p=>p.groups.map(g=>g.ids);
eq(ids(R.plan(pages,null,options)),[['p1'],['p2'],['p3'],['p4']],'old server: legacy singleton');
for(const key of ['enabled','freeOnly','quotaVerified','structuredOutput','textBatch'])eq(ids(R.plan(pages,{...cap,[key]:false},options)),[['p1'],['p2'],['p3'],['p4']],key);
eq(ids(R.plan(pages,cap,options)),[['p1','p2','p3','p4']],'synthetic eligible four pages');
eq(ids(R.plan(pages,{...cap,maxPages:2},options)),[['p1','p2'],['p3','p4']],'two batches');
eq(ids(R.plan(pages,{...cap,maxOutputTokens:3000},options)),[['p1','p2'],['p3','p4']],'output budget limits');
eq(ids(R.plan(pages,{...cap,maxWireBytes:5200},options)),[['p1','p2'],['p3','p4']],'wire budget limits');
eq(ids(R.plan(pages,{...cap,maxInputTokens:1100},options)),[['p1','p2'],['p3','p4']],'input budget limits');
eq(ids(R.plan(pages,cap,{...options,forceSingle:true})),[['p1'],['p2'],['p3'],['p4']],'forced fallback');
eq(ids(R.plan([page(1),page(2,{scope:'foreign'}),page(3),page(4)],cap,options)),[['p1'],['p2'],['p3','p4']],'scope isolation');
eq(ids(R.plan([page(1),page(2,{fileHash:'b'.repeat(64)})],cap,options)),[['p1'],['p2']],'document isolation');
eq(ids(R.plan([page(1),page(2,{hasRaster:true}),page(3),page(4)],cap,options)),[['p1'],['p2'],['p3','p4']],'mixed document');
eq(R.route(page(1,{rotated:true}),cap),'vision','rotated page');
eq(R.route(page(1,{coordinateRowsVerified:false}),cap),'vision','unverified text geometry');
eq(R.route(page(1,{text:'رقم الهوية'}),cap),'blocked','private text');
eq(R.plan([page(1,{state:'done'}),page(2,{executionUnknown:true}),page(3,{dailyBlocked:true}),page(4)],cap,options).blocked,['p2','p3'],'unknown and daily hold');
eq(ids(R.plan([page(1,{state:'done'}),page(2)],cap,options)),[['p2']],'completed never planned');
assert.throws(()=>R.plan([page(1),page(1)],cap,options),/INVALID_BATCH_PAGES/);checks++;
const validate=v=>{if(!v||!Array.isArray(v.items))throw Error('invalid');return v};
const response={pages:[{pageId:'p1',state:'complete',result:{items:[{price:null}]}},{pageId:'p2',state:'complete',result:{items:[{price:0}]}},{pageId:'p3',state:'complete',result:{bad:true}}]};
const decoded=R.decode(response,['p1','p2','p3','p4'],validate);
eq([...decoded.complete.keys()],['p1','p2'],'keep valid');
eq(decoded.complete.get('p1').items[0].price,null,'null retained');
eq(decoded.complete.get('p2').items[0].price,0,'explicit zero retained by adapter');
eq([...decoded.failed],[['p3','INVALID_DOCUMENT_SCHEMA'],['p4','MISSING_PAGE']],'partial failure');
for(const bad of [{pages:[response.pages[0],response.pages[0]]},{pages:[{pageId:'foreign'}]}]){assert.throws(()=>R.decode(bad,['p1','p2'],validate),/BATCH_PAGE_MISMATCH/);checks++;}
const retry={code:'MAX_TOKENS',terminal:true,retrySafe:true,quotaAvailable:true,attempts:0,ids:['p3','p4']};
eq(R.recovery(retry),{ids:['p3','p4'],forceSingle:true,strategy:'split'},'split failed only');
for(const bad of [{executionUnknown:true},{quotaAvailable:false},{retrySafe:false},{terminal:false},{attempts:1},{code:'QUOTA_DAILY'},{code:'AI_IN_PROGRESS'}])eq(R.recovery({...retry,...bad}),null,'no unsafe retry');
eq(R.thinking(cap,'simple'),null,'no unverified settings');
eq(R.thinking({...cap,thinking:{kind:'thinkingLevel',values:{simple:'low'},allowed:['low']}},'simple'),{thinkingLevel:'low'},'verified level');
eq(R.thinking({...cap,thinking:{kind:'thinkingBudget',values:{hard:256},min:128,max:512}},'hard'),{thinkingBudget:256},'verified budget');
eq(R.thinking({...cap,thinking:{kind:'thinkingBudget',values:{simple:0},min:128,max:512}},'simple'),null,'unsupported zero');
ok(html.includes("directGasDigital=directGemini&&mode==='gas'&&detectedRoute==='text'"),'digital gas no redundant render');
ok(html.includes('directGasDigital?2000:extractedText.length>1000?1800:1600'),'same prior vision dimensions');

const {patch}=require('../tools/patch-v55.3-diagnostics.cjs');
const fixture=`
function preflightV556DirectGasReadOnly(){return {}}
var config={gasDirect:'gas-public-v1',release:'v55.2.6-direct-gemini-import'};
function ai542Error_(code,extra){return Object.assign({status:'error',code},extra||{})}
function v555RejectKind_(){return 'INVALID_ARGUMENT'}
function providerResult(reason,code,candidate,body,documentClass) {
 var result,txt='{}',model='gemini-fixture';
 do {
            result = reason ? ai542Error_(reason, code === 400 ? {providerHttpStatus:400, providerReject:v555RejectKind_(body), retrySafe:false} : null) : { status: 'success', text: txt, model: model, finishReason: 'STOP' };
            break;
 }while(false);
 return result;
}`;
const patched=patch(fixture),provider=new Function(patched+';return providerResult')();
for(const [finish,reason,want] of [['MAX_TOKENS','INCOMPLETE_RESPONSE','MAX_TOKENS'],['SAFETY','INCOMPLETE_RESPONSE','SAFETY_BLOCK'],[null,'CONTENT_BLOCKED','SAFETY_BLOCK'],['OTHER','INCOMPLETE_RESPONSE','INCOMPLETE_RESPONSE'],['STOP','INVALID_DOCUMENT_SCHEMA','INVALID_DOCUMENT_SCHEMA']]){
 const v=provider(reason,200,finish?{finishReason:finish}:null,{usageMetadata:{promptTokenCount:200,candidatesTokenCount:0,thoughtsTokenCount:-1,secret:'drop'}},'PUBLIC_PRICES');
 eq(v.code,want,'definitive provider outcome');
 eq(v.usageMetadata,{promptTokenCount:200,candidatesTokenCount:0,thoughtsTokenCount:null,totalTokenCount:null,cachedContentTokenCount:null},'safe metadata only');
 if(want==='MAX_TOKENS'||want==='SAFETY_BLOCK')eq(v.retrySafe,false,'no uncontrolled retry');
}
eq(provider('AI_RESULT_UNKNOWN',503,null,null,'PUBLIC_PRICES').code,'AI_RESULT_UNKNOWN','ambiguous stays unknown');
assert.throws(()=>patch(patched),/ALREADY_PATCHED/);checks++;
assert.throws(()=>patch('old source'),/INPUT_MUST_BE/);checks++;

async function integration(){
 const prepA=html.indexOf('    async function preparePriceOcrFile('),prepB=html.indexOf('    function getFull81PriceCatalog()',prepA);
 const prepSource=html.slice(prepA,prepB);
 for(const count of [4,5]){
  let renders=[],destroyed=0,cleaned=0,t=0;
  const pdf={numPages:count,getPage:async n=>({rotate:0,getTextContent:async()=>({items:[]}),getOperatorList:async()=>({fnArray:[],argsArray:[]}),cleanup:()=>cleaned++}),destroy:async()=>destroyed++};
  const w={pdfjsLib:{OPS:{paintImage:1},getDocument:()=>({promise:Promise.resolve(pdf)})}};
  const prepare=new Function('window','performance','OcrP2','ocrFileDigest542','renderOcrPdfPage542','moitOcrMetric542','moitOcrMemory542','getFull81PriceCatalog','setTimeout',prepSource+';return preparePriceOcrFile')(w,{now:()=>++t},{rowsFromItems:()=>[[{s:'row'}]],local:()=>null,route:()=> 'text'},async()=> 'hash',async(p,max,quality)=>{renders.push([max,quality]);return {dataUrl:'data:image/jpeg;base64,AAAA',renderMs:1,compressMs:1}},()=>{},()=>null,()=>[],fn=>fn());
  const result=await prepare({type:'application/pdf',name:'mock.pdf',size:100,arrayBuffer:async()=>new ArrayBuffer(100)},'prep','gas',true);
  eq(result.length,count,'all PDF pages retained');
  eq(renders.length,count,'one preparatory render per page');
  eq(result.every(p=>p.lazyReview===(count>4)),true,'bounded eager render');
  eq(result.every(p=>count>4?p.base64===null:p.base64==='AAAA'),true,'no unnecessary reread on short direct-gas PDF');
  eq(renders.every(([dim,q])=>count>4?dim===720&&q===.78:dim===2000&&q===.9),true,'same previous image quality');
  eq(destroyed,1,'PDF released');eq(cleaned,count,'page resources released');
 }
 const postA=html.indexOf('    async function moitOcrPost542('),postB=html.indexOf('    async function moitOcrBatches542(',postA);
 const postSource=html.slice(postA,postB);
 for(const [raw,valid] of [['{"items":[],"fx":{}}',true],['prefix {"items":[],"fx":{}}',false],['{"items":[',false]]){
  let runs=0;
  const post=new Function('MoitAi547','moitDirSession','ai547Client','extractJsonFromGeminiText','moitOcrError542','moitOcrMetric542',postSource+';return moitOcrPost542')({},()=> 'session',()=>({run:async()=>{runs++;return {text:raw}}}),()=>{throw Error('legacy parser must not run')},(code,msg)=>Object.assign(Error(msg),{code}),()=>{});
  const req=post('mock',{ocrWorkflowVersion:'v55.2.4',ocrPrivacyConfirmed:true},{directorate:'mock',jobId:'j',pageId:'p',current:()=>true});
  if(valid)eq(await req,{items:[],fx:{}},'strict valid document JSON');
  else{await assert.rejects(req,e=>e.code==='MALFORMED_JSON');checks++;}
  eq(runs,1,'no extra generation for parsing');
 }
 console.log('v55.3 phase 2: '+checks+' checks passed; mock plans only, no live provider calls');
}
integration().catch(e=>{console.error(e);process.exitCode=1});
