'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const root=path.resolve(__dirname,'../hosting-dist'),files=new Set(fs.readdirSync(root));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!files.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream'});res.end(fs.readFileSync(path.join(root,n)));});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const b=await engine.launch();let unblock;
  try{
   const c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true,serviceWorkers:'block'}),p=await c.newPage();
   const gate=new Promise(r=>unblock=r),requested=[],errors=[],nav=[];
   p.on('framenavigated',f=>{if(f===p.mainFrame())nav.push(f.url());});
   p.on('dialog',d=>d.dismiss());
   p.on('pageerror',e=>errors.push(String(e)));
   await c.route('**/*',async route=>{
    const r=route.request(),u=new URL(r.url());
    if(r.method()!=='GET')return route.abort();
    if(u.origin===origin)return route.continue();
    if(/xlsx\.bundle|html2canvas\.min|jspdf\.umd|pdf\.min|html2pdf\.bundle/.test(u.pathname)){
      requested.push(u.pathname);await gate;
      const deps=[[/xlsx\.bundle/,'xlsx-js-style/dist/xlsx.bundle.js'],[/html2canvas\.min/,'html2canvas/dist/html2canvas.min.js'],[/jspdf\.umd/,'jspdf/dist/jspdf.umd.min.js'],[/pdf\.min/,'pdfjs-dist/build/pdf.min.js'],[/html2pdf\.bundle/,'html2pdf.js/dist/html2pdf.bundle.min.js']];
      const dep=deps.find(([re])=>re.test(u.pathname));
      return route.fulfill({path:require.resolve(dep[1]),contentType:'application/javascript'});
    }
    if(['cdn.tailwindcss.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();
    return route.abort();
   });
   await p.goto(origin+'/index.html',{waitUntil:'load',timeout:30000});
   await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===81&&moitQueueLoaded&&!window.__moitOutboxCorrupt);
   assert.equal(await p.evaluate(()=>typeof window.XLSX),'undefined','editor ready with Excel still blocked');
   // Cold startup must leave the editor responsive before initiating background work.
   // A real download demanded by the user still starts immediately, without waiting.
   const start=await p.evaluate(()=>({load:performance.getEntriesByType('navigation')[0].loadEventEnd,now:performance.now()}));
   if(start.now-start.load<1500)assert.equal(requested.length,0,'no background library requests during startup quiet window');
   await p.evaluate(()=>{const sel=document.getElementById('directorateSelect');sel.value='صيرة (كريتر)';sel.dispatchEvent(new Event('change'));const field=document.querySelector('.price-input');field.value='1250';field.dispatchEvent(new Event('input',{bubbles:true}));});
   assert.equal(await p.locator('#kpiPricedCount').textContent(),'1','actual input and KPI before optional libraries');
   // Register a rejection handler immediately and keep in-page async work in
   // the page; do not leave an unobserved cross-process evaluate promise.
   const dl=p.waitForEvent('download',{timeout:30000}).then(value=>({value}),error=>({error}));
   try{
    await p.evaluate(()=>{window.__xlsxJoined=null;void window.moitOptionalLoad('xlsx').then(x=>{window.__xlsxJoined=x;});document.getElementById('exportExcelBtn').click();});
    await p.waitForFunction(()=>document.querySelectorAll('script[data-moit-optional="xlsx"]').length===1);
    unblock();
    await p.waitForFunction(()=>window.__xlsxJoined===true,null,{timeout:25000});
   }catch(e){console.error('LIBRARY_NAV_DIAGNOSTIC',JSON.stringify({name,nav,requested,errors,url:p.url()}));throw e;}
   const outcome=await dl;if(outcome.error)throw outcome.error;const downloaded=outcome.value;assert.match(downloaded.suggestedFilename(),/\.xlsx$/);assert.equal(await downloaded.failure(),null);
   await p.waitForFunction(()=>!!window.XLSX&&typeof window.html2canvas==='function'&&!!window.jspdf?.jsPDF&&!!window.pdfjsLib&&typeof window.html2pdf==='function',null,{timeout:30000});
   assert.equal(requested.filter(x=>x.includes('xlsx.bundle')).length,1,'only one Excel request');
   assert.deepEqual(nav,[origin+'/index.html'],'no navigation during dependency load and export');assert.deepEqual(errors,[]);console.log('OPTIONAL_LIBRARY_BROWSER_PASS '+name);
   await c.close();
  }finally{unblock?.();await b.close();}
 }
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
