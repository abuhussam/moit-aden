'use strict';
async function phase1ClientTests(ai){
 let checked=0,t=1796120000000,mode='queue',calls=[],seq=0;
 const ok=(v,m)=>{if(!v)throw Error('FAIL '+m);checked++};
 const opt={session:'fixture-session',current:()=>true,scope:'المعلا',attest:()=>true,legacy:()=>{throw Error('unexpected legacy')},timeoutMs:10000};
 const payload={action:'gemini_brief',aiJobId:'fixture-job',aiPageId:'p1',prompt:'synthetic public fixture'};
 const client=ai.create({clock:()=>t,uuid:()=>('fixture-'+(++seq)),sleep:async ms=>{t+=ms},post:async d=>{
   calls.push(d);if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};
   if(d.action==='ai_cancel_v547')return {status:'success',aiRequestId:d.aiRequestId,state:'CANCELLED'};
   if(d.action==='ai_status_v547')return {status:'success',aiRequestId:d.aiRequestId,state:'COMPLETED',result:{status:'success',aiRequestId:d.aiRequestId,aiJobId:payload.aiJobId,aiPageId:payload.aiPageId,text:'{}',executionUnknown:true}};
   const r={aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId};
   if(mode==='queue'&&calls.filter(x=>x.action==='gemini_brief').length===1)return {...r,status:'error',code:'AI_QUEUE_BUSY',retrySafe:true,retryAfterMs:1000};
   if(mode==='unknown')return {...r,status:'error',code:'AI_QUEUE_BUSY',retrySafe:true,retryAfterMs:1000,executionUnknown:true};
   if(mode==='success-unknown')return {...r,status:'success',text:'{}',executionUnknown:true};
   if(mode==='lost')throw Error('mock lost response');
   if(mode==='early')return {status:'error',code:'AI_DEADLINE',error:'fixture pre-dispatch expiry'};
   return {...r,status:'success',text:'{}'};
 }});
 const generation=()=>calls.filter(x=>x.action==='gemini_brief');
 await client.run(payload,opt);let g=generation();ok(g.length===2,'queued twice with explicit safe reply');ok(g[0].aiRequestId===g[1].aiRequestId,'same identity');ok(g[0].aiDeadlineAt===g[1].aiDeadlineAt,'same deadline');ok(g[0].aiDeadlineAt-Number(g[0].aiRequestId.split('-')[1])===10000,'exact budget');
 for(const x of ['unknown','success-unknown','lost']){mode=x;t+=11000;calls=[];let error;try{await client.run(payload,opt)}catch(e){error=e}ok(error?.code==='AI_RESULT_UNKNOWN'&&error.executionUnknown===true,x+' preserves uncertainty');ok(generation().length===1,x+' never regenerates');}
 ok(calls.some(x=>x.action==='ai_status_v547'),'lost response queried status');ok(!calls.find(x=>x.action==='ai_status_v547')?.prompt,'status excludes source payload');
 mode='early';t+=11000;calls=[];let e;try{await client.run(payload,opt)}catch(x){e=x}ok(e?.code==='AI_DEADLINE'&&!e.executionUnknown,'known pre-dispatch expiry');ok(generation().length===1,'no repeat after deadline');
 mode='success';t+=11000;calls=[];await client.run(payload,{...opt,timeoutMs:120000});g=generation();ok(g[0].aiDeadlineAt-Number(g[0].aiRequestId.split('-')[1])===115000,'cap 115s');
 return {checks:checked,realProviderCalls:0};
}
const fs=require('node:fs'),path=require('node:path');const box={};new Function('globalThis',fs.readFileSync(path.join(__dirname,'../ai-client-v54.7.js'),'utf8'))(box);
phase1ClientTests(box.MoitAi547).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e);process.exitCode=1});
