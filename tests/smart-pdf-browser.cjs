'use strict';
// Real Chromium/Firefox layout and PDF export, with synthetic public data only.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium,firefox}=require('playwright'),{PDFDocument,PDFName}=require('pdf-lib'),{PNG}=require('pngjs');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'hosting-dist'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const out=path.join(root,'pdf-acceptance');fs.mkdirSync(out,{recursive:true});
function buildTestSource(html){
function segment(a,b){const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,'source '+a);return html.slice(i,j)}
const names=['FLOUR_ITEMS','RICE_ITEMS','SUGAR_ITEMS','OIL_ITEMS','MILK_ITEMS','FISH1_ITEMS','FISH2_ITEMS','VEG_MEAT_ITEMS','POULTRY_ITEMS','FROZEN_POULTRY_ITEMS','VIOLATIONS_LIST','ACTIONS_LIST'];
const defs=names.map(n=>{const m=html.match(new RegExp('const '+n+'\\s*=\\s*\\[[\\s\\S]*?\\];'));assert(m,n);return m[0]}).join('\n');
return 'let districtHistoryPdfExport=null;\n'+defs+'\n'+html.split('\n').find(x=>x.startsWith('function moitEsc('))+'\n'+html.split('\n').find(x=>x.startsWith('function moitReceiptOK('))+'\n'+segment('    function parseNumStrict(','    function parseNum(val)')+'\n'+segment('    function fmtNum(val)','    // Feature 2:')+'\n'+segment('    function fmtDateDMY(','    function enhanceDateInputToDMY(')+'\n'+'\n(function initApp(){\n'+segment('      function formatUnitBadge(','      function generateFormattedWordHtml(')+'\n'+segment('      // BEGIN V5472_PAGINATION','      async function getA4ReportInnerHtml(')+'\n'+segment('      // BEGIN V55_COMMITTED_PDF','      // Print button & Official A4 Print Preview Modal')+'\n'+segment('      // BEGIN V5473_HISTORY_BRIDGE','      // END V5473_HISTORY_BRIDGE')+'\nwindow.pdfTest={archivedDistrictPdfSnapshot,beginDistrictPdfProgress,createDistrictPdfFrame,districtPdfDocument,districtPdfGeometry,buildFourA4PagesArray,buildMeasuredDistrictPages,paginateDistrictPdf,committedPdfSnapshot,downloadCommittedPdf,exportA4PdfFile,setCommittedForTest:(receipt,payload)=>{lastCommittedPdf={receipt,payload};},ids:['+names.slice(0,10).map(n=>'...'+n).join(',')+'].map(x=>x.id)};\n})();\n'+segment('    (function initDirCloudHistory() {','    window.addEventListener(\'DOMContentLoaded\', initApp);');
}
const src=buildTestSource(html),baseline=process.env.MOIT_BASELINE_HTML?buildTestSource(fs.readFileSync(process.env.MOIT_BASELINE_HTML,'utf8')):null;
const deps={'canvas.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'html2pdf.js':require.resolve('html2pdf.js/dist/html2pdf.bundle.min.js')};
const styles=Array.from(html.slice(0,html.indexOf('</head>')).matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi),m=>m[0]).join('\n');
const fixture='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>*,::before,::after{box-sizing:border-box}body{margin:0}table{border-collapse:collapse;text-indent:0}img{display:inline-block;max-width:100%}</style>'+styles+'<script src="/closure-v54.js"></script><script src="/analytics-v54.js"></script><script src="/canvas.js"></script><script src="/jspdf.js"></script><script src="/html2pdf.js"></script></head><body><style>.hidden{display:none!important}.flex{display:flex}</style><div id="testForm" style="width:100%;max-width:340px"><select id="directorateSelect"><option value="المعلا">المعلا</option></select><input id="visitDateInput" value="2099-01-01"><input id="unsavedField" value="UNSAVED-DRAFT"><button id="openCloudHistoryBtn">History</button><input id="gsWebhookUrlInput" value="/history.json"></div><div id="dirCloudHistoryModal" class="hidden"><button id="closeCloudHistBtn">Close</button><button id="cloudHistRefreshBtn">Refresh</button><span id="cloudHistStatusBadge"></span><div id="cloudHistListWrap"></div></div><p id="gsSuccessPdfStatus"></p><button id="retryCommittedPdfBtn" hidden>Retry PDF</button><div style="height:1300px"></div><script>window.showToast=(msg)=>{window.__lastToast=msg};window.getLocalTodayIso=()=>"2026-12-01";window.__histToken="fixture-token";window.moitDirSession=()=>window.__histToken;window.promptCloudPinBeforeSubmit=async()=>true;</script><script src="/pdf-test-source.js"></script></body></html>';
const server=http.createServer((req,res)=>{const key=new URL(req.url,'http://localhost').pathname.slice(1);if(req.method!=='GET'){res.writeHead(403);return res.end()}let data,type;if(key==='fixture.html'||key==='baseline.html'&&baseline){data=key==='baseline.html'?fixture.replace('/pdf-test-source.js','/pdf-test-baseline.js'):fixture;type='text/html; charset=utf-8'}else if(key==='pdf-test-source.js'||key==='pdf-test-baseline.js'&&baseline){data=key==='pdf-test-baseline.js'?baseline:src;type='application/javascript; charset=utf-8'}else if(deps[key]||['closure-v54.js','analytics-v54.js'].includes(key)){data=fs.readFileSync(deps[key]||path.join(dist,key));type='application/javascript'}else{res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(data)});
const checks=[],failures=[];const ok=(v,label)=>{assert.ok(v,label);checks.push(label);console.log('PASS '+label)};
// Generate a standards-compliant PNG rather than using a malformed hard-coded fixture.
const image=new PNG({width:64,height:48});
for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){const i=(y*image.width+x)*4;image.data[i]=x<32?28:220;image.data[i+1]=y<24?100:160;image.data[i+2]=150;image.data[i+3]=255}
const imageBytes=PNG.sync.write(image);
assert.equal(PNG.sync.read(imageBytes,{checkCRC:true}).width,64);
const png='data:image/png;base64,'+imageBytes.toString('base64');
const badPng='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf1sAAAAASUVORK5CYII=';
function payload(ids,stress){const prices=Object.fromEntries(ids.map((x,i)=>[x,i===0?0:i===1?'':1000+i]));return {operationId:stress?'stress':'sample',baseRevision:0,directorate:'المعلا',visitDate:'2026-12-01',usdSell:1579,usdBuy:1568,sarSell:413,sarBuy:410,visitAreas:'منطقة تجريبية عامة',visitActivities:'رصد الأسواق',visitIntro:('مقدمة نزول ميداني تجريبية تحتوي على وصف مفصل للأنشطة الرقابية ومتابعة أسعار السلع. ').repeat(stress?160:18)+' END-INTRO',gasStation:'محطة تجريبية',gasTotal:stress?5000:1100,violationsTotal:0,actionsTotal:0,violatingFirms:0,firmsCovered:9,prices,gasRows:Array.from({length:stress?50:11},(_,i)=>({agent:'GAS-'+i,loc:'مربع تجريبي '+i,phone:'',qty:100,status:'صرف طبيعي',notes:i===0&&stress?('تفاصيل طويلة للتغطية الميدانية. ').repeat(260)+' END-GAS':'ملاحظات'})),logRows:Array.from({length:stress?100:3},(_,i)=>({firm:'LOG-'+i,type:'مخالفة تجريبية',proc:'إجراء تجريبي',status:'قيد المتابعة',photos:i< (stress?4:1)?[png,png]:[]})),inspectorName:'معد التقرير التجريبي',directorName:'مدير المديرية التجريبي',notes:('ملاحظات وتوصيات تجريبية للاختبار. ').repeat(stress?220:10)+' END-NOTES',supplyStatus:'مستقر',extraData:{priceCatalogRevision:'v54.9',violations:{},actions:{},poultryStatus:{},seizRows:Array.from({length:stress?100:6},(_,i)=>({item:'SEIZ-'+i,firm:'منشأة تجريبية',qty:'1',action:'تحريز',date:'2026-12-01'}))}}}
function independentImage(pdf,w,h){return pdf.context.enumerateIndirectObjects().some(([,o])=>o.dict?.get(PDFName.of('Subtype'))?.toString()==='/Image'&&Number(o.dict.get(PDFName.of('Width'))?.toString())===w&&Number(o.dict.get(PDFName.of('Height'))?.toString())===h);}
function verifyRaster(pdf,file,count,label){const prefix=file.replace(/\.pdf$/,'');execFileSync('pdftoppm',['-r','72','-png',file,prefix],{timeout:120000});const files=fs.readdirSync(out).filter(n=>n.startsWith(path.basename(prefix)+'-')&&n.endsWith('.png'));ok(files.length===count,label+' all PDF pages rasterized');for(const f of files){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let maxTop=0,maxBottom=0;for(let y=0;y<im.height;y++){let gold=0;for(let x=0;x<im.width;x++){const q=(y*im.width+x)*4,r=im.data[q],g=im.data[q+1],b=im.data[q+2];if(r>140&&r<235&&g>95&&g<200&&b<110&&r>g+15&&g>b+35)gold++}if(y<im.height*.17)maxTop=Math.max(maxTop,gold);if(y>im.height*.90)maxBottom=Math.max(maxBottom,gold)}ok(maxTop>im.width*.5&&maxBottom>im.width*.5,label+' header/footer visible '+f)}}
async function committedDownload(page,p,receipt,label){
 let resolveDownload;const event=new Promise(resolve=>{resolveDownload=resolve}),handler=d=>resolveDownload(d);
 page.on('download',handler);
 let timer;
 try{
   const outcome=await page.evaluate(({p,receipt})=>pdfTest.downloadCommittedPdf(receipt,p),{p,receipt});
   ok(outcome==='download_requested',label+' real committed download: '+outcome);
   return await Promise.race([event,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' download event missing')),180000)})]);
 }finally{clearTimeout(timer);page.off('download',handler)}
}

