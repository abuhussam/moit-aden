'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const h=fs.readFileSync('index.html','utf8'),source=fs.readFileSync('ai-client-v54.7.js','utf8'),patchSource=fs.readFileSync('tools/patch-v55.3-text-batch.cjs','utf8');
const box={};new Function('globalThis',source)(box);const AI=box.MoitAi547,R=AI.MoitDocumentTurboRouter;
let n=0;const eq=(a,b,k)=>{assert.deepEqual(a,b,k);n++},ok=(v,k)=>{assert.ok(v,k);n++};
const seg=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+a.length);assert(i>=0&&j>i);return h.slice(i,j)};
const P=new Function(seg('    const MoitGeminiPromptEngine=','    const MoitAdaptive55=')+';return MoitGeminiPromptEngine')();
const adaptive=new Function(seg('    const MoitAdaptive55=','    // END V55_ADAPTIVE_RETRY')+';return MoitAdaptive55')();
const E=new Function('MoitAi547','MoitAdaptive55','moitUUID','moitOcrError542','ocrFileDigest542','btoa',seg('    function parseNumStrict(','    function parseNum(val)')+seg('    const OcrP2 = (() => {','    function promptPage542')+';return OcrP2')(AI,adaptive,()=> 'fixture',(code,msg)=>Object.assign(Error(msg||code),{code}),async()=> 'a'.repeat(64),binary=>Buffer.from(binary,'binary').toString('base64'));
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

 // Grid analysis must be deterministic, nonmutating and conservative.
 const vision=AI.MoitAdaptiveVisionEngine,w=600,h=800,rgba=new Uint8ClampedArray(w*h*4);rgba.fill(255);
 const draw=(y)=>{for(let dy=0;dy<5;dy++)for(let x=0;x<w;x++){const k=((y+dy)*w+x)*4;rgba[k]=rgba[k+1]=rgba[k+2]=0;}};
 for(let y=80;y<=710;y+=45)draw(y);
 const original=rgba.slice(),stats=vision.inspect(rgba,w,h);
 eq(stats.gridConfidence,true,'clear regular table grid');ok(stats.rowEstimate>=14,'conservative estimated rows');eq(rgba.every((v,i)=>v===original[i]),true,'source pixels unchanged');

 const skewed=angle=>{const pixels=new Uint8ClampedArray(w*h*4);pixels.fill(255);const slope=Math.tan(angle*Math.PI/180);for(let y=80;y<=710;y+=45)for(let x=0;x<w;x++)for(let d=0;d<5;d++){const yy=Math.round(y+slope*(x-w/2))+d,k=(yy*w+x)*4;pixels[k]=pixels[k+1]=pixels[k+2]=0;}return pixels;};
 for(const angle of [1.5,-1.75]){const pixels=skewed(angle),before=pixels.slice();eq(vision.recommendRecovery(pixels,w,h).correctionDegrees,-angle,'bounded skew correction');eq(pixels.every((v,i)=>v===before[i]),true,'skew assessment never mutates original');}
 eq(vision.recommendRecovery(skewed(0),w,h).correctionDegrees,0,'straight table unchanged');
 eq(vision.recommendRecovery(skewed(5),w,h).correctionDegrees,0,'uncertain large skew unchanged');
 const faded=new Uint8ClampedArray(w*h*4);for(let k=0;k<faded.length;k+=4){faded[k]=faded[k+1]=faded[k+2]=(k/4)%20<4?120:190;faded[k+3]=255;}
 eq(vision.recommendRecovery(faded,w,h).contrastGain,1.3,'bounded faded scan gain');
 const empty=new Uint8ClampedArray(w*h*4);empty.fill(255);eq(vision.inspect(empty,w,h).rowEstimate,null,'blank image is uncertain, not noData');
 const dark=new Uint8ClampedArray(w*h*4);eq(vision.inspect(dark,w,h).gridConfidence,false,'dark/uncertain image fallback');
 const scanCap={...cap,visionBatch:true,maxWireBytes:4*1024*1024};
 const scan=()=>E.create([1,2,3,4].map(i=>({...page(i),hasRaster:true,textRows:[],extractedText:'',visionStats:stats,base64:'AAAA'})),JSON.stringify(['url','المعلا','session','2026-12-04']),'prices');
 j=scan();wire=[];singles=[];await E.run(j,options(j,send,{cap:scanCap,prompt,send:async(p,id)=>{
  wire.push(id);eq(p.action,'gemini_vision','vision transport');eq(p.files.length,2,'bounded vision batch');const m=JSON.parse(p.prompt.split('\n=== صفحات مصورة V553_BATCH ===\n')[1]);eq(m.length,2,'image manifest');return {pages:m.map(x=>({pageId:x.pageId,state:'complete',result:result(x.pageId)}))};
 }}));eq(wire,['batch-1-2','batch-3-4'],'two vision batches');eq(singles.length,0,'no repeated vision');eq(E.summary(j).complete,4,'all scanned pages retained');
 j=scan();singles=[];wire=[];await E.run(j,options(j,send,{...batch,cap}));eq(singles.length,4,'vision disabled means legacy singleton');

 // Native PDF: original bytes only, no partial-file replay, no reduction of quota estimate.
 const rawPdf=Buffer.from('%PDF-1.4\n% synthetic transport-only fixture\n%%EOF\n'),file={size:rawPdf.length,arrayBuffer:async()=>rawPdf.buffer.slice(rawPdf.byteOffset,rawPdf.byteOffset+rawPdf.byteLength)};
 const nativeCap={...scanCap,nativePdf:true};
 const native=()=>E.create([1,2,3,4].map(i=>({...page(i),hasRaster:true,textRows:[],extractedText:'',sourcePageCount:4,originalFile:file,visionStats:{...stats,rowEstimate:10},base64:'AAAA'})),JSON.stringify(['url','المعلا','session','2026-12-04']),'prices');
 j=native();wire=[];singles=[];await E.run(j,options(j,send,{cap:nativeCap,prompt,send:async(p,id)=>{
   wire.push(id);eq(p.ocrBatchKind,'native-pdf','native route selected');eq(p.files.length,1,'original file exactly once');eq(p.files[0].mimeType,'application/pdf','PDF mime');eq(p.files[0].base64,rawPdf.toString('base64'),'original bytes unchanged');const m=JSON.parse(p.prompt.split('\n=== صفحات PDF أصلية V553_BATCH ===\n')[1]);eq(m.map(x=>x.pageNumber),[1,2,3,4],'ordered source page numbers');return {pages:m.filter(x=>x.pageId!=='page-3').map(x=>({pageId:x.pageId,state:'complete',result:result(x.pageId)}))};
 }}));eq(wire.length,1,'one original document request');eq(E.summary(j).complete,3,'three preserved from native PDF');await E.run(j,options(j,send,{cap:nativeCap,prompt,send:async()=>{throw Error('NATIVE_REPLAY_FORBIDDEN')}}));eq(singles,['page-3'],'partial native result recovered via single page only');
 const sourceMeta=[1,2].map(i=>({id:'page-'+i,sourcePageNumber:i,sourcePageCount:2,scope:'fixture',fileHash:'a'.repeat(64),mode:'prices',state:'queued',fromPdf:true,rotated:false,hasRaster:true,publicSource:true,visionVerified:true,rows:10,text:''}));
 eq(R.nativePdfPlan(sourceMeta,prompt,{...nativeCap,nativePdf:false},rawPdf.length),null,'native disabled by default');
 for(const change of [{executionUnknown:true},{dailyBlocked:true}])eq(R.nativePdfPlan([sourceMeta[0],{...sourceMeta[1],...change}],prompt,nativeCap,rawPdf.length),null,'native refuses ambiguous or quota-blocked page');
 const rpage={...page(1),hasRaster:true,base64:'AAAA',originalFile:file};
 const rjob=E.create([rpage],JSON.stringify(['url','المعلا','session','2026-12-04']),'prices');
 await E.run(rjob,options(rjob,async()=>{throw Object.assign(Error('incomplete'),{code:'MAX_TOKENS'})},null));
 eq(rjob.pages[0].recoveryQuality,true,'terminal truncation uses high-quality retry');
 eq(rjob.pages[0].force,true,'retry remains single page');
 const prep=seg('    function parseNumStrict(','    function parseNum(val)')+seg('    const OcrP2 = (() => {','    function promptPage542');
 const RE=new Function('MoitAi547','MoitAdaptive55','moitUUID','moitOcrError542','ensureOcrRecoveryImage553',prep+';return OcrP2')(AI,adaptive,()=> 'r',(code,msg)=>Object.assign(Error(msg||code),{code}),async f=>{eq(f.originalFile,file,'recovery uses original file');return 'data:image/jpeg;base64,RECO';});
 const recoveryPayload=await RE.payload(rjob.pages[0],prompt,'prices');eq(recoveryPayload.action,'gemini_vision','retry visual');eq(recoveryPayload.imageBase64,'RECO','never reuses compressed preview');

 eq(R.nativePdfPlan(sourceMeta,prompt,nativeCap,2*1024*1024),null,'large PDF uses safer alternate route');
 eq(R.nativePdfPlan(sourceMeta,prompt,{...nativeCap,maxInputTokens:8192},rawPdf.length),null,'quota estimate never bypassed');
 eq(R.nativePdfPlan(sourceMeta.map((p,i)=>({...p,state:i?'queued':'done'})),prompt,nativeCap,rawPdf.length),null,'no whole document replay');
 eq(R.nativePdfPlan(sourceMeta.map((p,i)=>({...p,sourcePageNumber:i+2})),prompt,nativeCap,rawPdf.length),null,'no missing first source page');
 const nativePayload=R.nativePdfPayload(sourceMeta,prompt,nativeCap,rawPdf.length,rawPdf.toString('base64'));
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
 const group=[1,2].map(i=>({id:'page-'+i,scope:'fixture',fileHash:'a'.repeat(64),state:'queued',publicSource:true,fromPdf:true,hasRaster:false,rotated:false,coordinateRowsVerified:true,mode:'prices',rows:2,text:'[x=600] اسم الصنف | [x=400] الوزن | [x=100] السعر الحالي\n[x=600] قمح | [x=400] 50 كجم | [x=100] 37000'}));
 const payload=R.priceBatchPayload(group,prompt,cap),pages=B.manifest(payload.prompt);eq(pages.map(p=>p.pageId),['page-1','page-2'],'client/server manifest contract');
 eq(B.manifest(payload.prompt.replace('"rows":2','"rows":1')),null,'manifest row count mismatch');
 for(const change of [{scope:'other'},{fileHash:'b'.repeat(64)},{id:'page-1'},{state:'done'},{state:'active'},{executionUnknown:true},{dailyBlocked:true}]){
   assert.throws(()=>R.priceBatchPayload([group[0],{...group[1],...change}],prompt,cap),/INVALID_BATCH_PAGES/);checks++;
 }
 const good={pageId:'page-1',state:'complete',result:result('page-1')};
 eq(B.normalize({pages:[good]},pages,'المعلا').pages[1],{pageId:'page-2',state:'incomplete',result:null},'server missing page explicit');
 eq(B.normalize({pages:[good,good]},pages,'المعلا'),null,'duplicate result rejected');
 eq(B.normalize({pages:[{...good,pageId:'foreign'}]},pages,'المعلا'),null,'foreign page rejected');
 policy.visionBatch=true;policy.maxWireBytes=4*1024*1024;eq(B.cap('المعلا').visionBatch,true,'explicit vision policy');
 const scans=group.map(p=>({...p,hasRaster:true,coordinateRowsVerified:false,visionVerified:true,base64:'AAAA',mime:'image/jpeg',rows:stats.rowEstimate}));
 const scanPayload=R.priceBatchPayload(scans,prompt,scanCap),scanPages=B.manifest(scanPayload.prompt,true);
 eq(scanPages.map(p=>p.pageId),['page-1','page-2'],'vision wire manifest');
 eq(B.manifest(scanPayload.prompt,false),null,'vision never accepted as text');
 eq(B.manifest(scanPayload.prompt.replace('"pageId":"page-2"','"pageId":"page-1"'),true),null,'duplicate vision page refused');

 eq(B.cap('المعلا').nativePdf,false,'native not advertised until verified');
 policy.nativePdfVerified=true;eq(B.cap('المعلا').nativePdf,true,'explicit native policy');
 eq(B.manifest(nativePayload.prompt,true,true).map(x=>x.pageNumber),[1,2],'native server manifest');
 eq(B.manifest(nativePayload.prompt,true,false),null,'native cannot enter image route');
 eq(B.manifest(nativePayload.prompt.replace('"pageNumber":2','"pageNumber":3'),true,true),null,'noncontiguous native manifest rejected');
 policy.thinking={verified:false,kind:'thinkingLevel',allowed:['low','medium','high'],values:{simple:'low',balanced:'medium',hard:'high'},reserveTokens:1024};
 eq(B.cap('المعلا').thinking,null,'unverified thinking omitted');
 policy.thinking.verified=true;eq(B.cap('المعلا').thinking.values.simple,'low','verified thinking policy');
 policy.thinking.values.hard='unsupported';eq(B.cap('المعلا').thinking,null,'unsupported setting omitted');
 policy.schemaMode='PROVIDER_JSON_SCHEMA';eq(B.cap('المعلا'),null,'provider schema requires separate verification');
 policy.providerSchemaVerified=true;eq(B.cap('المعلا').structuredOutput,true,'explicit verified schema only');
 const L=new Function(seg('    function moitOcrLatencySummary553(','    window.MoitOcrPerf =')+';return moitOcrLatencySummary553')();
 const samples=Array.from({length:20},(_,i)=>({kind:'job',code:'SUCCESS',mode:'prices',at:1000+i,elapsedMs:100*(i+1)}));
 eq(L(samples.slice(0,19),'prices').p95,null,'insufficient sample');eq(L(samples,'prices').p50,1000,'nearest-rank P50');eq(L(samples,'prices').p95,1900,'nearest-rank P95');
 eq(L([...samples,{kind:'job',code:'PARTIAL',mode:'prices',at:1021,elapsedMs:999999}],'prices').sampleCount,20,'partial job excluded');
 eq(L(samples,'gas').sampleCount,0,'separate document populations');

 // Full transformer compiles against a minimal fixture containing the original dispatcher anchors.
 const backendFixture = String.raw`
function v552PublicRouteClass_(d, s, parts) {
 var text=parts[0].text,kind='PUBLIC_PRICES';
 if (d.action === 'gemini_vision') {
        if (parts.length !== 2 || !/^image\/(jpeg|png|webp)$/.test(parts[1].inline_data.mime_type)) return null;
 }
 return kind;
}
function v552DocumentSchema_(kind) {return {type:'object'};}
function gemini_(d,s,parts) {
 var documentClass,vision=d.action==='gemini_vision',prompt=d.prompt,estimated=1000,json=true,model='gemini-fixture',result,attempt=0,replay=null;
 if(true){
        documentClass = v552RequireApprovedVision_(d, s, parts);
 }
 var hash=computePayloadHash_(true ? {action:d.action,parts:parts,json:json,dataClass: d.aiDataClass } : { action: d.action, parts: parts, json: json });
 if(replay){
 if (!v552DocumentResultOK_(JSON.parse(replay.text), documentClass, s.dir)) return null;
 }
 do {
            var cfg = { temperature: json ? 0.1 : 0.2, maxOutputTokens: 8192 };
            var providerParts=parts;
            var t = Date.now(), res, code, body;
            attempt++;
            var reason='',parsed={},txt='';
            if (documentClass && !v552DocumentResultOK_(parsed, documentClass, s.dir))
                                reason = 'INVALID_DOCUMENT_SCHEMA';
 }while(false);
 return {cfg,providerParts};
}
function dispatch(a,d){if (a === 'ai_capabilities_v547') {
        auth_(d);
 return {gasDirect:'gas-public-v1'};}}
function preflightV553TurboCoreReadOnly(){var out={};out.batchEnabled = false; out.adaptiveModelSettings = false; return out;}
`;
 const patchModule=new Function('module','require',patchSource+';return module.exports.patch')({exports:{}},{});
 const fullPatched=patchModule(backendFixture);ok(fullPatched.includes("cfg.responseJsonSchema=v553BatchSchema_()"),'transformer structured config installed');ok(fullPatched.includes("PAGE_ID: "), 'server image labels installed');
 ok(fullPatched.includes("batchContract:'moit-v553-batch-1'"),'batch identity in hash');
 console.log('v55.3 integrated batch acceptance: '+n+' checks passed; intercepted transport only; no Gemini calls');
}
main().catch(e=>{console.error(e);process.exitCode=1});
