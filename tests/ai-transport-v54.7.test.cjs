// Conservative transport and report draft regression; no external requests.
const fs=require('node:fs'),path=require('node:path');
function safetyAcceptance(html,ops,shared){
 const checks=[],ok=(v,k)=>{if(!v)throw Error('FAIL '+k);checks.push(k)};
 const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0)throw Error(a);return s.slice(i,j)};
 const makeOcr=(f)=>new Function('fetch','performance','TextEncoder','AbortController','setTimeout','clearTimeout','moitUUID','moitOcrError542','moitOcrMetric542','extractJsonFromGeminiText',slice(html,'    async function moitOcrPost542(','    async function moitOcrBatches542(')+';return moitOcrPost542')(f,{now:()=>0},class{encode(s){return{byteLength:s.length}}},class{constructor(){this.signal={}}abort(){}},()=>1,()=>{},()=> 'req',(code,message)=>Object.assign(Error(message),{code}),()=>{},JSON.parse);
 const call=fn=>fn('https://example.test',{action:'gemini_vision'},{directorate:'صيرة',jobId:'job',pageId:'p1',current:()=>true},65000);
 return (async()=>{
  for(const [name,expected] of [['AbortError','OCR_TIMEOUT'],['TypeError','NETWORK_OR_RESPONSE_ERROR']]){
   let calls=0,e;try{await call(makeOcr(async()=>{calls++;throw Object.assign(Error('network'),{name,...(name==='AbortError'?{code:20}:{})})}))}catch(err){e=err}
   ok(e?.code===expected&&calls===1&&!e.autoRetryMs,'OCR '+name+' never replayed');
  }
  const cancel=makeOcr(async()=>{throw Error('should not call')});let e;try{await cancel('x',{},{current:()=>false})}catch(err){e=err}ok(e?.code==='CANCELLED','OCR original cancellation preserved');
  const makeOps=f=>new Function('fetch','getBakedUrl','AbortController','setTimeout','clearTimeout',slice(ops,'    async function callAppsScriptGemini(','    async function generateGeminiMergedNarrative(')+';return callAppsScriptGemini')(f,()=> 'x',class{constructor(){this.signal={}}abort(){}},()=>1,()=>{});
  for(const [name,expected] of [['AbortError','AI_TIMEOUT_UNKNOWN'],['TypeError','AI_RESPONSE_UNKNOWN']]){
   let calls=0,e;try{await makeOps(async()=>{calls++;throw Object.assign(Error('network'),{name})})({action:'gemini_brief'},25000)}catch(err){e=err}
   ok(e?.code===expected&&e.executionUnknown===true&&calls===1,'ops '+name+' uncertainty');
  }
  let e2;try{await makeOps(async()=>({ok:true,text:async()=>JSON.stringify({status:'error',code:'AI_RPD_LIMIT',error:'quota'})}))({})}catch(err){e2=err}ok(e2?.code==='AI_RPD_LIMIT','ops structured provider error');
  ok(await makeOps(async()=>({ok:true,text:async()=>JSON.stringify({status:'success',text:'valid'})}))({})==='valid','ops legacy success retained');
  async function mergedCase({options=[{code:'x'}],change=false,fail=false}={}){
   let calls=0,local=0,ed={value:'original'},btn={},st={},win={__moitOpsToken:'tok',__OPS_SYNC_META:{}},data={reps:[1],f:'',t:''};
   const doc={getElementById:id=>({btnGenerateGeminiMerged:btn,mergedAiStatusPill:st,mergedNarrativeEditor:ed}[id]||null)};
   const api=new Function('document','window','computeMergedExecutiveData','mergedSnapshotKey','v54AiEnvironment','MoitHybrid','callAppsScriptGemini','generateLocalMergedNarrative','v54MergedGeneratedText','showToast',slice(ops,'    async function generateGeminiMergedNarrative(','    function buildMergedExecutiveDocBody(')+';return generateGeminiMergedNarrative')(doc,win,()=>data,()=> 'snapshot',()=>({}),{execute:()=>({recOptions:options}),verifyAdvice:()=>['verified']},async()=>{calls++;if(change)ed.value='edited';if(fail)throw Error('network');return '{}'},()=>{local++},'original',()=>{});
   await api();return {calls,local,ed,btn,st};
  }
  let x=await mergedCase({options:[]});ok(x.calls===0&&x.local===1&&!x.btn.disabled,'empty options no provider call');
  x=await mergedCase({change:true,fail:true});ok(x.local===0&&x.ed.value==='edited'&&!x.btn.disabled,'stale failure never modifies draft');
  x=await mergedCase({change:true});ok(x.local===0&&x.ed.value==='edited','stale success never modifies draft');
  x=await mergedCase({fail:true});ok(x.calls===1&&x.local===1&&!x.btn.disabled,'current failure keeps local fallback');
  x=await mergedCase();ok(x.calls===1&&x.local===1&&x.ed.value.includes('verified'),'verified recommendation remains');
  const gas=new Function(ops.slice(ops.indexOf('    function opsGasCloudTextAllowed('),ops.indexOf('\n    }',ops.indexOf('    function parseDigitalGasPdfLocally('))+6)+ ';return {opsGasCloudTextAllowed,parseDigitalGasPdfLocally}')();
  ok(!gas.opsGasCloudTextAllowed('رقم ٧٧١٢٣٤٥٦٧')&&!gas.opsGasCloudTextAllowed('رقم ۷۷۱۲۳۴۵۶۷')&&!gas.opsGasCloudTextAllowed('سري للغاية'),'gas private text rejected');
  ok(gas.opsGasCloudTextAllowed('صنف | 400'),'public quantities not classified as private');
  const missing=gas.parseDigitalGasPdfLocally('وكيل تجريبي | 771234567');
  ok(missing.station===''&&missing.rows[0]?.qty===null,'no invented station or quantity');
  const zero=gas.parseDigitalGasPdfLocally('وكيل تجريبي | 0 | موقف');
  ok(zero.rows[0]?.qty===0,'explicit zero preserved');
  const ambiguous=gas.parseDigitalGasPdfLocally('وكيل تجريبي | 100 | 200');
  ok(ambiguous.rows[0]?.qty===null,'ambiguous numeric cells not accepted');
  // Keep the structural fail-closed boundary and exercise the actual registered handler.
  ok(ops.includes('MoitAi547.prepareGasView554(p,')&&ops.includes('if(!navigator.onLine)throw Error(')&&ops.includes('if(!current())return;\n          const dir = cleanDirName(parsed.directorate'), 'gas cloud consent and stale response gates');
  const fileHandler=slice(ops,"document.getElementById('gasOcrFileInput')?.addEventListener('change'","document.getElementById('runGasOcrBtn')?.addEventListener('click'");
  async function selectionCase({changeSession=false,close=false,invalid=false,missing=false,pdf=false}={}){
    let handler,starts=0,resets=0;const win={__moitOpsToken:'session'};const meta={hidden:true},filename={textContent:''},filesize={textContent:''},fileInput={value:'',addEventListener:(event,fn)=>{handler=fn}};
    const allowed=new Function(ops.match(/const gxGasFileAllowed=([^;]+);/)[0]+'return gxGasFileAllowed;')();
    const run={disabled:true,click(){starts++;this.disabled=true}},status={textContent:''};
    const document={getElementById:id=>id==='runGasOcrBtn'?run:id==='gasOcrStatusText'?status:id==='gasOcrFileInput'?fileInput:id==='gxGasFileMeta'?meta:id==='gxGasFileName'?filename:id==='gxGasFileSize'?filesize:null};
    const ocrModal={classList:{contains:()=>close}};
    const prepared=[{id:1,base64:'A',text:'',route:'vision',mime:'image/jpeg'},{id:2,base64:'B',text:'',route:'vision',mime:'image/jpeg'}];
    const finish=()=>{if(changeSession)win.__moitOpsToken='other';if(invalid)throw Error('bad source');};
    if(pdf)win.pdfjsLib={getDocument:()=>({promise:Promise.resolve({numPages:2})})};
    const params={document,window:win,ocrModal,gxGasFileAllowed:allowed,gasFileInput:fileInput,gxGasReject:()=>{status.textContent='invalid file'},gxGasProgressState:()=>{},MoitAi547:{startPreparedDocument56:shared.startPreparedDocument56,prepareGasPdf:async()=>{finish();return prepared}},compressImageForOcr:async()=>{finish();return {base64:'A',dataUrl:'data:image/jpeg;base64,A',mimeType:'image/jpeg'}},moitUUID:()=>'fixture',showToast:()=>{},explainOpsErrorSmart:e=>e.message,onReset:()=>{resets++;run.disabled=true;}};
    const getPages=new Function(...Object.keys(params),"let gasOcrGeneration=0,gasOcrJobId='',gasOcrPages=[],_gasOcrCompressedB64='',_gasOcrMimeType='';const resetGasOcrSource=()=>{gasOcrGeneration++;gasOcrPages=[];onReset();};"+fileHandler+";return ()=>gasOcrPages;")(...Object.values(params));
    await handler({target:{files:missing?[]:[{name:pdf?'test.pdf':'test.jpg',type:pdf?'application/pdf':'image/jpeg',size:128,arrayBuffer:async()=>new ArrayBuffer(1)}]}});
    return {starts,resets,count:getPages().length,disabled:run.disabled,status:status.textContent};
  }
  let sc=await selectionCase();ok(sc.starts===1&&sc.count===1&&sc.disabled,'actual selected public image begins once');
  sc=await selectionCase({pdf:true});ok(sc.starts===1&&sc.count===2,'actual PDF selection starts only after all pages are prepared');
  sc=await selectionCase({changeSession:true});ok(sc.starts===0,'selection cannot auto-start across a session change');
  sc=await selectionCase({close:true});ok(sc.starts===0,'closed modal cannot auto-start');
  sc=await selectionCase({invalid:true});ok(sc.starts===0&&sc.count===0&&sc.disabled&&sc.resets===2,'invalid preparation clears source without dispatch');
  sc=await selectionCase({missing:true});ok(sc.starts===0&&sc.resets===0,'empty file selection does not dispatch');
  ok(html.includes("MoitAi547.startPreparedDocument56(runBtn,()=>preparingGeneration===ocrGeneration")&&html.includes("MoitAi547.startPreparedDocument56(runBtn,()=>preparingGeneration===gasOcrGeneration")&&html.includes("if(runBtn.disabled||gasAuthPending)return;"),'both district file handlers connect guarded auto-start');
  const gasHandler=slice(ops,"document.getElementById('runGasOcrBtn')?.addEventListener('click', async () => {","document.getElementById('commitGasOcrBtn')?.addEventListener");
  async function gasCase({consent=true,text='كشف عام | 100',late=false,local=null,online=true,blocked=false,gasMode='redacted',partial=false,recoverLate=false,neverReady=false}={}){
    let handler,calls=0,confirmations=0,rendered=0,capabilities=0,preparations=0,statusCalls=0;
    const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,{disabled:false,value:'',textContent:'',classList:{add(){},remove(){}},addEventListener:(event,fn)=>{if(id==='runGasOcrBtn'&&event==='click')handler=fn}});return nodes.get(id)};
    const win={__moitOpsToken:'session'},pg={id:1,text,route:'text',base64:'ORIGINAL',mime:'image/jpeg',result:null,blocked};
    const result={directorate:'المعلا',visitDate:'2026-12-04',station:'جعولة',rows:[{agent:'منشأة تجريبية',loc:'عنوان تجريبي',phone:gasMode==='direct'?'770000001':null,qty:100,status:'صرف طبيعي'}]};
    const progress=[];const params={document:{getElementById:node},gxGasProgressState:(...args)=>progress.push(args),window:win,navigator:{onLine:online},confirm:()=>{confirmations++;return consent},gasOcrPages:partial?[{...pg,id:1,result,directGas5533:gasMode==='direct'},{...pg,id:2,result:null}]:[pg],gasOcrGeneration:1,gasOcrJobId:'job',gasOcrDeclaredTotal554:null,_gasOcrExtractedRows:[],opsGasCloudTextAllowed:gas.opsGasCloudTextAllowed,parseDigitalGasPdfLocally:gas.parseDigitalGasPdfLocally,
      MoitAi547:{prepareGasView554:async p=>{preparations++;if(p.text.includes('رقم'))throw Error('redaction cancelled');p._gasSafe554={imageBase64:'SAFE',mimeType:'image/png',ocrRedactionVersion:'gas-allowlist-v1'};return p._gasSafe554},gasIdentity554:()=>({agent:'منشأة تجريبية'}),gasDirectIdentity556:r=>({agent:r.agent,loc:r.loc,phone:r.phone}),gasPrintedTotalsMatch56:shared.gasPrintedTotalsMatch56,gasReviewSnapshot56:shared.gasReviewSnapshot56,localGasPage:()=>local,pages:async(ps,work,current)=>{for(const p of ps)if(current())await work(p)},mergeGasPages:shared.mergeGasPages},
      ai547Client:()=>({gasImportMode:async()=>{capabilities++;return gasMode},recover:async(receipt,opt)=>{if(receipt.requestId!=='fixture' || opt.session!=='session'||opt.scope!=='ADMIN'||!opt.current())throw Error('wrong recovery');statusCalls++;return neverReady?{state:'RUNNING',result:null}:{state:'COMPLETED',result:{text:JSON.stringify(result)}}}}),getBakedUrl:()=>'mock',renderGasApprovalRequests:()=>{},callAppsScriptGemini:async payload=>{if(payload.ocrDocumentClass!=='PUBLIC_GAS'||(gasMode==='direct'?payload.imageBase64!=='ORIGINAL'||payload.ocrGasRoute!=='gas-public-v1'||payload.ocrPublicSource!==true:payload.imageBase64!=='SAFE'||payload.ocrRedactionVersion!=='gas-allowlist-v1'))throw Error('incorrect gas route');calls++;if(recoverLate)throw Object.assign(Error('late fixture'),{code:'AI_RESULT_UNKNOWN',executionUnknown:true,recoveryReceipt:{requestId:'fixture'}});if(partial)throw Object.assign(Error('quota fixture'),{code:'QUOTA_DAILY'});if(late)win.__moitOpsToken='changed';return JSON.stringify(result)},cleanDirName:v=>v,ADEN_8_DIRS:['المعلا'],cleanIsoDate:v=>v,getAllOpsGasAgentsFlat:()=>[],normalizeFirmKey:v=>v,toNumStrict:v=>({ok:true,value:v}),renderGasOcrEditableTable:()=>{rendered++},showToast:()=>{},explainOpsErrorSmart:e=>e.message};
    const getRows=new Function(...Object.keys(params),gasHandler+'\nreturn ()=>_gasOcrExtractedRows;')(...Object.values(params));
    if(!handler)throw Error('gas handler missing');await handler();const initiallyBlocked=pg.blocked&&node('commitGasOcrBtn').disabled;if(recoverLate)await handler();
    return {calls,confirmations,capabilities,preparations,statusCalls,initiallyBlocked,progress,rows:getRows(),rendered,pg,commit:node('commitGasOcrBtn'),run:node('runGasOcrBtn'),dir:node('gasOcrDirSelect')};
  }
  let gc=await gasCase({consent:false});ok(gc.confirmations===0&&gc.calls===1&&gc.capabilities===1&&!gc.commit.disabled,'public gas runs automatically without consent dialog');
  gc=await gasCase({text:'رقم ٧٧١٢٣٤٥٦٧'});ok(gc.calls===0&&gc.capabilities===1&&gc.commit.disabled,'legacy redacted route: cancelled preparation never sends document');
  gc=await gasCase({gasMode:'direct',consent:false});ok(gc.calls===1&&gc.preparations===0&&gc.confirmations===0&&gc.rendered===1&&!gc.commit.disabled&&gc.rows[0]?.phone==='770000001','new direct commercial gas: no crop dialog; source phone retained for review');
  ok(gc.progress.some(x=>x[0]===true&&x[1]===1&&x[2]===1)&&gc.progress.at(-1)[0]===false,'real completed page drives progress; terminal state clears it');
  gc=await gasCase({gasMode:null});ok(gc.calls===0&&gc.preparations===0&&gc.commit.disabled,'unknown server capability prevents document upload');
  gc=await gasCase({late:true});ok(gc.calls===1&&gc.pg.result===null&&gc.rendered===0&&gc.commit.disabled&&gc.dir.value==='','late gas result never applied');
  gc=await gasCase();ok(gc.calls===1&&gc.rendered===1&&!gc.commit.disabled&&gc.dir.value==='المعلا','consented public gas reaches reviewed results');
  gc=await gasCase({partial:true,gasMode:'direct'});ok(gc.calls===1&&gc.rendered===1&&gc.rows.length===1&&gc.commit.disabled,'actual gas handler renders completed page and refuses partial approval');
  gc=await gasCase({recoverLate:true,gasMode:'direct'});ok(gc.initiallyBlocked&&gc.calls===1&&gc.statusCalls===1&&gc.rows.length===1&&!gc.commit.disabled&&!gc.pg.blocked,'actual handler retrieves delayed gas result on second click without regenerating');
  gc=await gasCase({recoverLate:true,neverReady:true,gasMode:'direct'});ok(gc.initiallyBlocked&&gc.calls===1&&gc.statusCalls===1&&gc.rows.length===0&&gc.commit.disabled&&gc.pg.blocked,'running recovery never approves or regenerates');
  gc=await gasCase({blocked:true});ok(gc.calls===0&&gc.commit.disabled,'unknown prior gas outcome not replayed');
  gc=await gasCase({online:false,local:{rows:[{agent:'منشأة',qty:0,status:'موقف'}]}});ok(gc.confirmations===0&&gc.calls===0&&gc.rendered===0&&gc.commit.disabled,'offline gas remains pending without local substitute');
  ok(ops.includes("if(generation!==gasOcrGeneration)return;\n            gasOcrPages=prepared;")&&ops.includes("resetGasOcrSource();\n          document.getElementById('gasOcrStatusText')"),'gas failed preparation clears previous payload');
  for(const h of [html,ops])for(const m of h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);ok(true,'inline scripts compile');
  return {passed:checks.length,checks};
 })();
}
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const sandbox={};new Function('globalThis',read('ai-client-v54.7.js'))(sandbox);
safetyAcceptance(read('index.html'),read('ops.html'),sandbox.MoitAi547).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