async function historyExperience(page,ctx,name,origin){
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 const ids=await page.evaluate(()=>pdfTest.ids),p=payload(ids,false);
 const rec={...p,visitDate:'2026-11-29',reportId:'history-1',revision:2,prices:JSON.stringify(p.prices),gasRows:JSON.stringify(p.gasRows),extraDataJson:JSON.stringify(p.extraData),violTotal:p.violationsTotal,actTotal:p.actionsTotal};
 delete rec.logRows;
 const evidence=p.logRows.map((e,i)=>({...e,photos:[],photo1:i===0?'https://drive.google.com/file/d/fixture/view':'',directorate:rec.directorate,visitDate:rec.visitDate,reportId:rec.reportId,reportRevision:2}));
 evidence.push({...evidence[0],directorate:'صيرة',firm:'WRONG-DIR'}, {...evidence[0],reportRevision:1,firm:'WRONG-REV'}, {...evidence[0],visitDate:'2026-11-28',firm:'WRONG-DATE'});
 let reads=0,writes=0;
 const observe=req=>{if(req.method()!=='GET')writes++};
 page.on('request',observe);
 await ctx.route(origin+'/history.json*',route=>{reads++;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'success',reports:[rec],evidenceRows:evidence})})});
 try{
  await page.locator('#openCloudHistoryBtn').click();
  const button=page.locator('[data-pdf-cloud-idx="0"]');await button.waitFor();
  ok(await button.count()===1,name+' actual history card has PDF action');
  const snapshot=await page.evaluate(({rec,evidence})=>{const snap=pdfTest.archivedDistrictPdfSnapshot(rec,evidence);const frame=pdfTest.createDistrictPdfFrame();return pdfTest.buildMeasuredDistrictPages(snap,frame.host).then(pages=>({pages:pages.length,source:snap,visible:frame.host.textContent})).finally(()=>frame.dispose())},{rec,evidence});
  ok(snapshot.source.archive&&snapshot.source.state.visitDate==='2026-11-29'&&snapshot.source.state.prices[ids[0]]==='0'&&snapshot.source.state.prices[ids[1]]==='',name+' archive snapshot uses historical date/zero/missing');
  ok(snapshot.source.state.logRows.length===3&&!/WRONG-DIR|WRONG-REV|WRONG-DATE/.test(snapshot.visible)&&snapshot.visible.includes('Google Drive'),name+' historical evidence is scoped and unavailable images disclosed');
  ok(snapshot.source.totals.violTotal==='0'&&snapshot.source.totals.actTotal==='0',name+' archive totals use saved values');
  const legacy=await page.evaluate(({rec,evidence})=>{const x=pdfTest.archivedDistrictPdfSnapshot({...rec,extraDataJson:'{}',gasRows:null,gasTotal:null,violTotal:null,violationsTotal:null},evidence);let rejects=false;try{pdfTest.archivedDistrictPdfSnapshot({...rec,prices:'invalid JSON'},evidence)}catch(_){rejects=true}return {missing:x.totals.gasTotal==='غير مرصود'&&x.totals.violTotal==='غير مرصود',notice:x.state.archiveNotice.includes('غير متاحة'),rejects}},{rec,evidence});
  ok(legacy.missing&&legacy.notice&&legacy.rejects,name+' legacy missing values and malformed archives handled without invented data');
  await page.evaluate(()=>window.__histToken='expired');
  await button.click();
  ok(await page.evaluate(()=>!document.querySelector('#moitPdfProgress')&&window.__lastToast.includes('الجلسة')),name+' expired history session cannot export');
  await page.evaluate(()=>{window.__histToken='fixture-token';document.body.classList.add('dark-mode')});
  // Actual history action, intentional capture failure, then retry.
  await page.evaluate(()=>{window.__originalCanvas=window.html2canvas;window.html2canvas=async()=>{throw Error('INJECTED_ARCHIVE_FAILURE')}});
  await button.click();
  await page.waitForFunction(()=>!document.querySelector('#moitPdfProgress')&&!document.querySelector('[data-pdf-cloud-idx]').disabled);
  ok(await page.evaluate(()=>!document.querySelector('.moit-pdf-render-enclosure')&&window.__lastToast.includes('تعذر تنزيل سجل الرفع')),name+' history failure releases UI without re-send');
  await page.evaluate(()=>{
    window.scrollTo(0,Math.min(150,document.documentElement.scrollHeight-innerHeight));
    const b=document.querySelector('[data-pdf-cloud-idx]');
    const measure=()=>{const a=document.querySelector('#testForm').getBoundingClientRect(),q=b.getBoundingClientRect();return [document.documentElement.scrollWidth,document.documentElement.clientWidth,document.documentElement.scrollHeight,scrollX,scrollY,a.x,a.y,a.width,a.height,q.x,q.y,q.width,q.height,document.documentElement.dir,document.body.getAttribute('style')]};
    window.__layoutBefore=measure();window.__layoutDrift=[];window.__progressReads=[];
    const inspect=()=>{const now=measure();if(JSON.stringify(now)!==JSON.stringify(window.__layoutBefore))window.__layoutDrift.push(now)};
    window.__watchLayout=setInterval(inspect,15);
    window.html2canvas=async function(...args){
      const overlay=document.querySelector('#moitPdfProgress'),track=overlay?.querySelector('[role=progressbar]');
      window.__progressReads.push({value:Number(track?.getAttribute('aria-valuenow')),label:overlay?.querySelector('.mp-count')?.textContent,visible:!!overlay&&overlay.getBoundingClientRect().width===document.documentElement.clientWidth,reduced:overlay&&getComputedStyle(overlay.querySelector('.mp-orbit'),'::before').animationName==='none',locked:b.disabled});
      inspect();const canvas=await window.__originalCanvas(...args);inspect();return canvas;
    };
  });
  let resolveDownload;const event=new Promise(r=>resolveDownload=r),handler=d=>resolveDownload(d);page.on('download',handler);
  let timer;
  try{
    // DOM click avoids Playwright scrolling a second time after baseline.
    await button.evaluate(b=>b.click());
    await page.waitForSelector('#moitPdfProgress',{state:'visible'});
    await page.screenshot({path:path.join(out,name+'-history-progress.png')});
    const download=await Promise.race([event,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('history download missing')),180000)})]);
    const file=path.join(out,name+'-archive.pdf');await download.saveAs(file);
    await page.waitForFunction(()=>!document.querySelector('#moitPdfProgress,.moit-pdf-render-enclosure')&&!document.querySelector('[data-pdf-cloud-idx]').disabled);
    const pdf=await PDFDocument.load(fs.readFileSync(file));ok(pdf.getPageCount()===snapshot.pages&&download.suggestedFilename().includes('2026-11-29'),name+' real archive PDF uses selected record');
    verifyRaster(pdf,file,snapshot.pages,name+' archive');
    const info=await page.evaluate(()=>{clearInterval(window.__watchLayout);window.html2canvas=window.__originalCanvas;return {progress:window.__progressReads,drift:window.__layoutDrift,draft:document.querySelector('#unsavedField').value,date:document.querySelector('#visitDateInput').value,dir:document.documentElement.dir,history:!document.querySelector('#dirCloudHistoryModal').classList.contains('hidden'),scroll:[scrollX,scrollY],before:window.__layoutBefore}});
    ok(info.progress.length===snapshot.pages&&info.progress.every((v,i)=>v.visible&&v.reduced&&v.locked&&v.value===Math.floor(i*100/snapshot.pages)&&v.label.includes(i+' من '+snapshot.pages)),name+' genuine per-page progress, reduced motion and action lock');
    ok(info.drift.length===0&&info.scroll[0]===info.before[3]&&info.scroll[1]===info.before[4],name+' zero outer layout or scroll drift during archive capture');
    ok(info.draft==='UNSAVED-DRAFT'&&info.date==='2099-01-01'&&info.dir==='rtl'&&info.history,name+' unsaved form and history screen preserved');
    ok(reads===1&&writes===0,name+' historical download makes no additional read/write requests');
  }finally{clearTimeout(timer);page.off('download',handler);await page.evaluate(()=>{clearInterval(window.__watchLayout);if(window.__originalCanvas)window.html2canvas=window.__originalCanvas;document.body.classList.remove('dark-mode')});}
 }finally{page.off('request',observe);await ctx.unroute(origin+'/history.json*')}
}

