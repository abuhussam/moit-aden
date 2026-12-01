// Tests actual legacy OCR transport with virtual time and synthetic replies; no API calls.
const fs=require('node:fs'),path=require('node:path');
function admissionAcceptance(html){
 const checks=[],ok=(v,k)=>{if(!v)throw Error('FAIL '+k);checks.push(k)};
 const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);if(i<0||j<0)throw Error(a);return html.slice(i,j)};
 const adaptive=new Function(slice("    const MoitAdaptive55=(()=>{","    // END V55_ADAPTIVE_RETRY")+";return MoitAdaptive55")();
 const transport=slice("    async function moitOcrPost542(","    async function moitOcrBatches542(");
 const base={schedulerVersion:'v54.2-p1',aiRequestId:'AI-fixed',aiJobId:'job',aiPageId:'page',status:'error',code:'AI_QUEUE_BUSY',retrySafe:true};
 async function run(replies,{timeout=65000,cancelAfterWait=false}={}){
  let now=0,active=true,calls=[],waits=[],metrics=[],capacity=[],timers=new Map(),seq=0;
  const fn=new Function('fetch','performance','TextEncoder','AbortController','setTimeout','clearTimeout','moitUUID','moitOcrError542','moitOcrMetric542','extractJsonFromGeminiText','MoitAdaptive55',transport+';return moitOcrPost542')(
   async(u,init)=>{calls.push(JSON.parse(init.body));const reply=replies.shift();if(!reply)throw Error('unexpected call');return {ok:true,text:async()=>JSON.stringify(reply)}},
   {now:()=>now},class{encode(s){return{byteLength:s.length}}},class{constructor(){this.signal={}}abort(){}},
   (f,ms)=>{const id=++seq;timers.set(id,true);if(!String(f).includes('ctrl.abort'))Promise.resolve().then(()=>{if(timers.has(id)){timers.delete(id);waits.push(ms);now+=ms;if(cancelAfterWait)active=false;f()}});return id},
   id=>timers.delete(id),()=> 'fixed',(code,message)=>Object.assign(Error(message),{code}),m=>metrics.push(m),JSON.parse,adaptive);
  let error=null,result=null;
  try{result=await fn('test',{action:'gemini_vision',imageBase64:'synthetic'},{directorate:'test',jobId:'job',pageId:'page',current:()=>active,onCapacity:n=>capacity.push(n)},timeout)}catch(e){error=e}
  return {calls,waits,metrics,capacity,error,result};
 }
 const success={...base,status:'success',text:'{"ok":true}',ocrQuotaVerified:true,ocrWorkerLimit:2};
 return (async()=>{
 let r=await run([{...base,retryAfterMs:18000},success]);ok(r.waits.join()==='18000'&&r.result?.ok===true,'honor 18s cooldown');ok(r.calls.length===2&&r.calls.every(c=>c.aiRequestId==='AI-fixed'&&c.aiJobId==='job'&&c.aiPageId==='page'),'poll identity unchanged');
 r=await run([{...base,retryAfterMs:90000}]);ok(r.calls.length===1&&!r.waits.length&&r.error?.autoRetryMs===90000,'long cooldown deferred without early polling');
 r=await run([{...base,retryAfterMs:120001}]);ok(r.calls.length===1&&!r.waits.length&&r.error?.autoRetryMs==null,'very long cooldown not automatically replayed');
 for(const hint of [-1,'18000',{},null]){r=await run([{...base,retryAfterMs:hint},...(hint===null?[success]:[])]);ok(hint===null?r.waits[0]===1500&&r.result?.ok:r.calls.length===1&&r.waits.length===0,'hint '+JSON.stringify(hint));}
 r=await run([{...base,retryAfterMs:2000,retrySafe:false}]);ok(r.calls.length===1&&!r.waits.length&&r.error?.autoRetryMs==null,'unsafe retry refused');
 r=await run([{...base,aiRequestId:'other',retryAfterMs:1000,ocrQuotaVerified:true,ocrWorkerLimit:9}]);ok(r.calls.length===1&&r.error?.code==='REQUEST_MISMATCH'&&!r.capacity.length,'foreign reply cannot set capacity');
 r=await run([{...base,retryAfterMs:2000}],{cancelAfterWait:true});ok(r.calls.length===1&&r.error?.code==='CANCELLED','cancel during wait prevents second send');
 r=await run([{...base,code:'AI_RPD_LIMIT',retryAfterMs:1000}]);ok(r.calls.length===1&&!r.waits.length&&!r.error?.autoRetryMs,'daily cap no replay');
 r=await run([{status:'error',code:'AI_QUEUE_BUSY',retrySafe:true,retryAfterMs:1000}]);ok(r.calls.length===1&&!r.waits.length,'old contract no automatic poll');
 r=await run([{status:'success',text:'{"ok":true}'}]);ok(r.calls.length===1&&r.result?.ok&&!r.capacity.length,'old successful contract preserved');
 r=await run(Array.from({length:7},()=>({...base,retryAfterMs:1000})));ok(r.calls.length===7&&r.waits.length===6,'bounded admission polls');
 return {passed:checks.length,checks};
 })();
}
admissionAcceptance(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
