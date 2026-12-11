'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium,firefox}=require('playwright');
const base=path.resolve(process.env.MOIT_V566_DIST||'missing-reference'),dist=path.resolve('hosting-dist'),portable=path.resolve('directorate-local-preview/index.html');
const output='smart-entry-acceptance';fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),parts=u.pathname.split('/').filter(Boolean),root=parts.shift()==='main'?base:dist,name=parts.join('/')||'index.html';if(req.method!=='GET'||path.basename(name)!==name||!fs.existsSync(path.join(root,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,name)));});
const inventory=page=>page.evaluate(()=>{const ids=sel=>[...document.querySelectorAll(sel)].map(x=>x.getAttribute('data-price-id')||x.getAttribute('data-viol-id')||x.getAttribute('data-act-id'));const n=sel=>document.querySelectorAll(sel).length;return {prices:ids('.price-input'),violations:ids('.viol-input'),actions:ids('.act-input'),gas:n('#gasTbody tr'),logs:n('#logTbody tr'),seizures:n('#seizTbody tr'),allVisible:[...document.querySelectorAll('main section[data-group]')].filter(x=>x.getClientRects().length).map(x=>x.dataset.group),core:[typeof MoitAnalytics,typeof MoitClosure],ready:document.readyState};});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,results=[],failures=[];
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();
 try{for(const width of [360,1366]){
  let stage='main';const errors=[];
  const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  // No real cloud, provider, third-party JS or data writes.
  await ctx.route('**/*',r=>r.request().method()==='GET'&&(r.request().url().startsWith(origin+'/')||r.request().url().startsWith('file:'))?r.continue():r.abort());
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push({stage,error:String(e)}));page.on('dialog',d=>d.dismiss());
  try{
   await page.goto(origin+'/main/index.html',{waitUntil:'load',timeout:30000});
   await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89,null,{timeout:15000});
   const main=await inventory(page);
   assert.equal(main.gas,7);assert.equal(main.logs,6);assert.equal(main.seizures,6);assert(main.violations.length>0&&main.actions.length>0);
   stage='old-file';
   await page.goto(pathToFileURL(path.join(dist,'index.html')).href,{waitUntil:'load',timeout:30000});
   await page.waitForTimeout(400);
   const old=await inventory(page);
   stage='portable-file';
   await page.goto(pathToFileURL(portable).href,{waitUntil:'load',timeout:30000});
   await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89,null,{timeout:15000});
   const now=await inventory(page);
   for(const k of ['prices','violations','actions','gas','logs','seizures','allVisible'])assert.deepEqual(now[k],main[k],'MAIN parity '+k);
   assert.deepEqual(now.core,['object','object']);
   const selected=page.locator('#directorateSelect');await selected.selectOption('المعلا');
   // All sections must be editable in default all view without filtering.
   const fields=[['.price-input','12345'],['.gas-agent','وكيل اختبار'],['.gas-qty','100'],['.viol-input','2'],['.act-input','1'],['.log-firm','منشأة اختبار'],['.seiz-item','سلعة اختبار'],['.seiz-qty','3']];
   for(const [selector,value] of fields){const input=page.locator(selector).first();await input.scrollIntoViewIfNeeded();assert(await input.isVisible(),'visible '+selector);assert(await input.isEditable(),'editable '+selector);await input.fill(value);assert.equal(await input.inputValue(),value);}
   const counts=await inventory(page);assert.equal(counts.prices.length,89);
   await page.locator('#addSeizRowBtn').click();assert.equal(await page.locator('#seizTbody tr').count(),7);
   await page.locator('#addGasRowBtn').click();assert.equal(await page.locator('#gasTbody tr').count(),8);
   await page.locator('#moit567RecallPrices').scrollIntoViewIfNeeded();assert(await page.locator('#moit567RecallPrices').isVisible());
   await page.screenshot({path:output+'/'+name+'-'+width+'-portable-prices.png'});
   await page.locator('.viol-input').first().scrollIntoViewIfNeeded();await page.screenshot({path:output+'/'+name+'-'+width+'-portable-violations.png'});
   await page.locator('.seiz-item').first().scrollIntoViewIfNeeded();await page.screenshot({path:output+'/'+name+'-'+width+'-portable-seizures.png'});
   assert(!errors.some(x=>x.stage==='portable-file'),JSON.stringify(errors));
   results.push({browser:name,width,main,old,portable:now,errors});console.log('PASS file:// editable main parity '+name+' '+width+' '+JSON.stringify({mainPrices:main.prices.length,oldPrices:old.prices.length,portablePrices:now.prices.length,gas:now.gas,violations:now.violations.length,actions:now.actions.length,seizures:now.seizures,oldErrors:errors.filter(x=>x.stage==='old-file')}));
  }catch(e){failures.push({browser:name,width,stage,error:String(e),errors,inventory:await inventory(page).catch(()=>null)});console.error(JSON.stringify(failures.at(-1)));await page.screenshot({path:output+'/'+name+'-'+width+'-portable-failure.png'}).catch(()=>{});}
  finally{await ctx.close();}
 }}finally{await browser.close();}
 }}finally{await new Promise(r=>server.close(r));}
 fs.writeFileSync(path.join(output,'directorate-local-preview-results.json'),JSON.stringify({results,failures,productionWrites:0},null,2));
 assert.equal(failures.length,0);assert.equal(results.length,4);
})().catch(e=>{console.error(e);process.exitCode=1;});
