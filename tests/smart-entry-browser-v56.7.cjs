'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const dist=path.resolve('hosting-dist'),allowed=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!allowed.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,n)));});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 fs.mkdirSync('smart-entry-acceptance',{recursive:true});
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();
  try{for(const width of [360,1366]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   const errors=[],posts=[];
   await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET')posts.push(r.method()+' '+u.origin);if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();return route.abort();});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.dismiss());
   try{
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&document.querySelector('#moit567PriceCount')?.textContent?.includes('89 غير مرصودة'));
   const fields=page.locator('.price-input');
   assert.equal(await fields.count(),89);
   const first=fields.nth(0),second=fields.nth(1);
   await first.fill('١٬٠٠٠');await first.press('Enter');
   assert.equal(await second.evaluate(e=>document.activeElement===e),true,'Enter goes to next price');
   await second.press('Shift+Enter');assert.equal(await first.evaluate(e=>document.activeElement===e),true);
   await first.locator('..').locator('.price-step-btn').last().click();
   await page.waitForFunction(()=>document.querySelector('.price-input').value==='1,100');
   assert.equal(await first.inputValue(),'1,100');
   await page.locator('#loadYesterdayPricesBtn').click();
   assert.equal(await first.inputValue(),'1,100','historical reference cannot overwrite today');
   await page.locator('#moit567PriceFilter').selectOption('observed');
   await page.waitForFunction(()=>document.querySelector('#moit567PriceCount').textContent.includes('1 مرصودة'));
   assert.equal(await second.isVisible(),false,'missing prices filtered');
   await page.locator('#moit567PriceFilter').selectOption('all');
   assert.equal(await second.isVisible(),true,'no deletion by filter');
   await second.fill('1,2');await page.locator('#moit567PriceFilter').selectOption('invalid');assert.equal(await second.isVisible(),true);
   await page.locator('#moit567PriceFilter').selectOption('all');await second.fill('');
   await page.locator('[data-filter="prices"]').click();
   await page.evaluate(()=>{
     const dir=document.getElementById('directorateSelect');dir.value='المعلا';
     document.getElementById('visitDateInput').value='2026-12-10';
     const event=new Event('change',{bubbles:true});dir.dispatchEvent(event);
   });
   const doPaste=async text=>{
     // Exercise the app's actual paste event handler with an explicit browser
     // clipboard payload; untrusted ClipboardEvent constructors can omit data.
     const result=await first.evaluate((el,text)=>{
       const dt=new DataTransfer();dt.setData('text/plain',text);
       const ev=new Event('paste',{bubbles:true,cancelable:true});
       Object.defineProperty(ev,'clipboardData',{value:dt});
       const readback=ev.clipboardData.getData('text/plain');
       el.dispatchEvent(ev);
       return {readback,cancelled:ev.defaultPrevented};
     },text);
     assert.equal(result.readback,text,'browser test clipboard fixture carries the full pasted content');
     assert.equal(result.cancelled,true,'multiline paste consumed by application handler');
   };
   const before=await first.inputValue();
   await first.focus();
   await page.locator('#moit567OpenPaste').click();
   await page.locator('#moit567PasteInput').fill('2000\n3000');
   await page.locator('#moit567PastePrepare').click();
   const debug=await page.evaluate(()=>({dir:document.getElementById('directorateSelect').value,date:document.getElementById('visitDateInput').value,hidden:document.getElementById('moit567PasteReview').hidden,preview:document.getElementById('moit567PasteText').textContent,toast:document.getElementById('toastText').textContent,visible:[...document.querySelectorAll('.price-input')].filter(x=>x.getClientRects().length).length,first:document.querySelector('.price-input').dataset.priceId}));
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),true,JSON.stringify({debug,errors}));
   assert.equal(await first.inputValue(),before,'preview does not modify');
   await page.locator('#moit567PasteApply').click();
   assert.equal(await first.inputValue(),'2000');assert.equal(await second.inputValue(),'3000');
   await page.locator('#moit567Undo').click();
   assert.equal(await first.inputValue(),before);assert.equal(await second.inputValue(),'');
   await page.locator('#moit567OpenPaste').click();
   await page.locator('#moit567PasteInput').fill('4000\n=1+1');
   await page.locator('#moit567PastePrepare').click();
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),false);
   assert.equal(await first.inputValue(),before);
   await page.locator('#moit567PasteClose').click();
   // Direct multiline paste must also be handled, independently of the explicit panel.
   await first.focus();await doPaste('2100\n3100');
   assert.equal(await page.locator('#moit567PasteReview').isVisible(),true,'direct paste preview');
   await page.locator('#moit567PasteCancel').click();
   assert.equal(await first.inputValue(),before);
   await page.screenshot({path:'smart-entry-acceptance/'+name+'-'+width+'-prices.png'});
   await page.locator('[data-filter="gas"]').click();
   const row=page.locator('#gasTbody tr').first(),qty=row.locator('.gas-qty');
   await row.locator('[data-moit567-qty="100"]').click();assert.equal(await qty.inputValue(),'100');
   await row.locator('[data-moit567-qty="150"]').click();assert.equal(await qty.inputValue(),'150','preset replaces instead of accumulating');
   await qty.press('Enter');assert.equal(await page.locator('#gasTbody .gas-qty').nth(1).evaluate(e=>document.activeElement===e),true);
   await page.evaluate(()=>{
      getGasAgentsForDirectorate=()=>[{name:'وكيل تجريبي واحد',addr:'عنوان تجريبي',phone:'770000001',source:'central',agentId:'TEST1'},{name:'وكيل تجريبي اثنان',addr:'عنوان ثان',phone:'770000002',source:'local'}];
      const st=document.getElementById('gasStationSelect');st.value=[...st.options].find(o=>o.value).value;
   });
   await page.locator('#moit567OpenAgents').click();
   const options=page.locator('#moit567AgentOptions input');assert.equal(await options.count(),2);
   await options.nth(0).check();await options.nth(1).check();
   await page.locator('#moit567AddAgents').click();
   const appended=page.locator('#gasTbody tr').last();assert.equal(await appended.locator('.gas-agent').inputValue(),'وكيل تجريبي اثنان');
   assert.equal(await appended.locator('.gas-phone').inputValue(),'770000002');assert.equal(await appended.locator('.gas-qty').inputValue(),'');
   await page.locator('#moit567OpenAgents').click();assert.equal(await page.locator('#moit567AgentOptions input:disabled').count(),2);await page.locator('#moit567CancelAgents').click();
   await page.screenshot({path:'smart-entry-acceptance/'+name+'-'+width+'-gas.png'});
   await page.locator('[data-filter="violations"]').click();
   await page.locator('#moit567QuickViolationType').selectOption('v2');
   await page.locator('#moit567QuickViolation').click();
   assert.equal(await page.locator('[data-viol-id="v2"]').inputValue(),'1');
   assert.equal(await page.evaluate(()=>document.activeElement.matches('.log-firm')),true,'opens existing violation detail');
   await page.keyboard.type('Fixture firm');
   await page.locator('#moit567ReviewJump').click();
   assert.equal(await page.locator('#moit567Review').isVisible(),true);
   assert.equal(await page.locator('#moit567ReviewRows button').count(),6);
   await page.locator('#moit567Tools summary').click();
   assert.equal(await page.locator('#exportExcelBtn').isVisible(),true);
   await page.locator('#moit567Tools summary').click();
   // Two pages in one browser context save divergent drafts. Reload must
   // recover the writer-specific snapshot rather than the last global pointer.
   await page.locator('[data-filter="prices"]').click();await first.fill('12345');
   const other=await context.newPage();other.on('pageerror',e=>errors.push(String(e)));
   await other.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
   await other.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
   await other.locator('.price-input').first().fill('54321');
   const saved=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('moit_v567_scoped_draft_v1_')).map(k=>JSON.parse(localStorage.getItem(k))).filter(s=>s.directorate==='المعلا'&&s.visitDate==='2026-12-10').map(s=>s.prices.f1));
   assert.ok(saved.includes('12345')&&saved.includes('54321'),'both writers durable');
   await page.reload({waitUntil:'load',timeout:60000});
   await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
   assert.equal(await page.locator('.price-input').first().inputValue(),'12,345','tab-specific reload');
   await other.close();
   assert.deepEqual(posts,[],'manual entry must not make network POSTs');
   assert.deepEqual(errors,[],'no browser exceptions');
   console.log('PASS '+name+' '+width+' keyboard, filter, reference, gas and network isolation');
   }finally{await context.close();}
  }}finally{await browser.close();}
 }
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
