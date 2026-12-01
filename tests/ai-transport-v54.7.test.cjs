// Conservative transport and report draft regression; no external requests.
const fs=require('node:fs'),path=require('node:path');
function safetyAcceptance(html,ops){
 const checks=[],ok=(v,k)=>{if(!v)throw Error('FAIL '+k);checks.push(k)};
 const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0)throw Error(a);return s.slice(i,j)};
 const makeOcr=(f)=>new Function('fetch','performance','TextEncoder','AbortController','setTimeout','clearTimeout','moitUUID','moitOcrError542','moitOcrMetric542','extractJsonFromGeminiText',slice(html,'    async function moitOcrPost542(','    async function moitOcrBatches542(')+';return moitOcrPost542')(f,{now:()=>0},class{encode(s){return{byteLength:s.length}}},class{constructor(){this.signal={}}abort(){}},()=>1,()=>{},()=> 'req',(code,message)=>Object.assign(Error(message),{code}),()=>{},JSON.parse);
 const call=fn=>fn('https://example.test',{action:'gemini_vision'},{directorate:'صيرة',jobId:'job',pageId:'p1',current:()=>true},65000);
 return (async()=>{
  for(const [name,expected] of [['AbortError','OCR_TIMEOUT'],['TypeError','NETWORK_OR_RESPONSE_ERROR']]){
   let calls=0,e;try{await call(makeOcr(async()=>{calls++;throw Object.assign(Error('network'),{name})}))}catch(err){e=err}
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
  for(const h of [html,ops])for(const m of h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);ok(true,'inline scripts compile');
  return {passed:checks.length,checks};
 })();
}
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
safetyAcceptance(read('index.html'),read('ops.html')).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
