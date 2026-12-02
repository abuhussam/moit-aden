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
const ad=I.slice(I.indexOf('    const MoitAdaptive55=(()=>{'),I.indexOf('    // END V55_ADAPTIVE_RETRY'));const adaptive=Function(ad+';return MoitAdaptive55')();
for(const code of ['AI_RESULT_UNKNOWN','AI_TIMEOUT_UNKNOWN','AI_RESPONSE_UNKNOWN','AI_POLICY_UNVERIFIED','AUTH_REQUIRED','QUOTA_DAILY'])ok(adaptive.plan([{id:'a',state:'failed',code},{id:'b',state:'waiting',code:'AI_QUEUE_BUSY',autoRetryMs:15000}])===null,'unsafe outcome blocks retry '+code);
const start=I.indexOf('    const OcrP2 = (() => {'),end=I.indexOf('    function promptPage542',start),ns=I.indexOf('    function parseNumStrict('),ne=I.indexOf('    function parseNum(val)',ns);
const E=Function('MoitAdaptive55','moitUUID','moitOcrError542',I.slice(ns,ne)+'\n'+I.slice(start,end)+'\nreturn OcrP2')(adaptive,()=> 'fixture',(code,msg)=>Object.assign(Error(msg),{code}));
const page={fromPdf:false,base64:'fixture',mime:'image/jpeg'},job=E.create([page,page,page],'["fixture","dir","session"]','prices');let sends=0;ok(job.workerLimit===1,'single initial worker');
await E.run(job,{catalog:[],current:()=>true,cloud:()=>true,send:async()=>{sends++;throw Object.assign(Error('uncertain'),{code:'AI_RESULT_UNKNOWN'})}});
ok(sends===1&&job.pages[0].state==='failed'&&job.pages[1].state==='waiting'&&job.pages[2].state==='waiting','unknown result stops further dispatch');ok(!E.retryable(job.pages[0].code)&&E.retryable(job.pages[1].code),'uncertain page not replayed; unsent pages preserved');
const local=Function(O.slice(O.indexOf('    function opsAiLocalSummary542('),O.indexOf('    function opsAiLocalRecord542('))+'\nreturn opsAiLocalSummary542')();
const series=Array.from({length:100},(_,n)=>({route:'strict',code:'SUCCESS',elapsedMs:n+1,capabilityMs:2,roundTripMs:3,waitMs:4}));
const stats=local([...series,{route:'legacy',code:'SUCCESS',elapsedMs:999},{route:'strict',code:'FAILED',elapsedMs:200,capabilityMs:2,roundTripMs:3,waitMs:4}]);
ok(stats.count===101&&stats.successful===100&&stats.p50Ms===50&&stats.p95Ms===95,'session percentile from successful strict responses only');
ok(stats.capabilityMs===2&&stats.roundTripMs===3&&stats.waitMs===4,'separate browser stages');ok(local(series.slice(0,19)).p50Ms===null&&local(series.slice(0,99)).p95Ms===null,'local sample thresholds');ok(local([]).roundTripMs===null,'no browser measurements not zero');
for(const s of [I,O])for(const x of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(!/\bsrc\s*=/.test(x[1])&&!/\btype\s*=\s*["'](?:application\/json|module)/.test(x[1])&&x[2].trim()){new Function(x[2]);checks++;}}
console.log('GEMINI_RELIABILITY_ASSERTIONS='+checks);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
