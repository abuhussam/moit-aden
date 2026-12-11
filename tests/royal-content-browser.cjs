'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,firefox}=require('playwright');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
(async()=>{
 const out=path.resolve('royal-content-evidence');fs.mkdirSync(out,{recursive:true});
 const rows=[];
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]])for(const width of [360,1366]){
  const browser=await engine.launch();try{
   const context=await browser.newContext({viewport:{width,height:800},serviceWorkers:'block',reducedMotion:'reduce'});
   let delayed=true,reads=0;
   await context.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.hostname==='script.google.com'&&req.method()==='POST'){
     const body=req.postDataJSON();
     if(body.action==='read_data'){reads++;if(delayed)await new Promise(resolve=>setTimeout(resolve,600));}
    }
    return fixture(r);
   });
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin+'/ops.html');
   await page.locator('#opsEntryPinInput').fill('2468');await page.locator('#opsEntryUnlockBtn').click();
   await page.waitForFunction(()=>document.getElementById('gxCoverage').dataset.state==='loading');
   await page.screenshot({path:path.join(out,name+'-'+width+'-loading.png')});
   await page.waitForFunction(()=>document.getElementById('gxCoverage').dataset.state==='ready');
   assert.equal(await page.locator('#gxReported').textContent(),'2');
   assert.equal(await page.locator('#gxReports').textContent(),'2');
   assert.equal(await page.locator('#gxMissing').textContent(),'6');
   assert.equal(await page.locator('#gxPriceDirs').textContent(),'2');
   assert.equal(await page.locator('#gxCoverage').getAttribute('aria-busy'),'false');
   await page.screenshot({path:path.join(out,name+'-'+width+'-overview.png')});
   const perf=await page.evaluate(()=>{
    const before=JSON.stringify(computeConsolidatedPrices(filteredOvReports)),after=JSON.stringify(gxOverviewPriceRows());
    const cold=[],warm=[];for(let i=0;i<50;i++){let t=performance.now();computeConsolidatedPrices(filteredOvReports);cold.push(performance.now()-t);t=performance.now();gxOverviewPriceRows();warm.push(performance.now()-t);}
    return {equivalent:before===after,samples:50,coldP95:cold.sort((a,b)=>a-b)[47],warmP95:warm.sort((a,b)=>a-b)[47]};
   });assert(perf.equivalent);
   // Error is not an empty dataset, and a warm refresh keeps last confirmed values.
   await page.evaluate(()=>setSyncStatus('error','fixture failure'));
   assert.equal(await page.locator('#gxCoverage').getAttribute('data-state'),'stale');assert.equal(await page.locator('#gxReported').textContent(),'2');
   await page.locator('[data-tab="reports"]').click();await page.locator('[data-subrep="gas_analytics"]').click();await page.locator('#opsOpenGasOcrBtn').click();
   await page.locator('#gasOcrFileInput').setInputFiles({name:'bad.html',mimeType:'text/html',buffer:Buffer.from('<html>bad</html>')});
   assert.match(await page.locator('#gasOcrStatusText').textContent(),/صورة صالحة/);
   assert.equal(await page.locator('#runGasOcrBtn').isDisabled(),true);
   assert.equal(await page.locator('#gxGasFileMeta').isVisible(),false);
   await page.screenshot({path:path.join(out,name+'-'+width+'-file-rejected.png')});
   await page.evaluate(()=>showOpsLockOverlay());
   assert.equal(await page.locator('#gxReported').textContent(),'—');
   assert.equal(await page.locator('#gxGasProgress').isVisible(),false);
   assert.deepEqual(errors,[]);rows.push({browser:name,width,reads,perf,passed:true});
  }finally{await browser.close();}
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(rows));
})().catch(e=>{console.error(e);process.exitCode=1});
