'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
async function main(){
const src=fs.readFileSync('ai-client-v54.7.js','utf8'),I=fs.readFileSync('index.html','utf8'),O=fs.readFileSync('ops.html','utf8'),box={};new Function('globalThis',src)(box);const ai=box.MoitAi547;
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
let t=0,calls=[],resolveCap,seq=0,metrics=[];
const client=ai.create({clock:()=>t,uuid:()=>String(++seq),sleep:async n=>{t+=n},post:async d=>{calls.push(d);if(d.action==='ai_capabilities_v547')return new Promise(r=>resolveCap=r);t+=25;return {status:'success',aiRequestId:d.aiRequestId,text:'{}',metrics:{geminiMs:12,generationCalls:1},providerCalls:1};}});
const a=client.capabilities('s',()=>true,'dir');t=12000;const b=client.capabilities('s',()=>true,'dir');ok(calls.length===1,'pending capability single flight even past TTL');resolveCap({status:'success',contract:'v54.7',enabled:true});ok(await a&&await b,'shared verified capabilities');t+=5000;ok(await client.capabilities('s',()=>true,'dir')&&calls.length===1,'TTL begins after completion');
const out=await client.run({action:'gemini_brief',prompt:'public'},{session:'s',scope:'dir',current:()=>true,attest:()=>true,legacy:()=>null,onMetrics:m=>metrics.push(m)});ok(out.text==='{}'&&metrics.length===1,'strict metrics recorded');const m=metrics[0];ok(m.route==='strict'&&m.code==='SUCCESS'&&m.roundTripMs===25&&m.networkCalls===1&&m.generationCalls===1&&m.serverMetrics.geminiMs===12,'timings and reported metrics separated');ok(m.ocrCacheHit===null&&m.serverWallMs===null&&!JSON.stringify(m).includes('public'),'missing values and no payload telemetry');
let blocked=ai.create({post:async()=>({status:'success',contract:'v54.7',enabled:true})});let err;try{await blocked.run({action:'gemini_brief'},{session:'s',current:()=>true,legacy:()=>null,attest:()=>false,onMetrics:m=>metrics.push(m)})}catch(e){err=e}ok(err?.code==='PRIVACY_REQUIRED'&&metrics.at(-1).networkCalls===0,'privacy refusal no generation');
const q=O.slice(O.indexOf('    function opsGeminiTelemetry542('),O.indexOf('    function opsGeminiMonitorState542('));const quality=Function(q+'\nreturn opsGeminiTelemetry542')();
const v=quality({completed:24,success:9,failed:15,sampleCount:9,meanMs:63056,p50Ms:100,p95Ms:200,quotaErrors:0});
ok(v.successPct===37.5&&v.failurePct===62.5&&v.quotaPct===0&&v.meanMs===63056,'field fixture ratios');ok(v.p50Ms===null&&v.p95Ms===null&&v.timeoutPct===null&&v.authPct===null,'insufficient samples and missing counters');ok(quality({completed:24,success:9,failed:14}).successPct===null,'inconsistent counters no ratio');ok(quality({completed:0,success:0,failed:0}).successPct===null,'zero denominator unknown');ok(quality({sampleCount:20,p50Ms:100,p95Ms:200}).p50Ms===100&&quality({sampleCount:20,p50Ms:100,p95Ms:200}).p95Ms===null,'P50 threshold');ok(quality({sampleCount:100,p95Ms:200}).p95Ms===200,'P95 threshold');ok(quality({sampleCount:0,meanMs:500}).meanMs===null,'zero samples no mean');
const gg=O.slice(O.indexOf('    function opsGeminiQuotaGauge542('),O.indexOf('    function opsGeminiMonitorState542('));const quota=Function(gg+';return {opsGeminiQuotaGauge542,opsGeminiScheduleState5493}')();
const tokenGauge=quota.opsGeminiQuotaGauge542(3190,250000);ok(tokenGauge.known&&tokenGauge.remaining===246810&&tokenGauge.pct===1.276,'TPM estimated gauge math');
ok(quota.opsGeminiQuotaGauge542(null,250000).known===false&&quota.opsGeminiQuotaGauge542(0,null).known===false,'unknown TPM never treated as zero');
ok(quota.opsGeminiQuotaGauge542(260000,250000).over===10000,'TPM over-cap preserved');
ok(quota.opsGeminiScheduleState5493({schedulerMode:'strict-v54.7',freePolicyReady:false,dailyBlocked:false,blockedUntil:0}).includes('متوقفة'),'strict unverified policy not shown as healthy');
ok(O.includes("local.estimatedReservedTokensLastMinute,limits.tpm,'رمز'")&&O.includes('تقدير الحجز في خادم النظام، وليس عداد Google الفعلي'),'TPM uses reported estimate only, labelled');
const ad=I.slice(I.indexOf('    const MoitAdaptive55=(()=>{'),I.indexOf('    // END V55_ADAPTIVE_RETRY'));const adaptive=Function(ad+';return MoitAdaptive55')();
for(const code of ['AI_RESULT_UNKNOWN','AI_TIMEOUT_UNKNOWN','AI_RESPONSE_UNKNOWN','AI_POLICY_UNVERIFIED','AUTH_REQUIRED','QUOTA_DAILY'])ok(adaptive.plan([{id:'a',state:'failed',code},{id:'b',state:'waiting',code:'AI_QUEUE_BUSY',autoRetryMs:15000}])===null,'unsafe outcome blocks retry '+code);
const start=I.indexOf('    const OcrP2 = (() => {'),end=I.indexOf('    function promptPage542',start),ns=I.indexOf('    function parseNumStrict('),ne=I.indexOf('    function parseNum(val)',ns);
const E=Function('MoitAdaptive55','moitUUID','moitOcrError542',I.slice(ns,ne)+'\n'+I.slice(start,end)+'\nreturn OcrP2')(adaptive,()=> 'fixture',(code,msg)=>Object.assign(Error(msg),{code}));
const page={fromPdf:false,base64:'fixture',mime:'image/jpeg'},job=E.create([page,page,page],'["fixture","dir","session"]','prices');let sends=0;ok(job.workerLimit===1,'single initial worker');
await E.run(job,{catalog:[],current:()=>true,cloud:()=>true,send:async()=>{sends++;throw Object.assign(Error('uncertain'),{code:'AI_RESULT_UNKNOWN'})}});
ok(sends===1&&job.pages[0].state==='failed'&&job.pages[1].state==='waiting'&&job.pages[2].state==='waiting','unknown result stops further dispatch');ok(!E.retryable(job.pages[0].code)&&E.retryable(job.pages[1].code),'uncertain page not replayed; unsent pages preserved');
// v55: one active run per OCR job, not a new provider scheduler.
const drain=async()=>{for(let n=0;n<100;n++)await Promise.resolve();};
for(const count of [8,16,32]){
 const j=E.create([page],'["fixture","dir","session"]','prices');
 const pending=[];let signalDispatch;
 const dispatched=new Promise(resolve=>{signalDispatch=resolve;});
 const opt={catalog:[],current:()=>true,cloud:()=>true,send:()=>new Promise(resolve=>{pending.push(resolve);signalDispatch();})};
 const initial=E.run(j,opt);
 // Native WebCrypto runs outside the JS event loop. A fixed number of
 // setImmediate iterations can finish before its completion on a healthy CPU.
 // Wait for the actual synthetic send, fail on early completion or a bounded
 // deadline; never retry, skip, mock the digest, or weaken the send count.
 let dispatchDeadline;
 try{
   await Promise.race([
     dispatched,
     initial.then(()=>{throw Error('OCR job completed without dispatch '+count+'; state='+j.pages[0].state+'; code='+j.pages[0].code);}),
     new Promise((_,reject)=>{dispatchDeadline=setTimeout(()=>reject(Error('OCR dispatch deadline 5000ms: '+count+'; state='+j.pages[0].state+'; attempts='+j.pages[0].attempts+'; code='+j.pages[0].code)),5000);})
   ]);
 }finally{clearTimeout(dispatchDeadline);}
 ok(pending.length===1,'initial dispatch '+count);
 const duplicates=Array.from({length:count-1},()=>E.run(j,opt));
 await drain();ok(duplicates.every(p=>p===initial)&&pending.length===1,'same OCR job single flight '+count);
 ok(E.resetPage(j,j.pages[0].id)===false,'cannot reset active job '+count);
 pending[0]({items:[],fx:{},noData:true});await Promise.all([initial,...duplicates]);
 ok(j.pages[0].state==='done'&&j.pages[0].attempts===1,'one accepted page result '+count);
 ok(E.resetPage(j,j.pages[0].id),'completed page can be intentionally reset '+count);
 await E.run(j,{...opt,send:async()=>({items:[],fx:{},noData:true})});
 ok(j.pages[0].attempts===2&&j.pages[0].state==='done','explicit subsequent run not blocked '+count);
}
const capJob=E.create([], '[]','prices');
E.setCapacity(capJob,10);ok(capJob.workerLimit===1,'unapproved capacity rejected');
E.setCapacity(capJob,9);ok(capJob.workerLimit===9,'verified capacity upper bound nine');
capJob.adaptiveSerial=true;E.setCapacity(capJob,5);ok(capJob.workerLimit===1,'serial downgrade remains authoritative');
E.clear();for(let i=0;i<64;i++)E.cachePut('v55-'+i,{v:i});
const cached=E.cacheGet('v55-0');cached.v=999;
E.cachePut('v55-64',{v:64});
ok(E.cacheGet('v55-0')?.v===0&&E.cacheGet('v55-1')===null,'LRU hot result retained, cold evicted, cloned result isolated');
const now=Date.now;
try{let tick=1000000;Date.now=()=>tick;E.clear();E.cachePut('expired',{v:1});tick+=30*60000;ok(E.cacheGet('expired')===null,'TTL expiration at boundary');}finally{Date.now=now;E.clear();}

const local=Function(O.slice(O.indexOf('    function opsAiLocalSummary542('),O.indexOf('    function opsAiLocalRecord542('))+'\nreturn opsAiLocalSummary542')();
const series=Array.from({length:100},(_,n)=>({route:'strict',code:'SUCCESS',elapsedMs:n+1,capabilityMs:2,roundTripMs:3,waitMs:4}));
const stats=local([...series,{route:'legacy',code:'SUCCESS',elapsedMs:999},{route:'strict',code:'FAILED',elapsedMs:200,capabilityMs:2,roundTripMs:3,waitMs:4}]);
ok(stats.count===101&&stats.successful===100&&stats.p50Ms===50&&stats.p95Ms===95,'session percentile from successful strict responses only');
ok(stats.capabilityMs===2&&stats.roundTripMs===3&&stats.waitMs===4,'separate browser stages');ok(local(series.slice(0,19)).p50Ms===null&&local(series.slice(0,99)).p95Ms===null,'local sample thresholds');ok(local([]).roundTripMs===null,'no browser measurements not zero');

const jobTelemetry=Function(I.slice(I.indexOf('    function moitOcrJobTelemetry5493('),I.indexOf('    const OcrP3Monitor='))+'\nreturn moitOcrJobTelemetry5493')();
const sample=[{kind:'request',jobId:'A',route:'strict',code:'SUCCESS',generationCalls:1,capabilityMs:2,roundTripMs:5,waitMs:0},{kind:'request',jobId:'A',route:'strict',code:'AI_TIMEOUT_UNKNOWN',generationCalls:null,capabilityMs:3,roundTripMs:7,waitMs:2},{kind:'request',jobId:'B',route:'strict',code:'SUCCESS',generationCalls:99},{kind:'request',code:'SUCCESS',generationCalls:8},{kind:'prepareJob',jobId:'A'}];
const j=jobTelemetry(sample,'A');ok(j.rows.length===2&&j.successful===1&&j.other===1,'job isolation and non-success classification');ok(j.generationCalls===null,'unknown generation count is not zero');ok(j.capabilityMs===5&&j.roundTripMs===12&&j.waitMs===2,'independent stage sums');ok(jobTelemetry(sample,null).rows.length===0,'no job never matches orphan telemetry');ok(jobTelemetry(sample,'C').generationCalls===null,'empty samples unknown');ok(jobTelemetry([{...sample[0],generationCalls:0}],'A').generationCalls===0,'observed zero retained');ok(jobTelemetry([{...sample[0],generationCalls:-1}],'A').generationCalls===null,'invalid generation count rejected');ok(jobTelemetry([{...sample[0],roundTripMs:-1}],'A').roundTripMs===null,'invalid duration rejected');
const sched=Function(O.slice(O.indexOf('    function opsGeminiScheduleState5493('),O.indexOf('    function opsGeminiMonitorState542('))+'\nreturn opsGeminiScheduleState5493')();
ok(sched({},100).includes('غير متحقق'),'absent schedule unknown');ok(sched({dailyBlocked:false},100).includes('غير متحقق'),'partial schedule unknown');ok(sched({dailyBlocked:true},100).includes('حد يومي'),'daily block');ok(sched({dailyBlocked:false,blockedUntil:200},100).includes('انتظار مؤقت'),'temporary block');ok(sched({dailyBlocked:false,blockedUntil:0},100).includes('آخر قراءة'),'explicit known nonblock');ok(sched({dailyBlocked:false,blockedUntil:-1},100).includes('غير متحقق'),'invalid blocked time');ok(sched({dailyBlocked:false,blockedUntil:'0'},100).includes('غير متحقق'),'string blocked time rejected');
ok(O.includes('opsGeminiReady=false;opsGeminiToggleUnsupported=true;'),'unsupported mutation marks snapshot stale and prevents further mutations');ok(O.includes('opsAiLocalMetrics542.length=0;ai547Clients.clear();'),'lock removes browser capability clients');ok(I.includes("if(context.current())moitOcrMetric542({kind:'request'"),'legacy late results not recorded');

// RC4 project monitoring: run the actual renderer on synthetic DOM nodes, never contact Google.
class FixtureNode{constructor(){this.children=[];this.dataset={};this.style={};this.attrs={};this.textContent='';}append(...items){this.children.push(...items)}replaceChildren(){this.children=[]}setAttribute(k,v){this.attrs[k]=v}}
const domRoot=new FixtureNode(),document={createElement:()=>new FixtureNode(),getElementById:id=>id==='opsGeminiMonitor542'?domRoot:null};
const renderer=Function('document','opsAiLocalSummary542','opsAiLocalMetrics542',O.slice(O.indexOf('    function opsGeminiQuotaGauge542('),O.indexOf('    function renderOpsGeminiKeysList('))+';return renderOpsGeminiMonitor542')(document,()=>({count:0}),[]);
const project=(id,used)=>({id,model:'gemini-fixture-flash',freeApproved:true,limits:{rpm:5,rpd:20,tpm:100000},usedRpm:used,usedRpd:used,usedTpm:used,conservativeMinuteUpperBound:1,conservativeDailyUpperBound:2,conservativeTokenUpperBound:1000});
renderer([],{projectRegistry:{mode:'PROJECT_AWARE_ACTIVE',registeredProjects:2,projects:[project('p1',null),project('p2',0)]}},null,Date.now());
const cards=domRoot.children.filter(x=>x.dataset.projectQuota);
ok(cards.length===2,'RC4 project cards match verified registry entries');
ok(cards[0].children.filter(x=>x.attrs['aria-hidden']==='true').length===3&&cards[0].children.some(x=>x.textContent.includes('غير مقاس بالكامل')),'RC4 unknown project consumption is never zero');
ok(cards[1].children.filter(x=>x.attrs.role==='progressbar'&&x.attrs['aria-valuenow']==='0').length===3,'RC4 explicit measured zero is retained');
renderer([],{},null,Date.now());ok(!domRoot.children.some(x=>x.dataset.projectQuota),'RC4 compatible with old backend response');
renderer([],{projectRegistry:{mode:'PROJECT_AWARE_ACTIVE',projects:[project('<img src=x>',0)]}},null,Date.now());ok(!domRoot.children.some(x=>x.dataset.projectQuota),'RC4 invalid project id not rendered');
for(const s of [I,O])for(const x of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(!/\bsrc\s*=/.test(x[1])&&!/\btype\s*=\s*["'](?:application\/json|module)/.test(x[1])&&x[2].trim()){new Function(x[2]);checks++;}}
console.log('GEMINI_RELIABILITY_ASSERTIONS='+checks);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
