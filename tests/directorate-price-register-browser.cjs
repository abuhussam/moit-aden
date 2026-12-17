'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright'),XLSX=require('xlsx-js-style'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs'),{execFileSync}=require('node:child_process');
const dist=path.resolve(process.env.MOIT_DIST||path.resolve(__dirname,'../hosting-dist')),out=path.resolve('price-register-acceptance');fs.mkdirSync(out,{recursive:true});
const allowed=new Set(fs.readdirSync(dist));
const deps={'/xlsx.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'/canvas.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'/jspdf.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'/chart.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname;const f=deps[n]||(allowed.has(n.slice(1))?path.join(dist,n.slice(1)):null);if(req.method!=='GET'||!f){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'application/javascript':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(f));});

async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();try{const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true,serviceWorkers:'block'});
 try{await ctx.route('**/*',async route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET')return route.abort();if(u.origin===origin)return route.continue();const file=u.pathname.split('/').pop();const map={'xlsx.bundle.js':'/xlsx.js','html2canvas.min.js':'/canvas.js','jspdf.umd.min.js':'/jspdf.js','chart.umd.min.js':'/chart.js'};if(map[file])return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(deps[map[file]])});if(['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();return route.abort();});
 const page=await ctx.newPage(),errors=[];let nativeWord=false;page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>nativeWord?d.accept():d.dismiss());
 await page.goto(origin+'/ops.html',{waitUntil:'load',timeout:90000});
 await page.waitForFunction(()=>typeof ALL_ITEMS!=='undefined'&&ALL_ITEMS.length===89&&window.XLSX&&window.jspdf&&window.html2canvas);
 if(process.env.V33_CLASSIFIED_PDF)console.log('Whole rial report tests',name,JSON.stringify(await require('./v33-report-rials.cjs')(page)));
 const fixture=await page.evaluate(()=>{
  const id=ALL_ITEMS[0].id;const mk=(d,date,price)=>normalizeReport({directorate:d,visitDate:date,reportId:d+'-'+date,revision:1,prices:{[id]:price},extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9'})});
  allReports=[mk(ADEN_8_DIRS[0],'2026-12-01',12345),mk(ADEN_8_DIRS[0],'2026-12-02',23456),mk(ADEN_8_DIRS[0],'2026-12-03',0),mk(ADEN_8_DIRS[1],'2026-12-03',34567)];
  window.__moitOpsToken='fixture-local';hideOpsLockOverlay();window.__OPS_SYNC_META={days:'all',truncated:false};
  document.getElementById('prFrom').value='2026-12-03';document.getElementById('prTo').value='2026-12-03';
  document.querySelector('[data-tab="price-register"]').click();
  const inspect=()=>({rows:document.querySelectorAll('#prMatrix tbody tr').length,cells:document.querySelectorAll('#prMatrix tbody td').length,missing:[...document.querySelectorAll('#prMatrix tbody td.pr-district')].filter(x=>x.textContent==='غير مرصود').length,first:[...document.querySelector('#prMatrix tbody tr').cells].map(x=>x.textContent)});
  const day=inspect();document.getElementById('prMode').value='all';document.getElementById('prFrom').value='2026-12-01';document.getElementById('prMode').dispatchEvent(new Event('change'));return {day,all:inspect(),details:document.querySelectorAll('#prDetails tbody tr').length,ids:ALL_ITEMS.map(x=>x.id)};
 });
 assert.equal(fixture.day.rows,89);assert.equal(fixture.day.cells,1246);assert.equal(fixture.day.missing,711);assert.equal(fixture.day.first[2],'غير مرصود');assert.match(fixture.day.first[3],/34,567/);
 assert.equal(fixture.all.missing,710);assert.match(fixture.all.first[2],/23,456/);assert.match(fixture.all.first[2],/2026-12-02/);assert.equal(fixture.details,3);assert.match(fixture.all.first[10],/23,456/);assert.match(fixture.all.first[11],/34,567/);assert.match(fixture.all.first[12],process.env.V33_CLASSIFIED_PDF?/^29,012$/:/^29,011\.5$/);assert.match(fixture.all.first[13],/تواريخ مختلفة/);
 const grab=async(fn,label)=>{const [d]=await Promise.all([page.waitForEvent('download',{timeout:180000}),page.evaluate(fn)]);assert.equal(await d.failure(),null);const bytes=fs.readFileSync(await d.path());assert.ok(bytes.length);fs.writeFileSync(path.join(out,name+'-'+label),bytes);await page.waitForFunction(()=>!window.MoitVisual551.busy());return bytes;};
 const bytes=await grab(()=>document.getElementById('prExcel').click(),'register.xlsx');const wb=XLSX.read(bytes,{type:'buffer'}),rows=XLSX.utils.sheet_to_json(wb.Sheets['كشف_الأسعار'],{header:1,defval:null}).slice(3);
 assert.equal(rows.length,89);assert.deepEqual(rows.map(r=>r[0]),fixture.ids);assert.equal(rows[0][4],23456);assert.equal(rows[0][5],34567);assert.equal(rows[0][6],'غير مرصود');assert.match(rows[0][12],/^23456\n/);assert.match(rows[0][13],/^34567\n/);assert.equal(rows[0][14],29011.5);assert.match(rows[0][15],/تواريخ مختلفة/);assert.equal(wb.Sheets['المؤشرات_الرقمية']['E4'].v,23456);assert.equal(XLSX.utils.sheet_to_json(wb.Sheets['جميع_القراءات'],{header:1}).slice(3).length,3);
 const word=await grab(()=>document.getElementById('prWord').click(),'register.doc');
 const wordInfo=await page.evaluate(s=>{const t=document.createElement('template');t.innerHTML=s;const rows=[...t.content.querySelectorAll('table.rep')];return {matrix:rows[0]?.querySelectorAll('tbody tr').length,details:rows[1]?.querySelectorAll('tbody tr').length,missing:rows[0]?.textContent.includes('غير مرصود')};},word.toString('utf8'));
 assert.equal(wordInfo.matrix,89);assert.equal(wordInfo.details,3);assert.equal(wordInfo.missing,true);assert.match(word.toString('utf8'),/mso-page-orientation: landscape/);assert.match(word.toString('utf8'),/متوسط السعر/);
 nativeWord=true;const docx=await grab(()=>document.getElementById('prWord').click(),'register.docx');nativeWord=false;
 const xml=execFileSync('unzip',['-p',path.join(out,name+'-register.docx'),'word/document.xml']).toString('utf8');assert.ok(docx.length>0&&xml.includes('w:orient="landscape"')&&xml.includes('متوسط السعر')&&xml.includes('23,456')&&xml.includes('w:tblHeader'));
 await page.evaluate(()=>document.getElementById('prPdf').click());
 await page.waitForFunction(()=>!!document.querySelector('#pdfPreviewPaper table.rep')&&!window.MoitVisual551.busy());
 const geometry=await page.evaluate(()=>{const t=document.querySelector('#pdfPreviewPaper table.rep');return {rows:t?.rows.length,width:t?.scrollWidth,available:t?.parentElement.clientWidth};});assert.equal(geometry.rows,90);assert.ok(geometry.width<=geometry.available+2,'PDF preview horizontal overflow '+JSON.stringify(geometry));
 if(process.env.V33_CLASSIFIED_PDF){assert.equal(await page.locator('#pdfPreviewPaper table.pr-print th').first().textContent(),'التصنيف');assert.equal(await page.locator('#pdfPreviewPaper .v33-price-category').count(),89);await require('./v33-price-raster-audit.cjs').install(page,89);}
 const pdfBytes=await grab(()=>document.getElementById('pdfDownloadBtn').click(),'register.pdf');if(process.env.V33_CLASSIFIED_PDF)await require('./v33-price-raster-audit.cjs').verify(page);await page.waitForFunction(()=>!window.MoitVisual551.busy());const pdf=await PDFDocument.load(pdfBytes);assert.ok(pdf.getPageCount()>=2);assert.ok(pdf.getPages().every(p=>Math.abs(p.getWidth()-841.89)<1&&Math.abs(p.getHeight()-595.28)<1));
 execFileSync('pdftoppm',['-r','48','-png',path.join(out,name+'-register.pdf'),path.join(out,name+'-page')],{timeout:120000});const images=fs.readdirSync(out).filter(n=>n.startsWith(name+'-page-')&&n.endsWith('.png'));assert.equal(images.length,pdf.getPageCount());for(const file of images){const im=PNG.sync.read(fs.readFileSync(path.join(out,file)));let ink=0;for(let j=0;j<im.data.length;j+=4)if(im.data[j]<215||im.data[j+1]<215||im.data[j+2]<215)ink++;assert.ok(ink>im.width*im.height*.005,'blank page '+file);}
 // Portrait multi-table regression: independently measure both table headers and inspect actual downloaded pages.
 const reportFixture=await page.evaluate(()=>{
  const a='<h3>الأسعار (نوفمبر 2026)</h3><table class="rep"><tr><th>الصنف</th><th>السعر الحالي</th><th>التاريخ</th></tr>'+Array.from({length:65},(_,i)=>'<tr><td>أرز شاهين '+(i+1)+' كجم</td><td>'+String(41500+i)+'</td><td>2026-12-07</td></tr>').join('')+'</table>';
  const b='<h3>الغاز والوكلاء</h3><table class="rep"><thead><tr><th>الوكيل</th><th>رقم الهاتف</th><th>الكمية</th></tr></thead><tbody>'+Array.from({length:65},(_,i)=>'<tr><td>وكيل '+(i+1)+'</td><td>0770000000</td><td>'+String(i)+'</td></tr>').join('')+'</tbody></table>';
  openPdfPreview('التقرير الشهري (نوفمبر 2026)','نموذج فحص التنسيق',a+b,'portrait-report.pdf');
  const paper=document.getElementById('pdfPreviewPaper'),tables=[...paper.querySelectorAll('table.rep')];
  const titleBlock=paper.querySelector('.report-title'),blocks=MoitClosure.htmlBlocks(paper.innerHTML,document);
  if(!titleBlock||!blocks.some(b=>b.role==='title'&&b.heading)||!blocks.some(b=>b.kind==='letterhead'))throw Error('v56.4 missing official report hierarchy in native Word');
  const fixture=MoitClosure.reportHtml('<div class="pdf-sec-title"><span>01</span><span>المؤشرات</span></div><table class="rep"><tr><th>البيان</th><th>القيمة</th></tr><tr><td>اسم المنشأة التجارية وملاحظات المراقب الميداني</td><td>0770000000</td></tr><tr class="total-row"><td>الإجمالي</td><td>0</td></tr></table>',document);
  const styled=MoitClosure.htmlBlocks(fixture,document);
  if(!styled[0].heading||styled[0].text!=='01 — المؤشرات'||!styled[1].rows[2].every(c=>c.total)||styled[1].rows[1][1].text!=='0770000000'||styled[1].rows[2][1].text!=='0')throw Error('v56.4 structure or data preservation');

  const original=v549PdfSlices;window.__reportPlan=[];v549PdfSlices=(...args)=>{const x=original(...args);window.__reportPlan=x.map(y=>({start:y.start,end:y.end,header:y.header?.id??null}));return x;};
  return {heads:tables.map(t=>t.tHead?.rows.length),rows:tables.map(t=>t.rows.length),numeric:[...tables[0].rows[1].cells].map(c=>[c.textContent,c.dir]),title:paper.querySelector('h3')?.textContent};
 });
 assert.deepEqual(reportFixture.heads,[1,1]);assert.deepEqual(reportFixture.rows,[66,66]);assert.equal(reportFixture.numeric[1][0],'41500');assert.equal(reportFixture.numeric[1][1],'ltr');assert.equal(reportFixture.numeric[2][0],'2026-12-07');assert.equal(reportFixture.title,'الأسعار — نوفمبر 2026');
 const portraitBytes=await grab(()=>document.getElementById('pdfDownloadBtn').click(),'portrait-report.pdf');
 const portrait=await PDFDocument.load(portraitBytes),portraitPlan=await page.evaluate(()=>window.__reportPlan);
 assert.equal(portrait.getPageCount(),portraitPlan.length);assert.ok(portrait.getPageCount()>=4);
 assert.ok(portrait.getPages().every(p=>Math.abs(p.getWidth()-595.28)<1&&Math.abs(p.getHeight()-841.89)<1));
 assert.ok(portraitPlan.some(p=>p.header===0)&&portraitPlan.some(p=>p.header===1),'each portrait table repeats its own heading');
 execFileSync('pdftoppm',['-r','48','-png',path.join(out,name+'-portrait-report.pdf'),path.join(out,name+'-portrait-page')],{timeout:120000});
 const portraitImages=fs.readdirSync(out).filter(n=>n.startsWith(name+'-portrait-page-')&&n.endsWith('.png')).sort((a,b)=>Number(a.match(/-(\d+)\.png$/)[1])-Number(b.match(/-(\d+)\.png$/)[1]));
 assert.equal(portraitImages.length,portraitPlan.length);
 for(const [i,part] of portraitPlan.entries()){
  const image=PNG.sync.read(fs.readFileSync(path.join(out,portraitImages[i])));
  let ink=0;for(let y=Math.floor(image.height*.06);y<Math.floor(image.height*.94);y++)for(let x=0;x<image.width;x++){const j=(y*image.width+x)*4;if(image.data[j]<215||image.data[j+1]<215||image.data[j+2]<215)ink++;}
  assert.ok(ink>image.width*image.height*.001,'portrait body is blank or footer-number only, page '+(i+1));
  if(part.header===null)continue;const im=PNG.sync.read(fs.readFileSync(path.join(out,portraitImages[i])));let found=false;for(let y=13;y<Math.min(49,im.height);y++){let navy=0;for(let x=0;x<im.width;x++){const j=(y*im.width+x)*4;if(im.data[j]<65&&im.data[j+1]<95&&im.data[j+2]>35&&im.data[j+2]<135)navy++;}if(navy>im.width*.55){found=true;break;}}assert.ok(found,'actual repeated navy header missing on portrait page '+(i+1));}
 console.log('PASS '+name+' portrait multi-table repeated headers, RTL numeric cells, exact rows and real PDF pixels');
 // Exercise actual print-frame construction; intercept only the OS print dialog.
 const printCheck=await page.evaluate(async()=>{
  const body=document.body,append=body.appendChild,original=currentPdfHtml,token=window.__moitOpsToken;
  let calls=0,frame=null,valid=false;
  body.appendChild=function(node){const r=append.call(this,node);if(node.tagName==='IFRAME'){frame=node;node.contentWindow.print=()=>{calls++;const d=node.contentDocument;valid=d.querySelectorAll('table.rep thead').length===2&&d.querySelector('.report-title')?.textContent.includes('نوفمبر');node.contentWindow.dispatchEvent(new Event('afterprint'));};}return r;};
  try{
   printCurrentHtmlViaIframe();
   for(let i=0;i<100&&!calls;i++)await new Promise(r=>setTimeout(r,100));
   const normal=calls===1&&valid;
   printCurrentHtmlViaIframe();currentPdfHtml=original+' ';
   for(let i=0;i<100&&frame?.isConnected;i++)await new Promise(r=>setTimeout(r,100));
   return {normal,staleBlocked:calls===1&&!frame?.isConnected};
  }finally{body.appendChild=append;currentPdfHtml=original;window.__moitOpsToken=token;if(frame?.isConnected)frame.remove();}
 });
 assert.deepEqual(printCheck,{normal:true,staleBlocked:true},'complete print frame and stale report rejection');

 await page.evaluate(()=>{document.getElementById('pdfPreviewModal').classList.add('hidden');document.getElementById('prMode').value='day';document.getElementById('prFrom').value='2026-12-04';renderPriceRegister();});
 assert.equal(await page.locator('#prMatrix tbody td.pr-district').filter({hasText:'غير مرصود'}).count(),712);
 await page.evaluate(()=>{const id=ALL_ITEMS[0].id;allReports=[100,100,100,180].map((price,i)=>normalizeReport({directorate:ADEN_8_DIRS[i],visitDate:'2026-12-04',reportId:'alert'+i,prices:{[id]:price},extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9'})}));renderPriceRegister();});
 const first=page.locator('#prMatrix tbody tr').first();assert.equal(await first.locator('td.pr-district.pr-alert').count(),1);assert.match(await first.locator('td.pr-low').innerText(),/100/);assert.match(await first.locator('td.pr-high').innerText(),/180/);assert.match(await first.locator('td.pr-avg').innerText(),/120/);assert.match(await first.locator('td.pr-note').innerText(),/80%/);assert.equal(await first.locator('td.pr-low small').count(),1);
 await page.screenshot({path:path.join(out,name+'-desktop.png')});
 await page.evaluate(()=>document.body.classList.add('dark-mode'));assert.equal(await first.locator('td.pr-district.pr-alert').count(),1);await page.screenshot({path:path.join(out,name+'-dark.png')});await page.evaluate(()=>document.body.classList.remove('dark-mode'));
 assert.equal(await page.locator('#prMatrix tbody td.pr-item').first().evaluate(e=>getComputedStyle(e).position),'sticky');
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>document.getElementById('tab-price-register').scrollIntoView());
 // Distinguish the commodity body cell from its header: the shared pr-item
 // class intentionally has different positioning in tbody and thead on phones.
 const layout=await page.evaluate(()=>{
   const sc=document.querySelector('#tab-price-register .pr-scroll');
   const cell=sc.querySelector('#prMatrix tbody td.pr-item');
   const head=sc.querySelector('#prMatrix thead th.pr-item');
   const district=sc.querySelector('#prMatrix tbody td.pr-district');
   if(!cell||!head||!district)throw Error('Price matrix geometry elements missing');
   const cs=getComputedStyle(cell),hs=getComputedStyle(head),ds=getComputedStyle(district);
   // CSSOM resolves relative auto insets to 0px in some engines. Measure
   // actual displacement instead of requiring a particular serialized inset.
   const original={x:sc.scrollLeft,y:sc.scrollTop};
   const measure=()=>({table:sc.querySelector('#prMatrix').getBoundingClientRect().x,body:cell.getBoundingClientRect().x,head:head.getBoundingClientRect().x,headY:head.getBoundingClientRect().y,cellY:cell.getBoundingClientRect().y});
   sc.scrollLeft=0;sc.scrollTop=0;const a=measure();
   sc.scrollLeft=-120;if(Math.abs(sc.scrollLeft)<80)sc.scrollLeft=120;
   const b=measure();const dx=b.table-a.table;
   sc.scrollTop=120;const c=measure();const dy=sc.scrollTop;
   sc.scrollLeft=original.x;sc.scrollTop=original.y;
   const movement={dx,bodyDx:b.body-a.body,headDx:b.head-a.head,dy,headDy:c.headY-b.headY,cellDy:c.cellY-b.cellY};
   return {viewport:document.documentElement.clientWidth,body:document.documentElement.scrollWidth,inner:sc.clientWidth,table:sc.scrollWidth,
     cellTag:cell.tagName,headTag:head.tagName,bodyPosition:cs.position,movement,
     headPosition:hs.position,headRight:hs.right,headTop:hs.top,headerPosition:getComputedStyle(document.querySelector('body > header')).position,
     districtWidth:district.getBoundingClientRect().width,districtRole:district.getAttribute('role'),districtTouch:ds.touchAction};
 });
 assert.ok(layout.table>layout.inner,'horizontal scrolling preserved');
 assert.equal(layout.cellTag,'TD');assert.equal(layout.headTag,'TH');
 assert.equal(layout.bodyPosition,'relative','mobile commodity body must not cover price targets');
 assert.ok(Math.abs(layout.movement.dx)>=80,'actual horizontal scroll '+JSON.stringify(layout.movement));
 assert.ok(Math.abs(layout.movement.bodyDx-layout.movement.dx)<=2,'commodity body follows table '+JSON.stringify(layout.movement));
 assert.ok(Math.abs(layout.movement.headDx-layout.movement.dx)<=2,'commodity heading follows table horizontally '+JSON.stringify(layout.movement));
 assert.equal(layout.headPosition,'sticky','mobile vertical heading must remain sticky');
 assert.equal(layout.headTop,'0px');
 assert.ok(layout.movement.dy>=80,'actual vertical scroll '+JSON.stringify(layout.movement));
 assert.ok(Math.abs(layout.movement.headDy)<=2&&Math.abs(layout.movement.cellDy+layout.movement.dy)<=2,'vertical heading stays pinned while rows move '+JSON.stringify(layout.movement));
 assert.equal(layout.headerPosition,'relative','page header must not cover price targets');
 assert.equal(layout.districtRole,'button');assert.ok(layout.districtWidth>=88,'district target width');
 assert.ok(layout.body<=layout.viewport+2,'page horizontal overflow '+JSON.stringify(layout));
 // Exercise actual user hit-testing separately from style contracts, without
 // forced clicks or replacing click with evaluate. The dedicated admin suite
 // additionally covers every district and both extreme rows at four sizes.
 const mobilePrice=page.locator('#prMatrix tbody tr').first().locator('td.pr-district').first();
 await mobilePrice.click();assert.equal(await page.locator('#v562CellDialog').isVisible(),true);
 assert.equal(await page.locator('#v562CellDir').inputValue(),await page.evaluate(()=>ADEN_8_DIRS[0]));
 // This export suite intentionally denies all POST transport, so only verify
 // opening/closing the editor here. The dedicated admin suite tests actual writes.
 await page.waitForFunction(()=>!document.getElementById('v562CellClose').disabled&&document.getElementById('v562CellStatus').textContent!=='جارٍ جلب البيانات...');
 await page.locator('#v562CellClose').click();assert.equal(await page.locator('#v562CellDialog').isVisible(),false);
 await page.screenshot({path:path.join(out,name+'-mobile.png')});
 // Exercise the actual RC4 monitor renderer and its new dedicated view with a synthetic session.
 await page.evaluate(()=>{
  const modal=document.getElementById('opsPinsModal');modal.classList.remove('hidden');modal.classList.add('flex');document.getElementById('opsAdminGateView').classList.add('hidden');document.getElementById('opsPinsUnlockedView').classList.remove('hidden');opsAdminView551('gemini');
  const ids=['gemini-project',...Array.from({length:7},(_,i)=>'gemini-project-'+(i+2)),'default-gemini-project'];
  const projects=ids.map((id,i)=>({id,scopeCount:1,model:'gemini-3-flash-preview',freeApproved:true,limits:{rpm:5,rpd:20,tpm:250000},usedRpm:i===0?null:0,usedRpd:i===0?null:3,usedTpm:i===0?null:800,activeWorkers:0,successCount:5,failureCount:2}));
  renderOpsGeminiMonitor542([],{dailyBlocked:true,configuredLimits:{rpm:5,rpd:20,tpm:100000,max:3},workerLimit:1,activeWorkers:0,projectRegistry:{mode:'PROJECT_AWARE_ACTIVE',registeredProjects:9,projects},telemetry:{completed:7,success:5,failed:2}},'gemini-3-flash-preview',Date.now());
 });
 assert.equal(await page.locator('#opsGeminiMonitor542 details[data-project-quota]').count(),9);
 assert.match(await page.locator('[data-project-quota="gemini-project"] summary').innerText(),/غرفة العمليات/);
 assert.match(await page.locator('[data-project-quota="gemini-project-5"] summary').innerText(),/التواهي/);
 await page.locator('[data-project-quota="gemini-project"] summary').click();assert.equal(await page.locator('[data-project-quota="gemini-project"] [aria-hidden="true"]').count(),3);
 await page.locator('[data-project-quota="gemini-project-2"] summary').click();assert.equal(await page.locator('[data-project-quota="gemini-project-2"] [role="progressbar"]').count(),3);
 assert.equal(await page.locator('#opsPinsManagePane').isVisible(),false);
 assert.equal(await page.locator('#opsGeminiCountdown551').count(),1);
 for(const [w,h] of [[360,640],[390,844],[768,1024],[1440,900]]){
   await page.setViewportSize({width:w,height:h});
   const g=await page.evaluate(()=>{const b=document.querySelector('#opsPinsModal>div').getBoundingClientRect(),p=document.getElementById('opsPinsUnlockedView');return {width:document.documentElement.clientWidth,x:b.x,right:b.right,panel:p.clientWidth,scroll:p.scrollWidth};});
   assert.ok(g.x>=-1&&g.right<=g.width+1&&g.scroll<=g.panel+2,'Gemini overflow '+JSON.stringify(g));
 }
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(out,name+'-gemini-studio.png')});
 await page.evaluate(()=>opsAdminView551('pins'));assert.equal(await page.locator('#opsGeminiPanel551').isVisible(),false);assert.equal(await page.locator('#opsPinsTabs551').isVisible(),true);
 await page.evaluate(()=>{document.getElementById('opsPinsModal').classList.add('hidden');opsAdminReset();});
 assert.equal(await page.locator('#opsGeminiMonitor542 [data-project-quota]').count(),0);
 // Real overlay lifecycle: pending, measured progress, duplicate rejection, cleanup, failure.
 await page.evaluate(()=>{window.fixtureCalls551=0;window.fixtureRelease551=null;window.fixturePromise551=MoitVisual551.run('download',()=>{window.fixtureCalls551++;return new Promise(r=>window.fixtureRelease551=r);},document.getElementById('prPdf'));});
 await page.waitForFunction(()=>window.fixtureRelease551!==null);
 assert.equal(await page.locator('#moitBusy551').isVisible(),true);
 assert.equal(await page.locator('#moitBusy551 [role="progressbar"]').getAttribute('aria-valuenow'),null);
 await page.evaluate(()=>{MoitVisual551.stage('صفحة 2 من 4',2,4);void MoitVisual551.run('word',()=>window.fixtureCalls551++);});
 assert.equal(await page.locator('#moitBusy551 [role="progressbar"]').getAttribute('aria-valuenow'),'50');assert.equal(await page.evaluate(()=>window.fixtureCalls551),1);
 await page.screenshot({path:path.join(out,name+'-busy-mobile.png')});
 await page.evaluate(async()=>{window.fixtureRelease551();await window.fixturePromise551;});
 assert.equal(await page.locator('#moitBusy551').count(),0);assert.equal(await page.locator('#prPdf').getAttribute('aria-busy'),null);
 assert.equal(await page.evaluate(async()=>{try{await MoitVisual551.run('word',()=>{throw Error('fixture');});}catch(e){return !MoitVisual551.busy()&&e.message==='fixture';}}),true);
 assert.equal(await page.locator('#moitBusy551').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS '+name+' actual UI, Excel, Word and PDF, empty 712 cells, Gemini studio, overlay and four viewports');
 }finally{await ctx.close();}}finally{await browser.close();}
 }}finally{server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
