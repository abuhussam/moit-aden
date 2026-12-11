'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{pathToFileURL}=require('node:url'),{chromium,firefox}=require('playwright');
const dir=path.resolve(process.env.MOIT_FULL_REVIEW),out=path.resolve('full-review-acceptance');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((q,r)=>{const n=new URL(q.url,'http://localhost').pathname.slice(1);if(!['index.html','ops.html'].includes(n)){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});r.end(fs.readFileSync(path.join(dir,n)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,results=[];
try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const b=await engine.launch();try{for(const width of [360,1366]){
 const ctx=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});let attempts=0,reads=0,deny=true;const errors=[];
 await ctx.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(req.method()==='GET'&&(u.protocol==='file:'||u.origin===origin))return route.continue();
 if(req.method()==='POST'&&u.hostname==='script.google.com'){const body=req.postDataJSON();if(body.action==='admin_verify_pin'){attempts++;if(deny)return route.fulfill({json:{status:'error',code:'INVALID_ADMIN_PIN',remainingAttempts:2}});return route.fulfill({json:{status:'success',valid:true,sessionToken:'review-fixture'}});}
 if(body.action==='read_data'&&body.sessionToken==='review-fixture'){reads++;return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',reports:[],evidenceRows:[],campaignRows:[],campaigns:[],exclusions:[],syncMeta:{days:body.days,complete:true}}});}}
 return route.abort();});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());
 // Simulate direct open from ZIP: only one HTML file present, all network blocked.
 const isolated=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'gx-single-'));fs.copyFileSync(path.join(dir,'index.html'),path.join(isolated,'index.html'));fs.copyFileSync(path.join(dir,'ops.html'),path.join(isolated,'ops.html'));
 await p.goto(pathToFileURL(path.join(isolated,'index.html')).href);await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
 for(const [sel,count] of [['.price-input',89],['.viol-input',17],['.act-input',8],['#gasTbody tr',7],['#logTbody tr',6],['#seizTbody tr',6]])assert.equal(await p.locator(sel).count(),count,sel);
 for(const [sel,value] of [['.price-input','12000'],['.viol-input','2'],['.act-input','1'],['.log-firm','منشأة اختبار'],['.seiz-item','سلعة اختبار'],['.gas-agent','وكيل اختبار']]){const f=p.locator(sel).first();await f.scrollIntoViewIfNeeded();assert(await f.isEditable());await f.fill(value);assert.equal(await f.inputValue(),value);}
 await p.screenshot({path:path.join(out,name+'-'+width+'-fields.png')});
 await p.goto(pathToFileURL(path.join(isolated,'ops.html')).href);await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.locator('#opsEntryPinErr').waitFor({state:'visible'});assert.match(await p.locator('#opsEntryPinErr').textContent(),/المحاولات المتبقية|تعذر التحقق/);assert(await p.locator('#opsEntryUnlockBtn').isEnabled());
 // Real authentication code and actual app under HTTP, network fully mocked.
 await p.goto(origin+'/ops.html');await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.locator('#opsEntryPinErr').waitFor({state:'visible'});assert(await p.locator('#opsEntryUnlockBtn').isEnabled());
 deny=false;await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='review-fixture'&&!document.getElementById('btnCloudSync').disabled);assert.equal(await p.locator('#opsFullLockOverlay').isVisible(),false);
 for(const k of ['overview','aggregator','reports','archive','price-register','admin-sections','comparator','campaigns','evidence']){await p.locator('[data-tab="'+k+'"]').click();assert(await p.locator('#tab-'+k).isVisible());}
 await p.screenshot({path:path.join(out,name+'-'+width+'-ops.png')});assert.deepEqual(errors,[]);results.push({name,width,attempts,reads,errors,pass:true});await ctx.close();fs.rmSync(isolated,{recursive:true,force:true});
 }}finally{await b.close();}}}finally{await new Promise(r=>server.close(r));}fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));assert.equal(results.length,4);console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1});
