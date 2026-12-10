'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const src=html.split('// BEGIN V548_SESSION_SYNC')[1].split('// END V548_SESSION_SYNC')[0];
const receipt=html.split('\n').find(l=>l.startsWith('function moitReceiptOK('));
const win={__moitDirSessions:Object.create(null),dispatchEvent(){}};
const {policy,remember,session,clear,createWakeup}=Function('window','CustomEvent',receipt+'\n'+src+'\nreturn {policy:MoitSyncPolicy,remember:moitRememberDirSession,session:moitDirSession,clear:moitClearDirSession,createWakeup:moitCreateWakeup};')(win,class{});
assert.equal(policy.state({},false,'x'),'WAITING_NETWORK');
assert.equal(policy.state({},true,''),'WAITING_AUTH');
assert.equal(policy.state({attempted:false},true,'x'),'READY');
assert.equal(policy.state({needsReview:true},true,'x'),'NEEDS_REVIEW');
assert.equal(policy.state({nextRetryAt:100},true,'x',0),'RETRY_WAIT');
assert.equal(policy.state({attempted:true},true,'x'),'VERIFYING_RECEIPT');
assert.equal(policy.retry(1,0,1),2000);assert.equal(policy.retry(100,0,1),300000);
remember('A',{status:'success',valid:true,sessionToken:'synthetic',directorate:'A',expiresAt:Date.now()+10000});
assert.equal(session('A'),'synthetic');assert.equal(session('B'),'');
assert.throws(()=>remember('B',{status:'success',valid:true,sessionToken:'synthetic',directorate:'A'}));
clear('A','wrong');assert.equal(session('A'),'synthetic');clear('A','synthetic');assert.equal(session('A'),'');
assert.throws(()=>remember('A',{status:'success',valid:true,sessionToken:'synthetic',expiresAt:1}));
const p={operationId:'OP-A',directorate:'A',visitDate:'2026-12-01',baseRevision:0};
const r={status:'success',state:'COMMITTED',operationId:'OP-A',directorate:'A',visitDate:p.visitDate,reportId:'REP-A',revision:1,payloadHash:'a'.repeat(64),auditLogged:true,evidenceFailedCount:0};
const j={status:'success',found:true,state:'COMMITTED',operationId:'OP-A',reportId:'REP-A',revision:1,payloadHash:r.payloadHash,receipt:r};
assert.equal(policy.journal(j,p).kind,'committed');assert.throws(()=>policy.journal({...j,payloadHash:'b'.repeat(64)},p));assert.throws(()=>policy.journal({...j,operationId:'OP-B'},p));assert.equal(policy.journal({status:'success',found:false,state:'NOT_FOUND'},p).kind,'send');assert.equal(policy.journal({...j,state:'PREPARED'},p).kind,'send');assert.equal(policy.journal({...j,state:'CANCELLED'},p).kind,'review');
assert.equal(policy.nextWake([{directorate:'A',nextRetryAt:1050.2}],true,()=>true,1000),1051);
assert.equal(policy.nextWake([{directorate:'A',nextRetryAt:1050}],false,()=>true,1000),null);
assert.equal(policy.nextWake([{directorate:'A',nextRetryAt:1050}],true,()=>false,1000),null);
assert.equal(policy.nextWake([{directorate:'A',needsReview:true}],true,()=>true,1000),null);
assert.equal(policy.nextWake([{directorate:'A',nextRetryAt:3000},{directorate:'B',nextRetryAt:2000}],true,()=>true,1000),2000);
let now=1000,seq=0,timers=new Map(),wakes=0,submitted=0;
const timerArm=(fn,ms)=>{const id=++seq;timers.set(id,{fn,due:now+ms});return id;};
const timerClear=id=>timers.delete(id);
const wake=createWakeup(()=>now,timerArm,timerClear,()=>{wakes++;const next=policy.nextWake([{directorate:'A',nextRetryAt:3000}],true,()=>true,now);if(next>now)wake.schedule(next-now);else submitted++;});
function advance(to){for(;;){const next=[...timers.entries()].filter(([,v])=>v.due<=to).sort((a,b)=>a[1].due-b[1].due)[0];if(!next)break;now=next[1].due;timers.delete(next[0]);next[1].fn();}now=to;}
wake.schedule(2000);wake.schedule(5000);assert.equal(wake.deadline(),3000);
wake.schedule(100);assert.equal(wake.deadline(),1100);advance(1100);assert.equal(submitted,0);assert.equal(wake.deadline(),3000);
wake.schedule(200);advance(1300);assert.equal(submitted,0);assert.equal(wake.deadline(),3000);advance(3000);assert.equal(submitted,1);assert.equal(wakes,3);assert.equal(wake.deadline(),Infinity);
wake.schedule(10);wake.cancel();advance(3010);assert.equal(submitted,1);
const loop=html.split('// BEGIN V548_WAKE_LOOP')[1].split('// END V548_WAKE_LOOP')[0];
let clock=5000,job=null,jobId=0,uploads=0,online=true;
const queue=[{directorate:'A',nextRetryAt:7000,attempted:true}];
const runtime=Function('MoitSyncPolicy','moitCreateWakeup','Date','setTimeout','clearTimeout','getOfflineOutbox','navigator','moitDirSession','renderOfflineOutboxBanner','window','processOfflineOutbox',
'let moitQueueLoaded=true,moitQueueLockPending=false,moitQueueLease=null,_outboxSyncRunning=false;'+loop+'\nreturn {scheduleMoitSync,moitSyncTick,deadline:()=>moitSyncWakeup.deadline(),busy:v=>{moitQueueLockPending=v;}};')
(policy,createWakeup,{now:()=>clock},(fn,ms)=>{job={fn,due:clock+ms,id:++jobId};return jobId;},id=>{if(job?.id===id)job=null;},()=>queue,{get onLine(){return online;}},()=>true,()=>{},{},async()=>{uploads++;queue.length=0;});
(async()=>{
runtime.scheduleMoitSync(100);await runtime.moitSyncTick();assert.equal(runtime.deadline(),5100);
clock=5100;const early=job;job=null;early.fn();assert.equal(uploads,0);assert.equal(runtime.deadline(),7000);
clock=7000;runtime.busy(true);const due=job;job=null;due.fn();assert.equal(uploads,0);assert.equal(runtime.deadline(),7500);
clock=7500;runtime.busy(false);const retry=job;job=null;retry.fn();await Promise.resolve();await Promise.resolve();assert.equal(uploads,1);
// Run the actual production adapter with a delayed authenticated history
// read and a legacy background GET. The pre-fix adapter emits no directorate
// for the second request and invalidates the first request's valid session.
const anchor='(function(){const original=window.fetch.bind(window);';
const start=html.indexOf(anchor),end=html.indexOf('})();\n</script>',start)+5;
assert.ok(start>=0&&end>start,'exact fetch adapter');
const adapter=html.slice(start,end),dir='المعلا',url='https://script.google.com/macros/s/FIXTURE/exec';
const wire=[],cleared=[];let release,expire=false;
const slow=new Promise(r=>release=r);
const w={__moitDirSessions:{[dir]:'fixture-token'},fetch:async(_url,init)=>{
 const body=JSON.parse(init.body);wire.push(body);
 if(body.days==='60')await slow;
 return new Response(JSON.stringify(!expire&&body.directorate===dir&&body.sessionToken==='fixture-token'?{status:'success',reports:[]}:{status:'error',code:'AUTH_REQUIRED'}));
}};
const d={querySelector:()=>({content:url}),getElementById:()=>({value:dir})};
const readToken=x=>w.__moitDirSessions[x]||'';
const clearToken=(x,t)=>{if(readToken(x)===t){cleared.push(x);delete w.__moitDirSessions[x];}};
new Function('window','document','location','moitDirSession','moitClearDirSession','MoitSyncPolicy',adapter)(w,d,{href:'https://moit.test/'},readToken,clearToken,policy);
const pending=w.fetch(url,{method:'POST',body:JSON.stringify({action:'read_data',directorate:dir,days:'60'})});
const bg=await(await w.fetch(url+'?days=30',{method:'GET'})).json();
release();assert.equal((await(await pending).json()).status,'success');
assert.equal(bg.status,'success');assert.equal(wire.length,2);
assert.ok(wire.every(x=>x.directorate===dir&&x.sessionToken==='fixture-token'));
assert.equal(readToken(dir),'fixture-token');assert.equal(cleared.length,0);
expire=true;assert.equal((await(await w.fetch(url+'?days=30')).json()).code,'AUTH_REQUIRED');
assert.equal(readToken(dir),'');assert.deepEqual(cleared,[dir],'genuine expiry still clears session');
const sent=wire.length;assert.equal((await(await w.fetch(url+'?days=30')).json()).code,'AUTH_REQUIRED');assert.equal(wire.length,sent,'missing session never reaches backend');
console.log('PASS authenticated legacy GET and concurrent recall; real auth failure still fails closed');
console.log('v54.8 phase2 policy and wakeup regression PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
