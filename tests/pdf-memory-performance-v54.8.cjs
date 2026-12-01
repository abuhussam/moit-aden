'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs');
const roots=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(roots.length,2);
const servers=roots.map(root=>http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!fs.readdirSync(root).includes(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,n)));}));
const image=new PNG({width:64,height:48});for(let i=0;i<image.data.length;i+=4){image.data[i]=80;image.data[i+1]=130;image.data[i+2]=200;image.data[i+3]=255;}
const png='data:image/png;base64,'+PNG.sync.write(image).toString('base64');
const stats=a=>{const s=[...a].sort((x,y)=>x-y);return {n:s.length,p50:s[Math.ceil(s.length*.5)-1],p95:s[Math.ceil(s.length*.95)-1]};};
async function run(engine,name,origin){
 const b=await engine.launch(),samples=[],heaps=[],dom=[],errors=[];
 try{
  const c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true,serviceWorkers:'block'});
  await c.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();return route.abort();});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
  await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===81&&typeof window.moitDownloadCommittedPdf==='function'&&typeof window.html2canvas==='function'&&!!window.jspdf?.jsPDF,null,{timeout:30000});
  await p.evaluate(async()=>{await document.fonts.ready;});
  const snap=await p.evaluate(()=>{const st=window.collectFullFormState();st.directorate='المعلا';st.visitDate='2026-12-01';st.prices=Object.fromEntries(Object.keys(st.prices).map((k,i)=>[k,i===0?0:i===1?'':1000+i]));st.notes='ملاحظات تجريبية';return st;});
  const payload={directorate:snap.directorate,visitDate:snap.visitDate,baseRevision:0,prices:snap.prices,usdSell:1234.56,gasTotal:0,gasStation:'محطة تجريبية',gasRows:[{agent:'وكيل تجريبي',qty:0,status:'صرف طبيعي'}],violationsTotal:1,actionsTotal:1,violatingFirms:1,firmsCovered:2,notes:'تقرير تجريبي لا يحتوي بيانات حقيقية',logRows:[{firm:'منشأة تجريبية',type:'مخالفة تجريبية',proc:'إجراء تجريبي',status:'قيد المتابعة',photos:[png,png]}],extraData:{violations:snap.violations,actions:snap.actions,seizRows:[]}};
  const cdp=name==='chromium'?await c.newCDPSession(p):null;
  const measureHeap=async()=>{if(cdp){await cdp.send('HeapProfiler.collectGarbage');heaps.push((await cdp.send('Runtime.getHeapUsage')).usedSize);dom.push(await cdp.send('Memory.getDOMCounters'));}};
  // Warm one full real PDF before measuring repeated export/restore retention.
  for(let i=0;i<4;i++){
   const op='PERF-PDF-'+i,body={...payload,operationId:op},receipt={status:'success',state:'COMMITTED',operationId:op,directorate:body.directorate,visitDate:body.visitDate,reportId:'REP-'+op,revision:1,payloadHash:'a'.repeat(64),auditLogged:true,evidenceFailedCount:0};
   const dl=p.waitForEvent('download',{timeout:90000}).then(value=>({value}),error=>({error}));
   const result=await p.evaluate(async({body,receipt})=>{const t=performance.now();const status=await window.moitDownloadCommittedPdf(receipt,body);return {status,ms:performance.now()-t};},{body,receipt});
   assert.equal(result.status,'download_requested','actual PDF export '+name+' '+i);
   const got=await dl;if(got.error)throw got.error;
   const bytes=fs.readFileSync(await got.value.path()),pdf=await PDFDocument.load(bytes);
   assert(pdf.getPageCount()>0);for(const page of pdf.getPages()){const {width,height}=page.getSize();assert(Math.abs(width-595.276)<1&&Math.abs(height-841.89)<1,'A4 dimensions');}
   if(i>0)samples.push({...result,pages:pdf.getPageCount(),bytes:bytes.length});
   await p.evaluate(async snap=>{for(let j=0;j<20;j++){window.applyFullFormState(snap);if(j%5===0)await new Promise(r=>requestAnimationFrame(r));}},snap);
   await p.waitForTimeout(150);
   assert.equal(await p.locator('.moit-pdf-render-enclosure,#moitPdfProgress').count(),0,'no retained PDF frame/overlay');
   await measureHeap();
  }
  assert.deepEqual(errors,[]);
  await c.close();
  return {summary:stats(samples.map(s=>s.ms)),samples,heapBytes:heaps,dom,scope:'4 actual PDF exports (1 warmup), 80 full restore cycles, post-GC Chromium heap; no production service'};
 }finally{await b.close();}
}
async function main(){
 await Promise.all(servers.map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));
 const urls=servers.map(s=>'http://127.0.0.1:'+s.address().port),evidence={},failures=[];
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const before=await run(engine,name,urls[0]),after=await run(engine,name,urls[1]);evidence[name]={before,after};
  assert.deepEqual(after.samples.map(x=>x.pages),before.samples.map(x=>x.pages),'PDF page counts equal');
  if(after.summary.p95>before.summary.p95*1.2&&after.summary.p95-before.summary.p95>500)failures.push(name+' substantial PDF timing regression (>20% and >500ms)');
  if(name==='chromium'){
   const h=after.heapBytes;assert.equal(h.length,4);
   if(h[1]>h[0]&&h[2]>h[1]&&h[3]>h[2]&&h[3]-h[0]>2*1024*1024)failures.push('Chromium sustained post-GC heap growth >2MiB in 3 consecutive blocks');
   if(after.dom[3].documents>after.dom[0].documents+1)failures.push('Chromium retained document count increased');
  }
  fs.writeFileSync('v548-pdf-memory.json',JSON.stringify({evidence,failures,limits:'Finite test only; no proof of universal zero leaks; 3 measured PDF exports per browser/version'},null,2));
  console.log(name,JSON.stringify({before:before.summary,after:after.summary,heap:after.heapBytes,failures}));
 }
 if(failures.length)throw Error(failures.join('; '));
 }finally{await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
