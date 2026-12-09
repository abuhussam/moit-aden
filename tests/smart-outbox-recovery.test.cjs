'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const html=fs.readFileSync('index.html','utf8');
const source=html.split('// BEGIN V548_DURABLE_QUEUE')[1].split('// END V548_DURABLE_QUEUE')[0];
const loop=html.split('// BEGIN V548_WAKE_LOOP')[1].split('// END V548_WAKE_LOOP')[0];
let checks=0;
const ok=(v,m)=>{assert.ok(v,m);checks++};
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const dir='صيرة (كريتر)',date='2026-12-09',op='OP-RECOVERY-TEST';
const entry={key:dir+'|'+date,operationId:op,directorate:dir,visitDate:date,attempted:true,payload:{operationId:op,directorate:dir,visitDate:date,baseRevision:0,prices:{a:0,b:null,c:1250.25},logRows:[{photos:['fixture-image']}]},formDigest:'fixture'};
const raw=JSON.stringify([entry]),key='moit_aden_offline_outbox_v1',flag='moit_v548_outbox_migrated',marker='{"format":"MOIT_V548_IDB","version":1}';
const make=(initial,record,failKey=null)=>{
 const map=new Map(Object.entries(initial)),box={record,writes:0,failKey,failOnce:false,failures:0},win={};
 const storage={getItem:k=>map.has(k)?map.get(k):null,setItem(k,v){if(box.failKey===k){box.failures++;if(box.failOnce)box.failKey=null;const e=Error('injected');e.name='QuotaExceededError';throw e;}map.set(k,String(v));}};
 const runtime=Function('window','localStorage','crypto','TextEncoder','BroadcastChannel','box','renderOfflineOutboxBanner','Date',
 "const OFFLINE_OUTBOX_KEY='"+key+"';"+source+"\n"+
 "moitWriteQueueRecord=async(r,expected)=>{if((box.record?.revision||0)!==expected)throw Error('OUTBOX_CHANGED');box.record=JSON.parse(JSON.stringify(r));box.writes++;};"+
 "moitQueueTransaction=async()=>box.record;"+
 "return {load:()=>moitLoadQueueUnderLease('owner'),loadForAction:()=>moitLoadQueueForAction('owner'),legacy:moitReadLegacyQueue,localMode:()=>{moitQueueLocal=true;moitQueueLoaded=true;moitQueueLease='local-web-lock';},save:saveOfflineOutbox,refresh:moitRefreshQueue,read:getOfflineOutbox,fault:moitQueueFault,healthy:moitQueueHealthy,digest:moitQueueDigest,retry:()=>moitRecoveryRetryAt,consume:()=>{moitRecoveryRetryAt=null},attempts:()=>moitRecoveryAttempts,validate:moitValidateQueueRecord};")
 (win,storage,webcrypto,TextEncoder,undefined,box,()=>{},Date);
 return {runtime,storage,box,win,map};
};
async function main(){
 let a=make({[key]:raw},null,key);
 let failure;try{await a.runtime.load()}catch(e){failure=e;a.runtime.fault(e)}
 eq(failure.name,'QuotaExceededError','migration interrupted');eq(a.storage.getItem(key),raw,'legacy preserved');eq(a.box.record.raw,raw,'IDB committed before marker');ok(a.runtime.retry()>Date.now(),'recovery scheduled');
 a.box.failKey=null;await a.runtime.load();eq(a.runtime.read(),[entry],'automatic second load exact snapshot');eq(a.box.writes,1,'no second migration');eq(a.storage.getItem(key),marker,'marker repaired');ok(!a.win.__moitOutboxCorrupt,'healthy');eq(a.runtime.retry(),null,'timer cleared');
 const rec={id:'queue',raw,revision:7,legacyDigest:'prior'};
 for(const initial of [{[flag]:'1'},{[key]:'[]',[flag]:'1'},{[key]:raw,[flag]:'1'},{[key]:'[]'},{}]){
   a=make(initial,rec);await a.runtime.load();eq(a.runtime.read(),[entry],'valid IDB recovered');eq(a.storage.getItem(key),marker,'marker restored');eq(a.box.writes,0,'no rewriting authoritative report');
 }
 a=make({[key]:raw},null,key);a.box.failOnce=true;
 await a.runtime.loadForAction();eq(a.box.failures,1,'one-shot failure was exercised');eq(a.box.writes,1,'same click does not repeat migration');eq(a.runtime.read(),[entry],'same click restores original report');
 a=make({[key]:raw},null,key);try{await a.runtime.loadForAction();throw Error('unexpected success')}catch(e){eq(e.name,'QuotaExceededError','persistent fault remains visible')}
 eq(a.box.failures,2,'pre-action retry bounded');eq(a.box.writes,1,'persistent failure retains authoritative record');eq(a.storage.getItem(key),raw,'persistent failure retains legacy');
 a=make({[key]:marker,[flag]:'1'},rec);await a.runtime.load();a.map.delete(key);a.map.delete(flag);a.box.record=null;
 try{await a.runtime.loadForAction();throw Error('unexpected success')}catch(e){eq(e.message,'OUTBOX_IDB_MISSING','known durable history cannot reset when both markers vanish')}
 eq(a.box.writes,0,'no false empty queue created');await a.runtime.refresh();eq(a.win.__moitOutboxRecoveryCode,'OUTBOX_IDB_MISSING','refresh detects lost known record');
 a=make({[key]:raw},null);a.runtime.localMode();eq(a.runtime.read(),[entry],'legacy fallback reads original');a.map.set(key,marker);a.map.set(flag,'1');
 try{await a.runtime.save([]);throw Error('unexpected success')}catch(e){eq(e.message,'OUTBOX_MARKER_REPAIR','stale fallback cannot replace marker')}
 eq(a.storage.getItem(key),marker,'authoritative marker retained');eq(a.win.__moitOutboxCorrupt,true,'recovery armed');ok(a.runtime.retry()>Date.now(),'fallback transitions to durable recovery');
 a=make({[key]:raw},null);a.runtime.localMode();a.runtime.read();const changed=JSON.stringify([{...entry,attempted:false}]);a.map.set(key,changed);
 try{await a.runtime.save([]);throw Error('unexpected success')}catch(e){eq(e.message,'OUTBOX_CHANGED','stale fallback cannot overwrite a changed snapshot')}
 eq(a.storage.getItem(key),changed,'concurrent data kept');
 a=make({[key]:marker},rec,flag);await a.runtime.load();eq(a.runtime.read(),[entry],'secondary flag quota cannot block durable queue');ok(!a.win.__moitOutboxCorrupt,'secondary flag fault tolerated');
 for(const legacy of ['{broken',JSON.stringify([{...entry,payload:{...entry.payload,prices:{a:99}}}])]){
   a=make({[key]:legacy,[flag]:'1'},rec);let e;try{await a.runtime.load()}catch(x){e=x;a.runtime.fault(x)}
   eq(e.message,'OUTBOX_LEGACY_CHANGED','divergence fenced');eq(a.storage.getItem(key),legacy,'raw legacy retained');eq(a.box.record,rec,'IDB retained');eq(a.runtime.retry(),null,'no pointless structural retry');
 }
 a=make({[key]:marker,[flag]:'1'},null);let e;try{await a.runtime.load()}catch(x){e=x;a.runtime.fault(x)}
 eq(e.message,'OUTBOX_IDB_MISSING','missing durable data never assumed empty');eq(a.box.writes,0,'no destructive reset');
 a=make({[key]:raw},{...rec,raw:'{'});
 try{await a.runtime.load();throw Error('unexpected success')}catch(e){eq(e.message,'OUTBOX_CORRUPT','validate before marker')}
 eq(a.storage.getItem(key),raw,'recoverable legacy not overwritten');
 a=make({[key]:marker},rec);for(let i=0;i<4;i++){a.runtime.fault(Error('IDB_OPEN_TIMEOUT'));ok(a.runtime.retry()>Date.now(),'bounded retry '+i);a.runtime.consume();}
 a.runtime.fault(Error('IDB_OPEN_TIMEOUT'));eq(a.runtime.retry(),null,'retry budget exhausted');eq(a.runtime.attempts(),4,'bounded attempts');a.runtime.healthy();eq(a.runtime.attempts(),0,'new recovery budget after success');
 const wake=Function('window','Date','setTimeout','clearTimeout','moitCreateWakeup','MoitSyncPolicy','getOfflineOutbox','navigator','moitDirSession','renderOfflineOutboxBanner','moitWithOutboxLock','processOfflineOutbox',
 'let moitQueueLoaded=false,moitQueueLockPending=false,moitQueueLease=null,_outboxSyncRunning=false,moitRecoveryRetryAt=null,moitRecoveryAttempts=0;function moitQueueFault(){throw Error("unexpected fault");}'+loop+'\nreturn {tick:moitSyncTick,loaded:()=>{moitQueueLoaded=true;}};');
 let recover=0,send=0;const win={};
 let rt=wake(win,{now:()=>1000},()=>1,()=>{},()=>({schedule(){},deadline(){return Infinity}}),{nextWake:()=>null},()=>[],{onLine:true},()=>true,()=>{},async(fn)=>{recover++;rt.loaded();await fn()},async()=>{send++});
 await rt.tick();eq(recover,1,'unloaded queue actually initializes');eq(send,0,'recovery itself performs no network');
 ok(html.includes('await processOfflineOutboxLocked(true,currentKey)')&&html.includes('await moitFormDigest(fullState)===pending.formDigest'),'same-send resumption guarded by exact digest');
 console.log('SMART_OUTBOX_ASSERTIONS='+checks);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
