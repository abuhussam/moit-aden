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
      if(k===key&&String(v).includes('MOIT_V548_IDB')&&!sessionStorage.getItem('fixture-marker-fault')){
       put.call(sessionStorage,'fixture-marker-fault','1');throw new DOMException('injected marker quota','QuotaExceededError');
      }
      return put.call(this,k,v);
     };
   },{key,raw});
   const page=await c.newPage();page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&window.__moitOutboxCorrupt);
   const interrupted=await page.evaluate(async key=>({legacy:localStorage.getItem(key),record:await moitReadQueueRecord()}),key);
   assert.equal(interrupted.legacy,raw);assert.deepEqual(JSON.parse(interrupted.record.raw),JSON.parse(raw));
   await page.reload({waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>moitQueueLoaded&&!moitQueueLockPending&&!moitQueueLease&&!window.__moitOutboxCorrupt);
   assert.deepEqual(await page.evaluate(()=>getOfflineOutbox()),JSON.parse(raw),'interrupted migration resumed losslessly');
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
   assert.deepEqual(posts,[],'no cloud write without session');assert.deepEqual(errors,[]);
   console.log('STORAGE_RESILIENCE_PASS '+name+' (migration marker interruption, real IDB transaction rollback with injected quota error, orphan lease, reopen)');
   await c.close();
  }finally{await browser.close();}
 }
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
