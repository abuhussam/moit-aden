'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const { chromium } = require('playwright');
(async()=>{
  const browser=await chromium.launch();
  const dir=path.resolve(process.env.MOIT_EVIDENCE||'price-evidence');
  fs.mkdirSync(dir,{recursive:true});
  try {
    for(const width of [320,360,393,768,1366]){
      const context=await browser.newContext({viewport:{width,height:800},offline:true});
      await context.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(pathToFileURL(path.resolve(process.env.MOIT_PORTABLE||'directorate-local-preview/index.html')).href);
      const prices=page.locator('.price-input');
      await prices.first().waitFor();
      await page.locator('[data-filter="prices"]').click();
      const initial=await prices.evaluateAll(es=>({count:es.length,autoZero:es.filter(e=>e.value==='0').map(e=>e.dataset.priceId),unnamed:es.filter(e=>!e.getAttribute('aria-label')&&!e.labels.length).length}));
      const first=prices.first();
      await first.fill('١٢٠٠٠');await first.press('Enter');
      await page.waitForFunction(()=>document.activeElement===document.querySelectorAll('.price-input')[1]);
      await first.scrollIntoViewIfNeeded();
      await page.screenshot({path:path.join(dir,width+'-price-entry.png')});
      const samples=await first.evaluate(async el=>{
        const out=[];
        for(let i=0;i<50;i++){
          const start=performance.now();el.value=String(12000+i);el.dispatchEvent(new Event('input',{bubbles:true}));
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));out.push(performance.now()-start);
        }return out;
      });
      const stats={initial,errors,sampleCount:samples.length,editTwoFrameP95:samples.sort((a,b)=>a-b)[47]};
      fs.writeFileSync(path.join(dir,width+'-price.json'),JSON.stringify(stats,null,2));
      assert.equal(initial.count,89);assert.deepEqual(errors,[]);
      if(!process.env.MOIT_CAPTURE_BASELINE){assert.deepEqual(initial.autoZero,[]);assert.equal(initial.unnamed,0);}
      await context.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
