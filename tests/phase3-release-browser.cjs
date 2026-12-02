'use strict';
// Real local-browser release checks. Never connect to Apps Script, Sheets or Gemini.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const {PDFDocument,StandardFonts,rgb,degrees}=require('pdf-lib');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'hosting-dist');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync(path.join(dist,'moit-build.json'),'utf8'));
const checks=[],failures=[];const check=(condition,label)=>{assert.ok(condition,label);checks.push(label)};
// Staff and baseline readers share this URL. Distinguish their actual
// request contract from history rather than counting all GETs together.
function classifyHistoryRequest(method,url,endpoint){
 const u=new URL(url),target=new URL(endpoint);
 if(u.origin!==target.origin||u.pathname!==target.pathname)return 'unrelated';
 if(method!=='GET')return 'write';
 const days=u.searchParams.getAll('days');
 if(days.length===1&&days[0]==='60')return 'history';
 if(days.length===0||(days.length===1&&days[0]==='30'))return 'background';
 return 'unexpected';
}
function assertHistoryNetwork(events){
 const hist=events.filter(e=>e.kind==='history');
 const illegal=events.filter(e=>!['history','background'].includes(e.kind));
 assert.equal(hist.length,1,'exactly one explicit history read: '+JSON.stringify(events));
 assert.equal(illegal.length,0,'no writes or unknown requests: '+JSON.stringify(events));
 assert.equal(hist[0].phase,'open','no history re-read during PDF: '+JSON.stringify(events));
}
function testHistoryNetworkContract(){
 const endpoint='http://127.0.0.1:8080/synthetic-history.json';
 const event=(method,query,phase)=>({kind:classifyHistoryRequest(method,endpoint+query,endpoint),phase,method,query});
 const good=[event('GET','?days=60&t=1','open'),event('GET','?t=2','export'),event('GET','?days=30&t=3','export')];
 assertHistoryNetwork(good);
 assert.throws(()=>assertHistoryNetwork([...good,event('GET','?days=60&t=4','export')]));
 assert.throws(()=>assertHistoryNetwork([...good,event('POST','?t=4','export')]));
 assert.throws(()=>assertHistoryNetwork([...good,event('GET','?days=999&t=4','export')]));
 assert.throws(()=>assertHistoryNetwork([...good,event('GET','?days=60&days=30','export')]));
 assert.throws(()=>assertHistoryNetwork(good.map(e=>({...e,phase:'export'}))));
}
testHistoryNetworkContract();
async function main(){
const expected=['index.html','ops.html','analytics-v54.js','hybrid-v54.js','closure-v54.js','auto-update-v54.js','ai-client-v54.7.js','manifest.json','manifest-ops.json','icon-192.png','icon-512.png','sw.js','moit-build.json'].sort();
check(JSON.stringify(fs.readdirSync(dist).sort())===JSON.stringify(expected),'public build allowlist');
for(const f of expected.filter(x=>!['sw.js','moit-build.json'].includes(x)))check(hash(fs.readFileSync(path.join(dist,f)))===manifest.files[f],'SHA256 '+f);
for(const f of ['index.html','ops.html','sw.js'])check(!fs.readFileSync(path.join(dist,f),'utf8').includes('__MOIT_BUILD_ID__'),'generated build ID '+f);
const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
const png=await pdf.embedPng(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf1sAAAAASUVORK5CYII=','base64'));
for(let i=0;i<4;i++){const p=pdf.addPage([400,500]);if(i!==1)p.drawText('PUBLIC SYNTHETIC GAS TABLE - PAGE '+(i+1)+' / QUANTITY 100', {x:20,y:450,size:10,font,color:rgb(0,0,0)});if(i===1||i===2)p.drawImage(png,{x:30,y:40,width:100,height:100});if(i===3)p.setRotation(degrees(90));}
const pdfBytes=Buffer.from(await pdf.save()),pdfDir=path.dirname(require.resolve('pdfjs-dist/build/pdf.js'));
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),name=u.pathname.slice(1)||'index.html';
 let p;
 if(name==='fixture.pdf'){res.writeHead(200,{'Content-Type':'application/pdf'});return res.end(pdfBytes)}
 if(name==='fixture.html'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<html lang="ar" dir="rtl"><script src="/pdf.js"></script><script src="/ai-client-v54.7.js"></script><body>Isolated real PDF.js check</body></html>')}
 if(['pdf.js','pdf.worker.js'].includes(name))p=path.join(pdfDir,name);else if(expected.includes(name))p=path.join(dist,name);
 if(!p){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':name.endsWith('.js')?'application/javascript':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(p));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
try{
for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 let browser;try{
 browser=await engine.launch({headless:true});
 const context=await browser.newContext({serviceWorkers:'block'}),blocked=[];
 await context.route('**/*',async route=>{const r=route.request(),u=new URL(r.url());
 if(u.origin===origin&&r.method()==='GET')return route.continue();
 // Allow public pinned dependency GETs only; no POSTs or Google API traffic.
 if(r.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();
 blocked.push({method:r.method(),host:u.hostname});return route.abort();
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(origin+'/fixture.html',{waitUntil:'load'});
 const result=await page.evaluate(async()=>{
 const bytes=await fetch('/fixture.pdf').then(r=>r.arrayBuffer());
 pdfjsLib.GlobalWorkerOptions.workerSrc='/pdf.worker.js';
 const d=await pdfjsLib.getDocument({data:bytes}).promise;
 const pages=await MoitAi547.prepareGasPdf(d,()=>true,pdfjsLib.OPS);
 return pages.map(p=>({id:p.id,route:p.route,text:p.text,jpeg:p.base64.startsWith('/9j/')}));
 });
 check(result.length===4&&result.every((p,i)=>p.id===i+1&&p.jpeg),'real PDF.js ordered JPEG pages '+name);
 check(result[0].text.includes('QUANTITY 100')&&!result[1].text.trim()&&result[2].text.includes('PAGE 3')&&result[3].text.includes('PAGE 4'),'real text/raster/mixed/rotated PDF '+name);
 check(errors.length===0,'real PDF.js page errors '+name);
 for(const filename of ['index.html','ops.html']){
  for(const [width,height] of [[360,800],[390,844],[768,1024],[1440,900],[1920,1080]]){
   errors.length=0;await page.setViewportSize({width,height});
   await page.goto(origin+'/'+filename,{waitUntil:'load',timeout:60000});
   await page.waitForFunction(file=>typeof MoitAi547==='object'&&typeof MoitAnalytics==='object'&&typeof pdfjsLib==='object'&&(file==='index.html'?document.getElementById('moit-compiled-tailwind')?.sheet?.cssRules.length>100:typeof tailwind==='object'),filename,{timeout:20000});
   if(filename==='index.html')await page.waitForFunction(()=>!!window.XLSX&&typeof window.html2canvas==='function'&&!!window.jspdf?.jsPDF&&typeof window.html2pdf==='function',null,{timeout:25000});
   const metrics=await page.evaluate(()=>({rtl:document.documentElement.dir==='rtl',overflow:document.documentElement.scrollWidth-innerWidth,ai:typeof MoitAi547.run,body:!!document.body}));
   check(metrics.rtl&&metrics.body&&metrics.overflow<=1,filename+' '+name+' '+width+'x'+height+' RTL/no horizontal overflow');
   if(filename==='index.html'){
    // Exercise the actual history button in the complete app, not private
    // functions inside initApp. Only the authenticated read is simulated.
    await page.waitForFunction(()=>typeof window.moitDownloadCommittedPdf==='function'&&document.querySelectorAll('.price-input').length>0,null,{timeout:20000});
    const rec={directorate:'المعلا',visitDate:'2026-11-29',reportId:'fixture-history',revision:2,prices:{},gasRows:[],extraDataJson:JSON.stringify({violations:{},actions:{},seizRows:[]}),violTotal:0,actTotal:0,gasTotal:0,notes:'تقرير سابق تجريبي'};
    const historyUrl=origin+'/synthetic-history.json';
    let phase='open';const historyEvents=[];
    const watch=req=>{
      const kind=classifyHistoryRequest(req.method(),req.url(),historyUrl);
      if(kind!=='unrelated')historyEvents.push({kind,phase,method:req.method(),query:new URL(req.url()).search});
      else if(req.method()!=='GET'&&req.method()!=='OPTIONS')historyEvents.push({kind:'write',phase,method:req.method(),host:new URL(req.url()).hostname});
    };
    page.on('request',watch);
    await context.route(historyUrl+'*',route=>{
      const req=route.request(),kind=classifyHistoryRequest(req.method(),req.url(),historyUrl);
      if(kind==='write'||kind==='unexpected')return route.fulfill({status:403,contentType:'application/json',body:'{"status":"error"}'});
      // Do not return historical report data to independent startup readers.
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'success',reports:kind==='history'?[rec]:[],evidenceRows:[],campaigns:[],campaignRows:[]})});
    });
    try{
      await page.evaluate(({rec,historyUrl})=>{
        const sel=document.getElementById('directorateSelect');sel.value=rec.directorate;
        document.getElementById('gsWebhookUrlInput').value=historyUrl;
        window.__moitDirSessions[rec.directorate]='synthetic-history-token';
        window.promptCloudPinBeforeSubmit=async()=>true;
        document.getElementById('visitDateInput').value='2026-12-01';
      },{rec,historyUrl});
      await page.locator('#openCloudHistoryBtn').evaluate(b=>b.click());
      const button=page.locator('[data-pdf-cloud-idx="0"]');
      await button.waitFor({state:'visible',timeout:15000});
      phase='export';
      await page.evaluate(async()=>{if(document.fonts)await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
      // Hold actual capture to inspect the live UI; reject deliberately
      // afterwards. Full raster success is independently required above.
      await page.evaluate(()=>{
        const main=document.querySelector('main'),btn=document.getElementById('sendToGsBtn'),card=document.querySelector('[data-pdf-cloud-idx]');
        const rect=n=>{const q=n.getBoundingClientRect();return [q.x,q.y,q.width,q.height]};
        const read=()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth,document.documentElement.scrollHeight,scrollX,scrollY,...rect(main),...rect(btn),...rect(card),document.documentElement.dir,document.body.getAttribute('style')];
        window.__pdfUiRead=read;window.__pdfUiBefore=read();
        window.__originalPdfCanvas=window.html2canvas;
        window.__captureReached=false;
        window.html2canvas=()=>new Promise((resolve,reject)=>{window.__captureReached=true;window.__finishPdfProbe=()=>reject(Error('INJECTED_UI_CAPTURE_FAILURE'))});
      });
      await button.evaluate(b=>b.click());
      await page.waitForFunction(()=>window.__captureReached===true,null,{timeout:20000});
      const stability=await page.evaluate(()=>{
        const root=document.getElementById('moitPdfProgress'),frame=document.querySelector('.moit-pdf-render-enclosure iframe'),card=document.querySelector('[data-pdf-cloud-idx]');
        const overlay=root?.getBoundingClientRect(),before=window.__pdfUiBefore,mid=window.__pdfUiRead();
        const valid=!!root&&!!frame&&frame.contentWindow.innerWidth===794&&root.querySelector('[role=progressbar]').getAttribute('aria-valuenow')==='0'&&overlay.width<=innerWidth+1&&overlay.height<=innerHeight+1&&card.disabled;
        return {valid,stable:JSON.stringify(before)===JSON.stringify(mid),before,mid};
      });
      check(stability.valid&&stability.stable,filename+' '+name+' '+width+' actual UI layout stable with isolated frame and overlay '+JSON.stringify(stability));
      await page.evaluate(()=>window.__finishPdfProbe());
      await page.waitForFunction(()=>!document.querySelector('#moitPdfProgress,.moit-pdf-render-enclosure')&&!document.querySelector('[data-pdf-cloud-idx]').disabled);
      check(await page.evaluate(()=>document.getElementById('visitDateInput').value==='2026-12-01'&&!document.getElementById('dirCloudHistoryModal').classList.contains('hidden')&&JSON.stringify(window.__pdfUiBefore)===JSON.stringify(window.__pdfUiRead())),filename+' '+name+' '+width+' actual UI cleanup, historical scope and draft preserved');
      if(width===390){
        // Positive full-app export after the deliberately failed capture.
        await page.evaluate(()=>{window.html2canvas=window.__originalPdfCanvas});
        let resolveDownload,timer;
        const event=new Promise(r=>{resolveDownload=r}),handler=d=>resolveDownload(d);
        page.on('download',handler);
        try{
          await button.evaluate(b=>b.click());
          const download=await Promise.race([event,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('actual history download missing')),90000)})]);
          const file=await download.path(),actual=await PDFDocument.load(fs.readFileSync(file));
          check(download.suggestedFilename().includes('2026-11-29')&&actual.getPageCount()>0&&actual.getPages().every(p=>Math.abs(p.getWidth()-595.28)<1&&Math.abs(p.getHeight()-841.89)<1),filename+' '+name+' actual full-app historical A4 PDF after retry');
          await page.waitForFunction(()=>!document.querySelector('#moitPdfProgress,.moit-pdf-render-enclosure')&&!document.querySelector('[data-pdf-cloud-idx]').disabled);
          check(await page.evaluate(()=>document.getElementById('visitDateInput').value==='2026-12-01'&&JSON.stringify(window.__pdfUiBefore)===JSON.stringify(window.__pdfUiRead())),filename+' '+name+' actual successful retry preserves screen and draft');
        }finally{clearTimeout(timer);page.off('download',handler)}
      }
      assertHistoryNetwork(historyEvents);
      check(true,filename+' '+name+' '+width+' history export read-only: '+JSON.stringify(historyEvents));
    }finally{
      await page.evaluate(()=>{if(window.__finishPdfProbe)window.__finishPdfProbe();if(window.__originalPdfCanvas)window.html2canvas=window.__originalPdfCanvas});
      page.off('request',watch);await context.unroute(historyUrl+'*');
    }
   }
   check(errors.length===0,filename+' '+name+' '+width+'x'+height+' uncaught errors');
   check(await page.locator('#moitBuildBadge,#moitSwUpdateBar,#moitSwUpdateLock').count()===0,filename+' '+name+' '+width+'x'+height+' no update UI');
  }
 }
 check(blocked.every(x=>x.method!=='POST'||x.host!=='generativelanguage.googleapis.com') ,'no unblocked provider access '+name);
 await context.close();
 }catch(e){failures.push({browser:name,error:String(e).slice(0,1000)});}finally{if(browser)await browser.close();}
}
}finally{await new Promise(r=>server.close(r))}
}
main().catch(e=>failures.push({error:String(e).slice(0,1000)})).finally(()=>{const result={checks,passed:checks.length,failed:failures.length,failures,realGeminiCalls:0,scope:'real PDF.js and actual frontend load/layout; external data APIs blocked; no authenticated live workflow'};console.log(JSON.stringify(result,null,2));if(failures.length)process.exitCode=1;});
