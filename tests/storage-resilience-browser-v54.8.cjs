'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const dist=path.resolve(__dirname,'../hosting-dist'),allow=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!allow.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream'});res.end(fs.readFileSync(path.join(dist,n)));});
const key='moit_aden_offline_outbox_v1',dir='صيرة (كريتر)',date='2026-12-01',op='OP-STORAGE-RECOVERY';
const raw=JSON.stringify([{key:dir+'|'+date,operationId:op,directorate:dir,visitDate:date,attempted:false,payload:{operationId:op,directorate:dir,visitDate:date,baseRevision:0,logRows:[{photos:['data:image/png;base64,fixture']}],prices:{a:0,b:null,c:1250.25}}}]);
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();
  try{
   const c=await browser.newContext({viewport:name==='chromium'?{width:360,height:800}:{width:768,height:1024},serviceWorkers:'block'});
   const errors=[],posts=[];
   await c.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET'){posts.push(u.hostname);return route.abort();}if(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();return route.abort();});
   // Fail exactly at the legacy marker write, after IndexedDB commit. Real IDB,
   // synthetic storage exception. Do not mutate browser-level storage quota.
   await c.addInitScript(({key,raw})=>{
     const put=Storage.prototype.setItem;
     if(!localStorage.getItem(key))put.call(localStorage,key,raw);
     Storage.prototype.setItem=function(k,v){
      if(k===key&&String(v).includes('MOIT_V548_IDB')&&Number(sessionStorage.getItem('fixture-marker-fault')||0)<2){
       put.call(sessionStorage,'fixture-marker-fault',String(Number(sessionStorage.getItem('fixture-marker-fault')||0)+1));throw new DOMException('injected marker quota','QuotaExceededError');
      }
      return put.call(this,k,v);
     };
   },{key,raw});
   const page=await c.newPage();page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   // The injected marker error must actually occur; recovery must finish
   // on this same page without an employee reload or destructive reset.
   await page.waitForFunction(()=>sessionStorage.getItem('fixture-marker-fault')==='2');
   await page.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!window.__moitOutboxCorrupt,null,{timeout:30000});
   const restored=await page.evaluate(async key=>({legacy:localStorage.getItem(key),record:await moitReadQueueRecord()}),key);
   assert.equal(restored.legacy,'{"format":"MOIT_V548_IDB","version":1}');
   assert.equal(restored.record.revision,1,'recovery did not migrate twice');
   assert.deepEqual(JSON.parse(restored.record.raw),JSON.parse(raw));
   assert.deepEqual(await page.evaluate(()=>getOfflineOutbox()),JSON.parse(raw),'interrupted migration resumed losslessly without reload');
   for(const legacy of [null,'[]',raw]){
     await page.evaluate(async ({key,legacy})=>{
       if(legacy===null)localStorage.removeItem(key);else localStorage.setItem(key,legacy);
       await moitRefreshQueue();moitArmNextRetry();
     },{key,legacy});
     await page.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!window.__moitOutboxCorrupt&&localStorage.getItem(OFFLINE_OUTBOX_KEY)===MOIT_QUEUE_MARKER,null,{timeout:30000});
     assert.deepEqual(await page.evaluate(()=>getOfflineOutbox()),JSON.parse(raw),'marker repaired with unchanged pending report');
     assert.equal(await page.evaluate(async()=>(await moitReadQueueRecord()).revision),1,'no duplicate migration');
   }
   const sameAction=await page.evaluate(async()=>{
     localStorage.setItem(OFFLINE_OUTBOX_KEY,'[]');localStorage.removeItem(MOIT_QUEUE_MIGRATED);
     const original=Storage.prototype.setItem;let faults=0,callbacks=0;
     Storage.prototype.setItem=function(k,v){if(k===OFFLINE_OUTBOX_KEY&&v===MOIT_QUEUE_MARKER&&!faults++){throw new DOMException('same action marker fault','QuotaExceededError');}return original.call(this,k,v);};
     try{
       const result=await moitWithOutboxLock(()=>{callbacks++;return getOfflineOutbox().length;},{manual:true});
       return {result,callbacks,faults,revision:(await moitReadQueueRecord()).revision};
     }finally{Storage.prototype.setItem=original;}
   });
   assert.deepEqual(sameAction,{result:1,callbacks:1,faults:2,revision:1},'one-click recovery retries preparation only, not action');
   const flag=await page.evaluate(async()=>{
     localStorage.removeItem(MOIT_QUEUE_MIGRATED);
     const original=Storage.prototype.setItem;
     Storage.prototype.setItem=function(k,v){if(k===MOIT_QUEUE_MIGRATED)throw new DOMException('secondary flag quota','QuotaExceededError');return original.call(this,k,v);};
     try{return await moitWithOutboxLock(()=>!window.__moitOutboxCorrupt&&getOfflineOutbox().length===1,{manual:true});}
     finally{Storage.prototype.setItem=original;localStorage.setItem(MOIT_QUEUE_MIGRATED,'1');}
   });
   assert.equal(flag,true,'redundant flag failure cannot block a valid queue');
   const reopenedConnection=await page.evaluate(async()=>{moitQueueDb.close();return (await moitReadQueueRecord()).raw;});
   assert.deepEqual(JSON.parse(reopenedConnection),JSON.parse(raw),'stale IDB connection reopens');
   const quota=await page.evaluate(async()=>{
     return await moitWithOutboxLock(async()=>{
      const before=await moitReadQueueRecord();const original=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(value,...args){if(value?.id==='queue')throw new DOMException('injected quota','QuotaExceededError');return original.call(this,value,...args);};
      let code='';try{await saveOfflineOutbox([]);}catch(e){code=e.name;}finally{IDBObjectStore.prototype.put=original;}
      const after=await moitReadQueueRecord();
      return {code,same:before.raw===after.raw&&before.revision===after.revision,cache:getOfflineOutbox().length};
     },{manual:true});
   });
   assert.deepEqual(quota,{code:'QuotaExceededError',same:true,cache:1},'failed IDB write cannot publish or erase data');
   // Acquire an orphan lease from a different actual page; close the owner and
   // simulate expiry by updating the stored lease deadline (not waiting 90s).
   const other=await c.newPage();other.on('pageerror',e=>errors.push(String(e)));
   await other.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await other.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease);
   const owner=await other.evaluate(()=>moitAcquireQueueLease());assert.ok(owner);
   await other.close();
   assert.equal(await page.evaluate(()=>moitAcquireQueueLease()),null,'orphan lease still fences prior owner');
   await page.evaluate(()=>moitQueueTransaction('readwrite',(store,result)=>{const req=store.get('lease');req.onsuccess=()=>{store.put({...req.result,expiresAt:Date.now()-1});result(true);};}));
   const replacement=await page.evaluate(()=>moitAcquireQueueLease());assert.ok(replacement&&replacement!==owner);
   assert.equal(await page.evaluate(owner=>moitRenewQueueLease(owner,true),owner),false,'old lease cannot release successor');
   await page.evaluate(owner=>moitRenewQueueLease(owner,true),replacement);
   assert.deepEqual(await page.evaluate(async()=>JSON.parse((await moitReadQueueRecord()).raw)),JSON.parse(raw));
   await page.close();const reopened=await c.newPage();reopened.on('pageerror',e=>errors.push(String(e)));
   await reopened.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await reopened.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!window.__moitOutboxCorrupt);
   assert.deepEqual(await reopened.evaluate(()=>getOfflineOutbox()),JSON.parse(raw),'close/reopen same profile preserves queue');
   // Synthetic deletion of queue and both flags in an already initialized tab.
   // Never replace known-but-missing durable state by a fresh empty record.
   const missing=await reopened.evaluate(async()=>{
     localStorage.removeItem(OFFLINE_OUTBOX_KEY);localStorage.removeItem(MOIT_QUEUE_MIGRATED);
     await moitQueueTransaction('readwrite',(store,result)=>{store.delete('queue');result(true);});
     await moitRefreshQueue();
     let called=false;await moitWithOutboxLock(()=>{called=true;},{manual:true});
     return {called,code:window.__moitOutboxRecoveryCode,record:await moitReadQueueRecord()};
   });
   assert.deepEqual(missing,{called:false,code:'OUTBOX_IDB_MISSING',record:null},'missing known queue fails closed without recreation');
   assert.deepEqual(posts,[],'no cloud write without session');assert.deepEqual(errors,[]);
   console.log('STORAGE_RESILIENCE_PASS '+name+' (automatic migration recovery, marker repair, secondary flag quota, stale connection, real IDB transaction rollback, orphan lease, reopen)');
   await c.close();
  }finally{await browser.close();}
 }
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
