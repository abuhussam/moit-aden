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
   const gate=new Promise(r=>unblock=r),requested=[],errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await c.route('**/*',async route=>{
    const r=route.request(),u=new URL(r.url());
    if(r.method()!=='GET')return route.abort();
    if(u.origin===origin)return route.continue();
    if(/xlsx\.bundle|html2canvas\.min|jspdf\.umd|pdf\.min|html2pdf\.bundle/.test(u.pathname)){requested.push(u.pathname);await gate;return route.continue();}
    if(['cdn.tailwindcss.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();
    return route.abort();
   });
   await p.goto(origin+'/index.html',{waitUntil:'load',timeout:30000});
   await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===81&&moitQueueLoaded&&!window.__moitOutboxCorrupt);
   assert.equal(await p.evaluate(()=>typeof window.XLSX),'undefined','editor ready with Excel still blocked');
   await p.evaluate(()=>{const sel=document.getElementById('directorateSelect');sel.value='صيرة (كريتر)';sel.dispatchEvent(new Event('change'));const field=document.querySelector('.price-input');field.value='1250';field.dispatchEvent(new Event('input',{bubbles:true}));});
   assert.equal(await p.locator('#kpiPricedCount').textContent(),'1','actual input and KPI before optional libraries');
   const dl=p.waitForEvent('download',{timeout:30000});
   await p.locator('#exportExcelBtn').evaluate(b=>b.click());
   // Two consumers of the same library must share its in-flight request.
   const concurrent=p.evaluate(()=>window.moitOptionalLoad('xlsx'));
   await p.waitForFunction(()=>document.querySelectorAll('script[data-moit-optional="xlsx"]').length===1);
   unblock();
   assert.equal(await concurrent,true);
   const downloaded=await dl;assert.match(downloaded.suggestedFilename(),/\.xlsx$/);assert.equal(await downloaded.failure(),null);
   await p.waitForFunction(()=>!!window.XLSX&&typeof window.html2canvas==='function'&&!!window.jspdf?.jsPDF&&!!window.pdfjsLib&&typeof window.html2pdf==='function',null,{timeout:30000});
   assert.equal(requested.filter(x=>x.includes('xlsx.bundle')).length,1,'only one Excel request');
   assert.deepEqual(errors,[]);console.log('OPTIONAL_LIBRARY_BROWSER_PASS '+name);
   await c.close();
  }finally{unblock?.();await b.close();}
 }
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
