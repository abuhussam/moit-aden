'use strict';
// Actual Chromium/Firefox service worker with synthetic assets, local HTTP only.
const fs=require('node:fs'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const A='1111111111111111',B='2222222222222222',C='3333333333333333';
const CORE=['index.html','ops.html','analytics-v54.js','hybrid-v54.js','closure-v54.js','auto-update-v54.js','ai-client-v54.7.js','manifest.json','manifest-ops.json','icon-192.png','icon-512.png'];
const sw=fs.readFileSync('sw.js'),updater=fs.readFileSync('auto-update-v54.js');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function generation(id){
 const html=p=>Buffer.from('<!doctype html><html lang="ar" dir="rtl"><head><meta name="moit-build-id" content="'+id+'"><script src="/auto-update-v54.js?moit_build='+id+'"></script></head><body data-page="'+p+'">'+id+'</body></html>');
 const assets=Object.fromEntries(CORE.map(p=>[p,p.endsWith('.html')?html(p):p==='auto-update-v54.js'?updater:Buffer.from(p.endsWith('.js')?'/* '+id+' '+p+' */':p.endsWith('.json')?'{}':id)]));
 return {id,assets,files:Object.fromEntries(CORE.map(p=>[p,hash(assets[p])]))};
}
let build=generation(A),bad=false,offline=false;
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(offline){res.writeHead(503);return res.end('synthetic outage');}
 let bytes=name==='sw.js'?sw:name==='moit-build.json'?Buffer.from(JSON.stringify({id:build.id,files:build.files})):build.assets[name];
 if(!bytes||req.method!=='GET'){res.writeHead(404);return res.end();}
 if(bad&&name==='analytics-v54.js')bytes=Buffer.from('corrupted');
 res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});
 res.end(bytes);
});
async function draft(page,write){
 return page.evaluate(write=>new Promise((resolve,reject)=>{
  const r=indexedDB.open('MOIT_TurboCore_fixture_draft',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('state');
  r.onerror=()=>reject(r.error);
  r.onsuccess=()=>{const db=r.result,tx=db.transaction('state',write?'readwrite':'readonly'),store=tx.objectStore('state');
   let result;const q=write?store.put('fixture-unsent','draft'):store.get('draft');q.onsuccess=()=>{result=q.result;};tx.oncomplete=()=>{db.close();resolve(result);};tx.onerror=()=>{db.close();reject(tx.error);};};
 }),write);
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 try{
  for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
   build=generation(A);bad=false;offline=false;
   const browser=await engine.launch();try{
    const ctx=await browser.newContext({viewport:{width:390,height:844}});try{
     const p=await ctx.newPage();await p.goto(origin+'/index.html');
     await p.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:45000});
     const status=await p.evaluate(()=>MoitUpdate54.verify());assert.equal(status.state,'ready');assert.equal(status.verified,A);
     await draft(p,true);
     build=generation(B);
     const q=await ctx.newPage();await q.goto(origin+'/ops.html');
     assert.equal(await q.locator('body').innerText(),B);
     assert.equal(await p.locator('body').innerText(),A,'old tab not reloaded');
     assert.match(await p.evaluate(id=>fetch('/analytics-v54.js?moit_build='+id).then(r=>r.text()),A),new RegExp(A));
     assert.match(await q.evaluate(id=>fetch('/analytics-v54.js?moit_build='+id).then(r=>r.text()),B),new RegExp(B));
     build=generation(C);bad=true;
     const z=await ctx.newPage();await z.goto(origin+'/index.html');
     assert.equal(await z.locator('body').innerText(),B,'corrupt generation rejected');
     offline=true;
     await z.goto(origin+'/ops.html');assert.equal(await z.locator('body').innerText(),B,'offline fallback');
     assert.equal(await draft(z,false),'fixture-unsent','draft survived update and offline navigation');
     console.log('PASS '+name+' actual SW: verified A/B, old tab, hash rejection, outage fallback, IndexedDB fixture preservation');
    }finally{await ctx.close();}
   }finally{await browser.close();}
  }
 }finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
