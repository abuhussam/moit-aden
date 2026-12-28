'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process'),{chromium,firefox}=require('playwright'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out=path.resolve('v343-evidence/v345-preview');fs.mkdirSync(out,{recursive:true});
const deps={'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
const reports=dirs.flatMap((directorate,i)=>Array.from({length:4},(_,j)=>{
 const date='2026-12-'+String(13+j).padStart(2,'0');
 return {directorate,visitDate:date,timestamp:date+'T10:00:00Z',reportId:'V345-'+i+'-'+j,revision:1,payloadHash:'V345-H-'+i+'-'+j,prices:{f1:35000+i*100,f2:38000+j*100},gasTotal:100,actTotal:4,violTotal:3,firmsCovered:8,visitAreas:Array.from({length:8},(_,k)=>'منطقة اختبار '+i+'-'+j+'-'+k).join('، '),notes:'ملاحظة اختبار '+j,extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9',actions:{a5:2,a6:2},seizRows:[{item:'سلعة اختبار '+i+'-'+j,size:'كرتون',qty:j,action:j%2?'إتلاف':'تحريز',date,firm:'منشأة اختبار '+i}]})};
}));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();try{
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce'}),requests=[],errors=[],warnings=[];
 await ctx.route('**/*',async route=>{
  const q=route.request(),u=new URL(q.url()),local=deps[u.pathname.split('/').pop()];
  if(q.method()==='GET'&&local)return route.fulfill({path:local,contentType:'application/javascript'});
  if(q.method()==='POST'&&u.hostname==='script.google.com'){
   const body=q.postDataJSON();requests.push(body.action);
   if(body.action==='read_data')return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',reports,fxObservations:[],evidenceRows:[],campaignRows:[],campaigns:[],exclusions:[],syncMeta:{days:body.days,scope:'all',complete:true}}});
  }
  return fixture(route);
 });
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.text().includes('MERGED_MIXED_PDF'))warnings.push(m.text());});p.on('dialog',d=>d.dismiss());
 await p.goto(origin+'/ops.html',{waitUntil:'load',timeout:90000});await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled&&window.jspdf&&window.html2canvas);
 assert.equal(await p.locator('#v345PdfLayout').inputValue(),'portrait');
 await p.evaluate(reports=>{
  allReports=opsNormalizeCloudReports(reports);window.__OPS_SYNC_META={days:'all',scope:'all',complete:true};gxCoverageState('success');refreshAllViews();switchTab('reports');switchSubReport('merged_exec');
  document.getElementById('mergedDateFrom').value='2026-12-13';document.getElementById('mergedDateTo').value='2026-12-16';document.getElementById('mergedPriceDate').value='';
  for(const c of document.querySelectorAll('[data-merged-pdf-section]'))c.checked=['kpis','narrative','districts','actions','chart','seizureSummary','seizureDetails','gasSummary','prices'].includes(c.dataset.mergedPdfSection);
  generateLocalMergedNarrative(true);
  window.__v345CaptureCount=0;const capture=window.html2canvas;window.html2canvas=function(...args){window.__v345CaptureCount++;return capture.apply(this,args);};
  window.__v345Plans=[];const planner=v549PdfSlices;v549PdfSlices=function(host,max,heads=[]){
   const slices=planner(host,max,heads),origin=host.getBoundingClientRect().top;
   const charts=[...host.querySelectorAll('.merged-chart-group')].map(g=>{const h=g.querySelector(':scope > .pdf-sec-title'),im=g.querySelector('img');if(!h||!im)return null;const a=Math.round(h.getBoundingClientRect().top-origin),b=Math.round(im.getBoundingClientRect().bottom-origin);return {span:b-a,kept:slices.some(s=>s.start<=a&&s.end>=b)};}).filter(Boolean);
   const rows=[...host.querySelectorAll('table.rep tr')].map(r=>{const a=Math.round(r.getBoundingClientRect().top-origin),b=Math.round(r.getBoundingClientRect().bottom-origin),head=r.closest('table').tHead?.getBoundingClientRect().height||0;return {h:b-a,head,kept:slices.some(s=>s.start<=a&&s.end>=b)};});
   window.__v345Plans.push({max,charts,rows,priceRows:host.querySelector('table.pr-print')?.tBodies[0].rows.length||0,contiguous:slices.every((s,i)=>s.end>s.start&&s.end-s.start+(s.header?.height||0)<=max&&(!i||s.start===slices[i-1].end))});return slices;
  };
 },reports);
 const results=[];
 for(const mode of ['portrait','landscape','mixed']){
  await p.locator('#v345PdfLayout').selectOption(mode);
  await p.evaluate(()=>{window.__v345Plans=[];openPdfPreview('اختبار معاينة V345','فترة اختبار',buildMergedExecutiveDocBody({pdf:true}),'v345-'+v345PdfLayout()+'.pdf');});
  const shape=await p.evaluate(()=>({layout:v345FrozenLayout,parts:mergedPdfParts(currentPdfHtml).map(x=>x.wide),rows:computeMergedExecutiveData().seizure.rows.length}));
  assert.equal(shape.layout,mode);assert.deepEqual(shape.parts,mode==='portrait'?[false,false]:mode==='landscape'?[true,true]:[true,false]);assert.equal(shape.rows,32);
  assert.match(await p.locator('#v345PdfStatus').textContent(),/معاينة المحتوى فقط/);
  await p.evaluate(()=>v345SetLayout(v345FrozenLayout==='portrait'?'mixed':'portrait'));
  assert.equal(await p.evaluate(()=>v345FrozenLayout),mode);
  await p.locator('#v345ExactPreviewBtn').click();
  await p.waitForFunction(()=>v345PdfCache&&!v345PdfBusy&&!document.getElementById('v345ExactPreview').hidden,null,{timeout:600000});
  const proof=await p.evaluate(async()=>{
   const c=v345PdfCache,frame=document.getElementById('v345PdfFrame').getAttribute('src'),link=document.getElementById('v345OpenPdf').getAttribute('href');
   const response=await fetch(frame);if(!response.ok)throw Error('PREVIEW_BLOB_UNREADABLE');
   const b=await response.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
   return {hash,pages:c.pages,url:c.url,frame,link,count:window.__v345CaptureCount,plans:window.__v345Plans};
  });
  assert.equal(proof.url,proof.frame);assert.equal(proof.url,proof.link);assert(proof.plans.length===2&&proof.plans.every(x=>x.contiguous&&x.charts.every(c=>c.span>x.max||c.kept)&&x.rows.every(r=>r.h>x.max-r.head-2||r.kept)));assert.equal(proof.plans.at(-1).priceRows,89);
  const [d]=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.evaluate(()=>downloadCurrentPdf())]);assert.equal(await d.failure(),null);const file=path.join(out,name+'-'+mode+'.pdf');await d.saveAs(file);const bytes=fs.readFileSync(file);assert.equal(sha(bytes),proof.hash);const pdf=await PDFDocument.load(bytes);
  const orientation=pdf.getPages().map(pg=>{assert(Math.abs(Math.min(pg.getWidth(),pg.getHeight())-595.28)<1&&Math.abs(Math.max(pg.getWidth(),pg.getHeight())-841.89)<1);return pg.getWidth()>pg.getHeight()?'L':'P';}).join('');
  assert.match(orientation,mode==='portrait'?/^P+$/:mode==='landscape'?/^L+$/:/^L+P+$/);assert.equal(pdf.getPageCount(),proof.pages);
  await p.locator('#v345ExactPreviewBtn').click();assert(await p.locator('#v345ContentPreview').isVisible());await p.locator('#v345ExactPreviewBtn').click();assert.equal(await p.evaluate(()=>window.__v345CaptureCount),proof.count);
  const [print]=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.evaluate(()=>printCurrentHtmlViaIframe())]);assert.equal(await print.failure(),null);const pf=path.join(out,name+'-'+mode+'-print.pdf');await print.saveAs(pf);assert.equal(sha(fs.readFileSync(pf)),proof.hash);assert.equal(await p.evaluate(()=>window.__v345CaptureCount),proof.count);
  execFileSync('pdftoppm',['-r','48','-png',file,path.join(out,name+'-'+mode+'-page')],{timeout:180000});
  const rasters=fs.readdirSync(out).filter(f=>f.startsWith(name+'-'+mode+'-page-')&&f.endsWith('.png'));assert.equal(rasters.length,pdf.getPageCount());for(const f of rasters){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let ink=0;for(let y=Math.ceil(im.height*.2);y<im.height*.89;y++)for(let x=0;x<im.width;x++){const k=(y*im.width+x)*4;if(Math.max(im.data[k],im.data[k+1],im.data[k+2])<150)ink++;}assert(ink>im.width*im.height*.0004,'blank page '+f);}
  await p.locator('#pdfCloseBtn').click();await p.waitForFunction(()=>!v345PdfCache&&!document.getElementById('v345PdfFrame').hasAttribute('src'));
  assert(await p.evaluate(async u=>{try{await fetch(u);return false;}catch(_){return true;}},proof.url));
  results.push({mode,orientation,pages:proof.pages,hash:proof.hash,byteParity:true,printParity:true,cacheReuse:true,revoked:true,plans:proof.plans});console.log('V345_PARITY_PASS',name,mode,proof.pages,orientation,proof.hash);
 }
 await p.locator('#v345PdfLayout').selectOption('landscape');await p.evaluate(()=>document.querySelector('[data-v568-command="save"]').click());
 await p.locator('#v345PdfLayout').selectOption('portrait');await p.evaluate(()=>document.querySelector('[data-v568-command="load"]').click());assert.equal(await p.locator('#v345PdfLayout').inputValue(),'landscape');
 await p.reload({waitUntil:'load'});await p.waitForFunction(()=>document.getElementById('v568ReportStudio')?.dataset.bound==='1');assert.equal(await p.locator('#v345PdfLayout').inputValue(),'landscape');
 assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);assert(!requests.some(a=>['report_upsert','write_data','delete_report'].includes(a)));
 fs.writeFileSync(path.join(out,name+'-results.json'),JSON.stringify({results,requests,errors,warnings},null,2));console.log('V345_ALL_PASS',name);
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});