async function run(name,engine,origin){const browser=await engine.launch({headless:true});try{const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'?r.continue():r.abort());const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/PDF_LAYOUT_REPACK|PDF_EXPORT_FAILED/.test(m.text()))console.log(name+' '+m.text())});await page.goto(origin+'/fixture.html',{waitUntil:'load'});await page.waitForFunction(()=>!!window.pdfTest&&!!window.jspdf&&!!window.html2canvas);
// Reproduce the exact application CSS conflict locally in both browsers, then
// assert that the new isolated frame does not inherit the responsive rule.
const responsive=await page.evaluate(async()=>{const t=document.createElement('table');t.style.cssText='font-size:11.5px;line-height:1.4;width:750px;border-collapse:collapse';t.innerHTML='<tbody>'+('<tr><td style="padding:6px 8px 10px;border:1px solid #ccc">نص عربي لتقرير ميداني تجريبي</td><td>بيان إجراء قانوني</td></tr>'.repeat(12))+'</tbody>';document.body.append(t);const isolated=pdfTest.createDistrictPdfFrame();try{isolated.host.append(t.cloneNode(true));const q=isolated.host.firstChild;return {outer:getComputedStyle(t).fontSize,isolated:q.ownerDocument.defaultView.getComputedStyle(q).fontSize,viewport:isolated.frame.contentWindow.innerWidth}}finally{t.remove();isolated.dispose()}});
ok(responsive.outer==='11px'&&responsive.isolated==='11.5px'&&responsive.viewport===794,name+' reproduces mobile CSS interference and proves isolated font/viewport');
const decoded=await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();return [i.naturalWidth,i.naturalHeight]},png);ok(decoded[0]===64&&decoded[1]===48,name+' generated evidence PNG decodes before pagination');
if(name==='firefox'){const rejected=await page.evaluate(async src=>{const i=new Image();i.src=src;try{await i.decode();return false}catch(_){return true}},badPng);ok(rejected,name+' original invalid-CRC fixture reproduces decode error');}
// Use the actual production paginator with additional synthetic report-only cases.
const adaptive=await page.evaluate(async ({png})=>{
 const ids=pdfTest.ids,receipt={status:'success',state:'COMMITTED',operationId:'adaptive',directorate:'المعلا',visitDate:'2026-12-01',reportId:'fixture-adaptive',revision:1,payloadHash:'a'.repeat(64),auditLogged:true,evidenceFailedCount:0};
 const image=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#123456';x.fillRect(1,1,w-2,h-2);return c.toDataURL('image/png')};
 const images=[image(480,720),image(720,480),image(420,420),png,'data:image/png;base64,AA=='];
 const p={...receipt,baseRevision:0,gasTotal:null,prices:Object.fromEntries(ids.map(id=>[id,1000])),gasRows:[{agent:'',loc:'',phone:'',qty:'',status:'صرف طبيعي',notes:''},{agent:'وكيل صفر',qty:0,status:'صرف طبيعي'},{phone:'0770000000',qty:'',notes:'جزئي'}],logRows:[{firm:'منشأة أ',type:'مخالفة',photos:images.slice(0,3)},{firm:'منشأة ب',type:'مخالفة',photos:images.slice(3)}],extraData:{priceCatalogRevision:'v54.9',violations:{},actions:{},seizRows:[]}};
 const frame=pdfTest.createDistrictPdfFrame();
 try{
  const snap=pdfTest.committedPdfSnapshot(receipt,p);const original=JSON.stringify(snap);
  await pdfTest.buildMeasuredDistrictPages(snap,frame.host);
  const rows=[...frame.host.querySelectorAll('.pdf-gas-record')],cards=[...frame.host.querySelectorAll('.pdf-evidence-card')];
  const refs=cards.map(c=>[...c.classList].find(k=>k.startsWith('pdf-evidence-ref-')));
  const ratio=cards.slice(0,4).every(c=>{const i=c.querySelector('img'),r=i?.getBoundingClientRect();return r&&Math.abs((r.width/r.height)/(i.naturalWidth/i.naturalHeight)-1)<=0.001});
  return {gas:rows.length===2&&rows[0].cells[4].textContent==='0'&&rows[1].cells[3].textContent==='0770000000'&&rows[1].cells[4].textContent==='غير مرصود',refs,ratio,unavailable:!!cards[4]?.querySelector('.pdf-evidence-unavailable'),sourceUnchanged:original===JSON.stringify(snap),geometry:[...frame.host.children].every(x=>pdfTest.districtPdfGeometry(x).ok)};
 }finally{frame.dispose()}
},{png});
ok(adaptive.gas&&adaptive.sourceUnchanged,name+' output-only blank gas suppression preserves explicit zero and partial record');
ok(adaptive.refs.join(',')==='pdf-evidence-ref-0-0,pdf-evidence-ref-0-1,pdf-evidence-ref-0-2,pdf-evidence-ref-1-0,pdf-evidence-ref-1-1'&&adaptive.ratio&&adaptive.unavailable&&adaptive.geometry,name+' mixed orientations, 3+ attachments, decode failure, reference order and aspect ratio');
// v56.4.1 real PDF output fixtures and full report layout assertions.
const dirs=['المنصورة','صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','دار سعد','البريقة'];
const ids=await page.evaluate(()=>pdfTest.ids);
const officialLogo=html.match(/<img\b[^>]*alt="شعار الجمهورية اليمنية"[^>]*>/)?.[0]?.match(/src="([^"]+)"/)?.[1];
assert.ok(officialLogo,'actual government logo in source');
async function installLogo(p){await p.evaluate(async src=>{const i=document.createElement('img');i.alt='شعار الجمهورية اليمنية';i.src=src;i.style.display='none';document.body.append(i);await i.decode();},officialLogo)}
const blank=()=>({agent:'',loc:'',phone:'',qty:0,status:'صرف طبيعي',notes:'',recordId:'technical'});
const gas=i=>({agent:'وكيل تجريبي '+(i+1),loc:'مربع تجريبي '+(i+1),phone:'0770000000',qty:i===0?0:100,status:i===0?'موقف':'صرف طبيعي',notes:i===0?'رصد توقف مؤكد':''});
const plans=[{n:0,label:'no-gas'},{n:1,label:'one-agent'},{n:5,label:'five-agents'},{n:10,label:'ten-agents'},{n:21,label:'twenty-one'},{n:50,label:'large-gas'},{n:1,label:'archive',archive:true},{n:2,label:'evidence-and-notes',photos:true}];
async function measureCase(p,snap){
 return p.evaluate(async snap=>{
  const frame=pdfTest.createDistrictPdfFrame(),before=JSON.stringify(snap),start=performance.now();
  try{
    const sourceStart=performance.now();const source=pdfTest.buildFourA4PagesArray(snap),sourceMs=performance.now()-sourceStart;
    const pages=await pdfTest.buildMeasuredDistrictPages(snap,frame.host),layoutMs=performance.now()-start;
    const all=[...frame.host.children],rows=[...frame.host.querySelectorAll('.pdf-gas-record')];
    const sections=all.flatMap(p=>[...p.querySelectorAll('.pdf-section-banner')].map(b=>b.textContent));
    const sectionCounts=all.map(p=>p.querySelectorAll('.pdf-section-09').length);
    const data=rows.map(r=>[...r.cells].map(c=>c.textContent));
    const totalRows=[...frame.host.querySelectorAll('.pdf-total')].filter(r=>r.closest('table')?.querySelector('.pdf-gas-record'));
    const gasBlocks=all.flatMap(p=>[...p.querySelectorAll('.pdf-gas-record')]);
    const gasHeader=gasBlocks.every(r=>r.closest('table').rows[0].querySelectorAll('th').length===6);
    const texts=all.map(p=>p.textContent).join('\n');
    return {pages:pages.length,rows:rows.length,data,sectionCounts,sections,totalRows:totalRows.length,gasHeader,sourceMs,layoutMs,sourceLength:source.join('').length,unchanged:before===JSON.stringify(snap),geometry:all.every(p=>pdfTest.districtPdfGeometry(p).ok),catalog:pdfTest.ids.every(id=>frame.host.querySelectorAll('.pdf-item-'+id).length===1),text:texts,logo:all.every(p=>p.children[0].querySelector('img')?.naturalWidth>0),emptyHeaders:[...frame.host.querySelectorAll('.pdf-page-body table')].filter(t=>t.rows.length===1&&t.rows[0].querySelectorAll('th').length>1).length,footers:all.every((p,i)=>p.lastElementChild.lastElementChild.textContent==='صفحة '+(i+1)+' من '+all.length)};
  }finally{frame.dispose()}
 },snap)
}
async function saveCase(p,snap,label,count){
 const start=Date.now();const downloadPromise=p.waitForEvent('download',{timeout:180000});
 const success=await p.evaluate(snap=>pdfTest.exportA4PdfFile(null,snap),snap);
 ok(success,label+' actual PDF export');const download=await downloadPromise;
 const file=path.join(out,label+'.pdf');await download.saveAs(file);
 const pdf=await PDFDocument.load(fs.readFileSync(file));
 ok(pdf.getPageCount()===count,label+' actual PDF page count');
 verifyRaster(pdf,file,count,label);
 return Date.now()-start;
}
await installLogo(page);
let prior=null;
if(baseline&&name==='chromium'){
 prior=await ctx.newPage();await prior.goto(origin+'/baseline.html',{waitUntil:'load'});await prior.waitForFunction(()=>!!window.pdfTest);await installLogo(prior);
}
const matrix=[];
for(let i=0;i<plans.length;i++){
 const plan=plans[i],dir=dirs[i],p=payload(ids,false);
 Object.assign(p,{directorate:dir,operationId:'render-fixture-'+plan.label,visitDate:'2026-12-09',gasStation:plan.n?'محطة روان':'محطة أخرى',gasTotal:plan.n?(plan.n-1)*100:0,gasRows:[...Array.from({length:plan.n},(_,j)=>gas(j)),...Array.from({length:Math.max(0,21-plan.n)},blank)],logRows:[],visitIntro:'*مقدمة النزول الميداني*\n**ملاحظات الرقابة**\nهذا تقرير تجريبي وليس بيانات إنتاجية.\n2 * 3 (مثال)',notes:plan.photos?('ملاحظات ميدانية طويلة للتأكد من استمرار النص على الصفحات. ').repeat(100):'ملاحظات اختبارية',supplyStatus:'مستقر',extraData:{...p.extraData,seizRows:[{action:'تحريز',date:'2026-12-09',qty:0}]}});
 if(plan.photos){p.logRows=[{firm:'منشأة تجريبية',type:'مخالفة',proc:'إجراء',status:'قيد المتابعة',photos:[png]}];p.gasRows[1].qty=null;p.gasRows[1].loc=('عنوان ميداني طويل للتأكد من الالتفاف ').repeat(6);}
 const receipt={status:'success',state:'COMMITTED',operationId:p.operationId,directorate:dir,visitDate:p.visitDate,reportId:'fixture-'+i,revision:1,payloadHash:'a'.repeat(64),auditLogged:true,evidenceFailedCount:0};
 // Direct snapshots and archive snapshots use exactly the same source projection.
 const snap=await page.evaluate(({p,receipt,archive})=>archive?pdfTest.archivedDistrictPdfSnapshot({...p,reportId:'archive-fixture',revision:1,extraDataJson:JSON.stringify(p.extraData)},[]):pdfTest.committedPdfSnapshot(receipt,p),{p,receipt,archive:!!plan.archive});
 if(!plan.archive&&!plan.photos){delete snap.operationId;} // direct report view, not a committed receipt
 const actual=await measureCase(page,snap),label=name+'-v5641-'+plan.label;
 ok(actual.rows===plan.n&&actual.data.every((r,j)=>r[0]===String(j+1)&&r[1]===gas(j).agent&&r[3]==='0770000000'),label+' exact rows/order/phone');
 ok(actual.sectionCounts.every(n=>n<=1)&&actual.sections.every(x=>!x.includes('تابع — تابع')),label+' one section heading per page');
 ok(actual.geometry&&actual.unchanged&&actual.catalog&&actual.footers&&actual.logo&&actual.gasHeader&&!actual.emptyHeaders,label+' geometry, source, catalog, logo and headers');
 ok(!actual.text.includes('*مقدمة')&&!actual.text.includes('**ملاحظات')&&actual.text.includes('2 * 3 (مثال)'),label+' safe Arabic narrative formatting');
 if(plan.n===0)ok(actual.text.includes('لم يتم رصد توزيع الغاز لهذا اليوم')&&!actual.text.includes('محطة أخرى')&&actual.totalRows===0,label+' missing gas without fabricated totals/station');
 else ok(actual.data[0][4]==='0'&&actual.totalRows===1,label+' observed zero and single total');
 if(plan.photos)ok(actual.data[1][4]==='غير مرصود'&&actual.text.includes('غير مكتملة'),label+' incomplete amount stays missing');
 if(i===0)ok(actual.text.includes('لم ترد سجلات إتلافات أو تحريزات')&&actual.text.includes('لم ترد سجلات مخالفات تفصيلية'),label+' empty sections with default dates use notices');
 let before=null,pdfMs=null,beforePdfMs=null;
 if(prior&&i===0){before=await measureCase(prior,snap);beforePdfMs=await saveCase(prior,snap,'chromium-v5641-before',before.pages);ok(before.rows===21&&actual.rows===0&&actual.pages<before.pages,label+' measured baseline reproduced and reduced');}
 if(name==='chromium'&&[0,1,2,5,6,7].includes(i))pdfMs=await saveCase(page,snap,label,actual.pages);
 matrix.push({label,dir,rows:actual.rows,pages:actual.pages,sourceMs:actual.sourceMs,layoutMs:actual.layoutMs,pdfMs,before:before?{rows:before.rows,pages:before.pages,sourceMs:before.sourceMs,layoutMs:before.layoutMs,pdfMs:beforePdfMs}:null});
}
if(prior)await prior.close();
fs.writeFileSync(path.join(out,name+'-v5641-matrix.json'),JSON.stringify(matrix,null,2));console.log('V5641_MATRIX '+JSON.stringify(matrix));
for(const [stress,width] of [[false,390],[true,390],[false,1440]]){const label=name+(stress?' stress':' sample')+' '+width;try{await page.setViewportSize({width,height:844});const ids=await page.evaluate(()=>pdfTest.ids);ok(ids.length===89&&new Set(ids).size===89,label+' catalog source');const p=payload(ids,stress);p.operationId+='-'+width;const receipt={status:'success',state:'COMMITTED',operationId:p.operationId,directorate:p.directorate,visitDate:p.visitDate,reportId:'fixture',revision:1,payloadHash:'a'.repeat(64),auditLogged:true,evidenceFailedCount:0};
const result=await page.evaluate(async({p,receipt})=>{const snap=pdfTest.committedPdfSnapshot(receipt,p);const isolated=pdfTest.createDistrictPdfFrame(),host=isolated.host;try{const pages=await pdfTest.buildMeasuredDistrictPages(snap,host);const all=Array.from(host.querySelectorAll('.moit-pdf-page'));
// Reproduce intrinsic image sizing on a new, initially undecoded clone of
// the actual production evidence card. Its reserved box must not change.
const card=host.querySelector('.pdf-evidence-card'),probe=card.cloneNode(true),imgs=Array.from(probe.querySelectorAll('img')),srcs=imgs.map(i=>i.getAttribute('src'));
for(const img of imgs)img.removeAttribute('src');host.append(probe);
const pre=probe.getBoundingClientRect().height;
for(let i=0;i<imgs.length;i++)imgs[i].src=srcs[i];
await Promise.all(imgs.map(i=>i.decode()));
const post=probe.getBoundingClientRect().height;
const aspectOk=i=>{const b=i.getBoundingClientRect();return b.width>0&&b.height>0&&b.width<=724.01&&b.height<=620.01&&Math.abs((b.width/b.height)/(i.naturalWidth/i.naturalHeight)-1)<=0.001;};
const stableEvidence=Math.abs(pre-post)<0.1&&imgs.every(aspectOk);
probe.remove();
const mountedEvidence=Array.from(host.querySelectorAll('.pdf-evidence-image')).every(i=>i.complete&&i.naturalWidth>0&&aspectOk(i));
const regionChecks=all.map(x=>{const num=x.lastElementChild.lastElementChild,original=num.textContent,initial=pdfTest.districtPdfGeometry(x);let stable=true;
for(const label of ['صفحة 1 من 9','صفحة 10 من 99','صفحة 100 من 999','صفحة 1000 من 9999']){
 num.textContent=label;const g=pdfTest.districtPdfGeometry(x);
 stable=stable&&g.ok&&g.bodyHeight===initial.bodyHeight&&g.footerHeight===initial.footerHeight&&g.headerHeight===initial.headerHeight;
}
num.textContent=original;return stable&&initial.ok&&Math.abs(initial.bodyHeight-912)<1&&Math.abs(initial.footerHeight-64)<1});
const first=all[0],block=first.children[1].lastElementChild,originalTransform=block.style.transform;block.style.transform='translateY(1200px)';const overflowDetected=!pdfTest.districtPdfGeometry(first).ok;block.style.transform=originalTransform;
const text=all.map(x=>x.textContent).join('');const countMarker=k=>Array.from(host.querySelectorAll('[class]')).filter(x=>x.classList.contains(k)).length;const geometry=all.map((x,i)=>{const body=x.children[1],b=body.getBoundingClientRect(),f=x.lastElementChild.getBoundingClientRect(),paper=x.getBoundingClientRect(),limit=Math.min(b.bottom,f.top)-13;const bad=Array.from(body.querySelectorAll('tr,td,th,img')).filter(n=>{const r=n.getBoundingClientRect();return r.bottom>limit+1||r.left<b.left-1||r.right>b.right+1}).map(n=>({tag:n.tagName,text:n.textContent.slice(0,50),bottom:n.getBoundingClientRect().bottom-limit}));return {page:i+1,scrollOverflow:body.scrollHeight-body.clientHeight,footerOverflow:f.bottom-paper.bottom,bodyOverflow:Math.max(0,...Array.from(body.children,n=>n.getBoundingClientRect().bottom-limit)),bad}});const noOverflow=geometry.every(g=>g.scrollOverflow<=1&&g.footerOverflow<=-1&&g.bodyOverflow<=0&&!g.bad.length);
const introFields=[...new Set(Array.from(host.querySelectorAll('[class*="pdf-intro-text-"]'),n=>Array.from(n.classList).find(c=>/^pdf-intro-text-\d+$/.test(c))))].map(k=>Array.from(host.querySelectorAll('.'+k),n=>n.textContent).join(''));
const rowText=(selector,cell)=>{const row=Array.from(host.querySelectorAll(selector)).find(r=>Array.from(r.cells).some(c=>c.textContent==='GAS-0'));if(!row)return '';const key=Array.from(row.classList).find(c=>/^pdf-row-\d+$/.test(c));return [row,...host.querySelectorAll('.pdf-cont-'+key)].map(r=>r.cells[cell]?.textContent||'').join('')};
const notesTableRows=Array.from(host.querySelectorAll('.pdf-notes tr'));const notesStart=notesTableRows.find(r=>r.cells.length===1&&r.cells[0].textContent.startsWith(p.notes.slice(0,25)));const notesKey=notesStart&&Array.from(notesStart.classList).find(c=>/^pdf-row-\d+$/.test(c));const notesText=notesKey?[notesStart,...host.querySelectorAll('.pdf-cont-'+notesKey)].map(r=>r.cells[0].textContent).join(''):'';
const introExact=introFields.includes(p.visitIntro),notesExact=notesText===p.notes,gasExact=rowText('.pdf-page-body tr',5)===p.gasRows[0].status+' — '+p.gasRows[0].notes;const price=id=>{const c=host.querySelector('.pdf-item-'+id)?.closest('td');return c?.nextElementSibling?.nextElementSibling?.textContent};return {stableEvidence,mountedEvidence,count:pages.length,ids:pdfTest.ids.every(id=>countMarker('pdf-item-'+id)===1),sections:Array.from({length:9},(_,i)=>!!host.querySelector('.pdf-section-'+String(i+1).padStart(2,'0'))).every(Boolean),gas:p.gasRows.every((g,i)=>host.querySelectorAll('.pdf-gas-'+i).length===1&&host.querySelector('.pdf-gas-'+i).cells[1].textContent===g.agent),log:p.logRows.every((g,i)=>host.querySelectorAll('.pdf-log-'+i).length===1&&host.querySelector('.pdf-log-'+i).cells[1].textContent===g.firm),seiz:p.extraData.seizRows.every((g,i)=>host.querySelectorAll('.pdf-seiz-'+i).length===1&&host.querySelector('.pdf-seiz-'+i).cells[1].textContent===g.item),evidence:host.querySelectorAll('.pdf-page-body img').length,regionStable:regionChecks.every(Boolean),overflowDetected,introExact,notesExact,gasExact,textEnds:{intro:text.includes('END-INTRO'),notes:text.includes('END-NOTES'),gas:!p.operationId.includes('stress')||text.includes('END-GAS')},geometry,noOverflow,footers:all.every((x,i)=>x.lastElementChild.lastElementChild.textContent==='صفحة '+(i+1)+' من '+all.length),zero:price(pdfTest.ids[0]),missing:price(pdfTest.ids[1])}}catch(err){return {error:String(err?.stack||err)}}finally{isolated.dispose()}},{p,receipt});
ok(!result.error,label+' measured report: '+(result.error||'OK'));
ok(result.ids&&result.sections,label+' all items and sections');ok(result.gas&&result.log&&result.seiz,label+' all record identifiers');ok(result.evidence===(stress?8:2),label+' all allowed evidence images');ok(result.stableEvidence,label+' evidence card invariant before/after decoding newly inserted images');ok(result.mountedEvidence,label+' every mounted evidence image decoded and occupies reserved box');console.log('DIAGNOSTICS '+label+' '+JSON.stringify({count:result.count,introExact:result.introExact,notesExact:result.notesExact,gasExact:result.gasExact,textEnds:result.textEnds,noOverflow:result.noOverflow,footers:result.footers,violations:result.geometry.filter(g=>g.scrollOverflow>1||g.footerOverflow>-1||g.bodyOverflow>0||g.bad.length)}));
ok(result.regionStable,label+' fixed A4 regions invariant for 1 to 4 digit page numbers');ok(result.overflowDetected,label+' injected out-of-bounds content rejected');ok(result.introExact,label+' exact full introduction reconstruction');ok(result.notesExact,label+' exact full notes reconstruction');ok(result.gasExact,label+' exact full gas note reconstruction');
ok(result.textEnds.intro,label+' intact intro ending');ok(result.textEnds.notes,label+' intact notes ending');ok(result.textEnds.gas,label+' intact gas ending');ok(result.noOverflow,label+' independent page and descendant geometry');ok(result.footers,label+' all page numbers');ok(result.zero==='غير مرصود'&&result.missing==='غير مرصود',label+' unobserved market prices never printed as zero');ok(result.count>4,label+' dynamic page count '+result.count);
if(!stress&&width===390){
 const outcome=await page.evaluate(async({p,receipt})=>{
   const original=window.html2canvas;window.html2canvas=async()=>{throw Error('INJECTED_CAPTURE_FAILURE')};
   try{return await pdfTest.downloadCommittedPdf(receipt,p)}finally{window.html2canvas=original}
 },{p,receipt});
 ok(outcome==='failed',label+' injected capture failure returns retryable failure');
 ok(await page.evaluate(()=>!document.querySelector('.moit-pdf-frame')),label+' failed capture releases frame');
 ok(await page.evaluate(()=>!document.querySelector('#moitPdfProgress,.moit-pdf-render-enclosure')),label+' failed capture releases overlay and enclosure');
}
if(!stress&&width===390){
 const blocked=await page.evaluate(async({p,receipt})=>{
   pdfTest.setCommittedForTest(receipt,p);
   const click=HTMLAnchorElement.prototype.click;
   HTMLAnchorElement.prototype.click=function(){if(this.href.startsWith('blob:'))throw Error('INJECTED_DOWNLOAD_BLOCK');return click.call(this)};
   try{return await pdfTest.downloadCommittedPdf(receipt,p)}finally{HTMLAnchorElement.prototype.click=click}
 },{p,receipt});
 ok(blocked==='failed',label+' automatic download blocked after generating valid bytes');
 // Call the actual manual button while the renderer is unavailable: the cached
 // verified PDF must download without regenerating or dispatching a report.
 await page.evaluate(()=>{window.__savedCanvas=window.html2canvas;window.html2canvas=async()=>{throw Error('MUST_NOT_REGENERATE')};document.querySelector('#retryCommittedPdfBtn').hidden=false});
 try{
   const event=page.waitForEvent('download',{timeout:30000});
   await page.locator('#retryCommittedPdfBtn').click();
   const manual=await event;
   const manualFile=path.join(out,name+'-manual-committed-recovery.pdf');await manual.saveAs(manualFile);
   const manualPdf=await PDFDocument.load(fs.readFileSync(manualFile));
   ok(manualPdf.getPageCount()===result.count,label+' manual gesture downloads cached complete PDF');
   ok(!(await page.locator('#retryCommittedPdfBtn').isHidden()),label+' manual download remains available after success');
 }finally{await page.evaluate(()=>{window.html2canvas=window.__savedCanvas})}
}
const download=await committedDownload(page,p,receipt,label);const file=path.join(out,label.replace(/ /g,'-')+'.pdf');await download.saveAs(file);const pdf=await PDFDocument.load(fs.readFileSync(file));ok(pdf.getPageCount()===result.count&&pdf.getPages().every(x=>Math.abs(x.getWidth()-595.28)<1&&Math.abs(x.getHeight()-841.89)<1),label+' actual PDF page count and A4');ok(independentImage(pdf,64,48),label+' independent evidence image XObject preserves source pixel dimensions');verifyRaster(pdf,file,result.count,label);ok(await page.evaluate(({p,receipt})=>pdfTest.downloadCommittedPdf(receipt,p),{p,receipt})==='already_requested',label+' no duplicate committed download');ok(await page.evaluate(()=>document.documentElement.dir==='rtl'&&!document.querySelector('.moit-pdf-frame,#moitPdfProgress,.moit-pdf-render-enclosure')),label+' clean mount and RTL preserved');}catch(err){failures.push({browser:name,case:label,error:String(err)});console.error(label,err)}}
try{await historyExperience(page,ctx,name,origin)}catch(err){failures.push({browser:name,case:'history experience',error:String(err)});console.error(name+' history experience',err)}
ok(errors.length===0,name+' no uncaught page errors '+errors.join(';'));await ctx.close();}finally{await browser.close()}}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){try{await run(name,engine,origin)}catch(e){failures.push({browser:name,error:String(e)});console.error(e)}}}finally{await new Promise(r=>server.close(r))}const report={passed:checks.length,failed:failures.length,checks,failures,scope:'actual production report builder, paginator and committed PDF renderer; synthetic data; real browser and PDF raster checks; no cloud writes'};fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(failures.length)process.exitCode=1})().catch(e=>{console.error(e);process.exitCode=1});
