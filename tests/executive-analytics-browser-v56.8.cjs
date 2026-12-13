'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium,firefox}=require('playwright'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs'),{execFileSync}=require('node:child_process');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out=path.resolve('merged-executive-pdf-acceptance');fs.mkdirSync(out,{recursive:true});
const deps={'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
const browser=await engine.launch();try{const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce'});
await ctx.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),f=deps[u.pathname.split('/').pop()];if(req.method()==='GET'&&f&&['cdn.jsdelivr.net','cdnjs.cloudflare.com'].includes(u.hostname))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(f)});return fixture(route);});
const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());
await p.goto(origin+'/ops.html',{waitUntil:'load'});await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled);
const result=await p.evaluate(()=>{
 const zeros=()=>Object.fromEntries(Array.from({length:8},(_,n)=>['a'+(n+1),'0']));
 const acts=[2,5,3,2,9,2,0,15],viols=[4,1,3,2,4,1,3,6];
 const first=ALL_ITEMS[0].id,second=ALL_ITEMS[1].id,third=ALL_ITEMS[2].id;
 allReports=ADEN_8_DIRS.map((directorate,n)=>{
 const actions=zeros();actions[n===0?'a8':n===1?'a4':'a1']=String(acts[n]);
 const prices=n===0?{[first]:34900,[second]:100,[third]:50}:n===1?{[first]:38600,[second]:100}:{};
 const extra={priceCatalogRevision:'v54.9',...(n===7?{}:{actions})};
 return normalizeReport({directorate,visitDate:n===0?'2026-12-06':'2026-12-10',reportId:'MERGED-'+n,revision:1,prices,extraDataJson:JSON.stringify(extra),actTotal:acts[n],violTotal:viols[n],usdSell:1488.05,sarSell:503.5,firmsCovered:5,gasTotal:100});
 });
 document.getElementById('mergedDateFrom').value='2026-12-06';document.getElementById('mergedDateTo').value='2026-12-10';
 switchTab('reports');switchSubReport('merged_exec');generateLocalMergedNarrative(true);

 const studio=document.getElementById('v568ReportStudio'),sp=document.getElementById('v568Preset'),sc=()=>[...studio.querySelectorAll('[data-merged-pdf-section]')],count=()=>Number(document.getElementById('v568Total').textContent),choose=v=>{sp.value=v;sp.dispatchEvent(new Event('change',{bubbles:true}));},command=(k,scope=studio)=>scope.querySelector('[data-v568-command="'+k+'"]').click();
 if(sc().length!==34||count()!==7)throw Error('studio initial selection');
 choose('gas');if(count()!==6||!mergedPdfSectionOptions().gas||mergedPdfSectionOptions().prices)throw Error('auto preset');
 const basic=studio.querySelector('[data-rs-group=basic]');command('groupAll',basic);if(count()!==12||sp.value!=='custom'||basic.querySelector('.rs-count').textContent!=='8 / 8')throw Error('group selection');
 command('groupNone',basic);if(count()!==4)throw Error('group clear');
 command('all');if(count()!==34||studio.querySelectorAll('.rs-option.is-selected').length!==34)throw Error('select all state');
 command('none');if(count()!==0||!studio.querySelector('[data-v568-command=preview]').disabled)throw Error('empty state');
 command('expand');if([...studio.querySelectorAll('[data-rs-group]')].some(g=>!g.open))throw Error('expand all');
 command('collapse');if([...studio.querySelectorAll('[data-rs-group]')].some(g=>g.open))throw Error('collapse all');
 choose('official');basic.open=true;
 if(count()!==7||studio.querySelector('[role=progressbar]').getAttribute('aria-valuenow')!=='7')throw Error('restore official');
 const d=computeMergedExecutiveData(),word=buildMergedExecutiveDocBody(),pdf=buildMergedExecutiveDocBody({pdf:true});
 const box=document.createElement('div');box.innerHTML=pdf;
 const prose=box.querySelector('.merged-narrative-section').textContent;
 const bidiTokens=[...box.querySelectorAll('.merged-narrative-section .merged-ltr-token')];
 const bidi=bidiTokens.length>20&&bidiTokens.every(t=>t.dir==='ltr'&&t.style.display==='inline-block'&&t.textContent.startsWith('(')&&t.textContent.endsWith(')'));
 const cleanProse=!/\((?:0|—)\) (?:منشأة|أسطوانة|مخالفة|إجراء)|مصرحًا به|دون افتراض اكتمال/.test(prose)&&prose.includes('المديريات الثماني');
 const annex=box.querySelector('.merged-exec-annex'),reg=mergedPdfDayRegister(d);
 document.getElementById('prFrom').value='2026-12-10';document.getElementById('prMode').value='day';
 const standalone=priceRegisterData();
 const matrix=annex.querySelector('table.pr-print');
 const firstRow=matrix.tBodies[0].rows[0],secondRow=matrix.tBodies[0].rows[1],thirdRow=matrix.tBodies[0].rows[2];
 const exact=Array.from(matrix.tBodies[0].rows).every((row,i)=>standalone.rows[i].cells.every((c,j)=>row.cells[j+2].textContent===(c.latest?priceRegisterNumber(c.latest.value):'غير مرصود')));
 const forbidden=/أدنى سعر|أعلى سعر|متوسط السعر|ملاحظات|تنبيه|Gemini|ذكاء اصطناعي|لقطة/.test(annex.textContent)||box.querySelector('.merged-actions-matrix').textContent.includes('مطابق')||!!box.querySelector('.merged-gas-section');
 document.getElementById('mergedPriceDate').value='2026-12-06';
 document.getElementById('mergedPriceDate').dispatchEvent(new Event('change'));
 const chosenBox=document.createElement('div');chosenBox.innerHTML=buildMergedExecutiveDocBody({pdf:true});
 const chosen=chosenBox.querySelector('.pr-print tbody tr');
 const alternate=chosen.cells[2].textContent==='34,900'&&chosen.cells[3].textContent==='غير مرصود'&&chosenBox.textContent.includes(fmtDateDMY('2026-12-06'))&&computeMergedExecutiveData().totActs===d.totActs;
 document.getElementById('mergedPriceDateReset').click();
 const reset=document.getElementById('mergedPriceDate').value==='';
 const chartGroup=box.querySelector('.merged-chart-group');
 const chartGrouped=!!chartGroup?.querySelector('.pdf-sec-title')&&!!chartGroup?.querySelector('.merged-enforcement-chart img');
 const controls=[...document.querySelectorAll('[data-merged-pdf-section]')];
 const defaults=controls.map(c=>c.checked);controls.forEach(c=>c.checked=c.dataset.mergedPdfSection==='gas');
 const gasBox=document.createElement('div');gasBox.innerHTML=buildMergedExecutiveDocBody({pdf:true});
 const optional=!!gasBox.querySelector('.merged-gas-section')&&!gasBox.querySelector('.merged-exec-annex,.merged-actions-matrix,.merged-districts-matrix,.merged-enforcement-chart,.merged-narrative-section')&&mergedPdfParts('<div>'+gasBox.innerHTML+'</div>').length===1;
 controls.forEach((c,i)=>c.checked=defaults[i]);
 const signatureOk=container=>{
   const sig=container.querySelectorAll('.merged-exec-signatures');
   if(sig.length!==1)return false;
   const cells=sig[0].querySelectorAll('td');
   return cells.length===2&&cells[0].children[0]?.textContent==='خالد عبدالناصر عماد'&&cells[0].children[1]?.textContent==='مدير غرفة العمليات'&&cells[1].textContent.includes('عمر محمد عباد')&&cells[1].textContent.includes('مدير إدارة الأسواق')&&cells[1].textContent.includes('وحماية المستهلك')&&sig[0].parentElement.lastElementChild===sig[0];
 };
 const gasSummary=box.querySelector('.merged-gas-summary-matrix');
 const gasSeparate=box.querySelector('.merged-districts-matrix thead tr').cells.length===6&&!box.querySelector('.merged-districts-matrix thead').textContent.includes('الغاز')&&gasSummary?.tBodies[0].rows.length===9&&Array.from(gasSummary.tBodies[0].rows).slice(0,8).every((r,i)=>r.cells[1].textContent===fmtNum(d.byDir[i].gas))&&gasSummary.tBodies[0].rows[8].cells[1].textContent===fmtNum(d.totGas)&&!gasBox.querySelector('.merged-gas-summary-matrix');
 const gasToggle=controls.find(c=>c.dataset.mergedPdfSection==='gasSummary');gasToggle.checked=false;
 const hiddenGas=document.createElement('div');hiddenGas.innerHTML=buildMergedExecutiveDocBody({pdf:true});
 const gasToggleOk=!hiddenGas.querySelector('.merged-gas-summary-matrix')&&!!hiddenGas.querySelector('.merged-districts-matrix')&&!!hiddenGas.querySelector('.merged-exec-annex');gasToggle.checked=true;
 const signatureChecks=signatureOk(box)&&signatureOk(gasBox)&&!!annex.querySelector('.merged-exec-signatures')&&!box.querySelector('.merged-exec-main .merged-exec-signatures');
 const same=JSON.stringify(reg)===JSON.stringify(standalone);
 const missing=mergedPdfDayRegister({...d,t:'2026-12-09'}).observed;
 const actions=Array.from(box.querySelectorAll('.merged-actions-matrix tbody tr')).map(r=>Array.from(r.cells).map(c=>c.textContent));
 return {firstOld:firstRow.cells[2].textContent,firstNew:firstRow.cells[3].textContent,secondNew:secondRow.cells[3].textContent,thirdOld:thirdRow.cells[2].textContent,prices:matrix.tBodies[0].rows.length,cols:matrix.tHead.rows[0].cells.length,exact,same,forbidden,alternate,reset,optional,cleanProse,bidi,chartGrouped,signatureChecks,gasSeparate,gasToggleOk,missing,day:reg.to,actions,fxInPdf:/متوسط الصرف|بمتوسط صرف|1,488.05|503.5/.test(box.textContent),wordFx:word.includes('متوسط الصرف (بيع)'),oldComparison:box.textContent.includes('أبرز المتغيرات والفجوات السعرية المرصودة'),oldCatalog:!!box.querySelector('.v549-catalog'),globalSpread:d.snapshot.prices[0].spread,chart:box.querySelector('.merged-enforcement-chart img').getAttribute('src').startsWith('data:image/png;base64,'),sum:d.totActs,viol:d.totViols};
});
assert.equal(result.firstOld,'غير مرصود');assert.equal(result.firstNew,'38,600');assert.equal(result.secondNew,'100');assert.equal(result.thirdOld,'غير مرصود');assert.equal(result.prices,89);assert.equal(result.cols,10);assert(result.exact&&result.same&&result.alternate&&result.reset&&result.optional&&result.cleanProse&&result.bidi&&result.chartGrouped&&result.signatureChecks&&result.gasSeparate&&result.gasToggleOk&&!result.forbidden);assert.equal(result.missing,0);assert.equal(result.day,'2026-12-10');assert(!result.oldComparison&&!result.oldCatalog);assert.equal(result.actions.length,9);
assert.equal(result.actions[0][1],'2');assert.equal(result.actions[1][2],'5');assert.equal(result.actions[6][1],'0');assert.equal(result.actions[7][1],'—');assert.equal(result.actions[8][9],'38');assert.equal(result.sum,38);assert.equal(result.viol,24);
assert(!result.fxInPdf);assert(result.wordFx);assert.equal(result.globalSpread,null);assert(result.chart);

const studio=p.locator('#v568ReportStudio');
await studio.scrollIntoViewIfNeeded();
await studio.screenshot({path:path.join(out,name+'-studio-desktop.png')});
await p.setViewportSize({width:390,height:844});
const mobile=await studio.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,scroll:el.scrollWidth,client:el.clientWidth,visible:r.width>0};});
assert(mobile.visible&&mobile.scroll<=mobile.client+2,'studio mobile overflow '+JSON.stringify(mobile));
await studio.screenshot({path:path.join(out,name+'-studio-mobile.png')});
await p.evaluate(()=>document.body.classList.add('dark-mode'));
await studio.screenshot({path:path.join(out,name+'-studio-dark.png')});
await p.evaluate(()=>document.body.classList.remove('dark-mode'));
await p.setViewportSize({width:1366,height:900});
console.log('PASS '+name+' studio auto presets, group selection, live counters, mobile layout');
await studio.locator('[data-v568-command="preview"]').click();
await p.waitForFunction(()=>document.getElementById('pdfPreviewPaper').querySelector('.merged-enforcement-chart img')?.complete);
const preview=p.locator('#pdfPreviewPaper');assert.equal(await preview.locator('.merged-exec-annex .pr-print tbody tr').count(),89);assert.equal(await preview.locator('.merged-exec-annex .pr-print tbody td').first().evaluate(e=>getComputedStyle(e).fontSize),'15px');assert.equal(await preview.locator('.merged-exec-main .merged-actions-matrix td').first().evaluate(e=>getComputedStyle(e).textAlign),'center');assert.equal(await preview.locator('.merged-actions-matrix tbody tr').count(),9);assert(!/متوسط الصرف|بمتوسط صرف/.test(await preview.innerText()));
assert(await preview.locator('.merged-narrative-section .merged-ltr-token').first().evaluate(e=>getComputedStyle(e).direction==='ltr'&&getComputedStyle(e).display==='inline-block'));
await preview.locator('.merged-narrative-section').screenshot({path:path.join(out,name+'-narrative.png')});
const layout=await p.evaluate(()=>{
 const host=document.createElement('div');host.style.cssText='position:fixed;top:0;left:-9999px;width:300px';
 host.innerHTML='<div style="height:260px"></div><div class="merged-chart-group" style="height:220px"><h3 style="margin:0;height:30px">عنوان الرسم</h3><div style="height:190px"></div></div>';
 document.body.append(host);try{return v549PdfSlices(host,300).map(x=>[x.start,x.end]);}finally{host.remove();}
});
assert.deepEqual(layout,[[0,260],[260,480]]);
assert(await preview.locator('.merged-districts-matrix th').nth(1).evaluate(e=>e.style.width==='10%'));
assert.equal(await preview.locator('.merged-gas-summary-matrix tbody tr').count(),9);
const headerAudit=await preview.locator('.merged-districts-matrix th').nth(4).evaluate(e=>{
 const r=document.createRange();r.selectNodeContents(e);const rects=[...r.getClientRects()];
 return e.textContent==='المخالفات'&&rects.length===1&&r.getBoundingClientRect().width<=e.clientWidth&&getComputedStyle(e).whiteSpace==='nowrap'&&getComputedStyle(e).direction==='rtl';
});
assert(headerAudit,'Arabic violations header must fit on one line');
await preview.locator('.merged-districts-matrix').screenshot({path:path.join(out,name+'-districts.png')});
await preview.locator('.merged-gas-summary-matrix').screenshot({path:path.join(out,name+'-gas-summary.png')});
assert.equal(await preview.locator('.merged-exec-signatures').count(),1);
assert.equal(await preview.locator('.merged-stationery-preview img').count(),3);
assert.equal(await preview.locator('.merged-official-closing').textContent(),'وتفضلوا بقبول خالص الشكر والتقدير،،،');
assert.equal(await preview.locator('.merged-official-closing').evaluate(e=>getComputedStyle(e).textAlign),'center');
const stationery=await p.evaluate(()=>{
 const parts=mergedPdfParts(currentPdfHtml);
 const sizes=[mergedStationeryGeometry(210,297),mergedStationeryGeometry(297,210)];
 return parts.every(part=>!part.html.includes('class="merged-stationery-preview"'))&&sizes.every(g=>g.bodyTop+g.bodyH<g.footerY&&g.headerY+g.headerH<g.bodyTop)&&Object.values(MERGED_STATIONERY).every(v=>v.startsWith('data:image/jpeg;base64,'));
});
assert(stationery);
const headerLayout=await p.evaluate(async()=>{
 const images=[...document.querySelectorAll('#pdfPreviewPaper .merged-stationery-preview img')].slice(0,2);
 await Promise.all(images.map(i=>i.decode()));
 const p=mergedStationeryGeometry(210,297),l=mergedStationeryGeometry(297,210);
 return images[0].naturalWidth===1856&&images[0].naturalHeight===351&&images[1].naturalWidth===1856&&images[1].naturalHeight===351&&p.headerW===p.bodyW&&l.headerW===l.bodyW&&Math.abs(p.headerH-l.headerH)<0.2&&!document.querySelector('#pdfPreviewPaper').textContent.includes('مكتب وزارة الصناعة والتجارة / العاصمة عدن — إدارة الأسواق وحماية المستهلك — غرفة العمليات');
});
assert(headerLayout);
const portraitAudit=await p.evaluate(()=>{
 const paper=document.querySelector('#pdfPreviewPaper'),parts=mergedPdfParts(currentPdfHtml);
 const walker=document.createTreeWalker(paper,4);let unisolated=0;
 while(walker.nextNode()){const n=walker.currentNode;if(/[()]/.test(n.nodeValue)&&!n.parentElement?.closest('.merged-ltr-token'))unisolated++;}
 const prices=[...paper.querySelectorAll('.merged-exec-annex .pr-value')];
 return {portrait:parts.length===2&&parts.every(part=>!part.wide),unisolated,priceFit:prices.every(v=>v.getBoundingClientRect().width<=v.closest('td').clientWidth+1),font:getComputedStyle(paper.querySelector('.merged-narrative-section')).fontSize,priceFont:getComputedStyle(prices[0]).fontSize,widePreview:document.querySelector('#pdfPreviewModal').classList.contains('pr-wide-preview')};
});
assert(portraitAudit.portrait&&portraitAudit.unisolated===0&&portraitAudit.priceFit&&!portraitAudit.widePreview);
assert.equal(portraitAudit.font,'16px');assert.equal(portraitAudit.priceFont,'15px');
assert(!(await preview.innerText()).includes('كريتر'));
assert.equal(await preview.locator('.merged-exec-annex .pr-print thead th').nth(2).textContent(),'صيرة');
assert.equal(await preview.locator('.merged-districts-matrix tr').nth(1).locator('td').first().textContent(),'صيرة');
assert.equal(await preview.locator('.merged-actions-matrix tbody tr').first().locator('td').first().textContent(),'صيرة');
// A full final content page plus wrapper padding must not create an empty sheet.
const trailing=await p.evaluate(()=>{
 const host=document.createElement('div');host.style.cssText='position:fixed;top:0;left:-9999px;width:300px;padding-bottom:20px';
 host.innerHTML='<div><div class="pdf-doc" style="padding-bottom:30px"><section class="merged-exec-main"><div style="height:300px">محتوى التقرير</div></section></div></div>';
 document.body.append(host);
 try{return v549PdfSlices(host,300).map(x=>[x.start,x.end]);}finally{host.remove();}
});
assert.deepEqual(trailing,[[0,300]]);
assert(await preview.locator('.merged-exec-signatures').evaluate(el=>{
 const cells=el.querySelectorAll('td'),r=cells[0].getBoundingClientRect(),l=cells[1].getBoundingClientRect();
 return r.left>l.left&&Math.abs(r.top-l.top)<1&&getComputedStyle(cells[0]).textAlign==='center'&&getComputedStyle(cells[1]).textAlign==='center';
}));
await preview.locator('.merged-exec-signatures').screenshot({path:path.join(out,name+'-signatures.png')});
const signatureLayout=await p.evaluate(()=>{
 const host=document.createElement('div');host.style.cssText='position:fixed;top:0;left:-9999px;width:300px';
 host.innerHTML='<div style="height:260px"></div><div class="merged-exec-signatures" style="height:80px"></div><div class="moit-report-terminal-footer" style="height:50px"></div>';
 document.body.append(host);try{return v549PdfSlices(host,300).map(x=>[x.start,x.end]);}finally{host.remove();}
});
assert.deepEqual(signatureLayout,[[0,260],[260,390]]);
const pagination=await p.evaluate(()=>{
 const host=document.createElement('div');host.style.cssText='position:fixed;top:0;left:-9999px;width:400px';
 const rows=n=>Array.from({length:n},(_,i)=>'<tr style="height:30px"><td>'+i+'</td></tr>').join('');
 host.innerHTML='<div style="height:250px"></div><h3 style="margin:0;height:25px">الإجراءات</h3><table class="rep merged-actions-matrix" style="border-collapse:collapse"><thead><tr style="height:30px"><th>عنوان</th></tr></thead><tbody>'+rows(8)+'</tbody></table>';
 document.body.append(host);
 try{
  const table=host.querySelector('table'),a=table.getBoundingClientRect(),o=host.getBoundingClientRect().top;
  const pages=v549PdfSlices(host,400);
  const whole=pages.some(p=>p.start<=Math.round(a.top-o)&&p.end>=Math.round(a.bottom-o))&&pages[0].end===250;
  host.innerHTML='<section class="merged-exec-annex"><table class="rep pr-print" style="border-collapse:collapse"><thead><tr style="height:30px"><th>عنوان</th></tr></thead><tbody>'+rows(21)+'</tbody></table><div class="merged-exec-signatures" style="height:50px"></div></section>';
  const t=host.querySelector('table'),h=t.tHead.getBoundingClientRect(),r=t.getBoundingClientRect(),origin=host.getBoundingClientRect().top;
  const heads=[{id:0,top:Math.round(h.top-origin),height:Math.round(h.height),end:Math.round(r.bottom-origin)}];
  const plan=v549PdfSlices(host,340,heads),last=plan.at(-1);
  const count=Array.from(t.tBodies[0].rows).filter(row=>Math.round(row.getBoundingClientRect().top-origin)>=last.start).length;
  return {whole,tailCount:count,contiguous:plan.every((p,i)=>!i||p.start===plan[i-1].end),bounded:plan.every(p=>p.end-p.start+(p.header?.height||0)<=340)};
 }finally{host.remove();}
});
assert(pagination.whole&&pagination.tailCount>=5&&pagination.contiguous&&pagination.bounded);
await preview.locator('.merged-actions-matrix').screenshot({path:path.join(out,name+'-actions.png')});
await preview.locator('.merged-enforcement-chart img').screenshot({path:path.join(out,name+'-chart.png')});
const [download]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>downloadCurrentPdf())]);assert.equal(await download.failure(),null);
const filename=path.join(out,name+'-merged.pdf');await download.saveAs(filename);const doc=await PDFDocument.load(fs.readFileSync(filename));assert(doc.getPageCount()>=3);const orientations=doc.getPages().map(p=>{const w=p.getWidth(),h=p.getHeight();assert(Math.abs(Math.min(w,h)-595.28)<1&&Math.abs(Math.max(w,h)-841.89)<1);return w>h?'L':'P';});assert.match(orientations.join(''),/^P+$/);const countText=doc.getPageCount();assert(countText>=3);
execFileSync('pdftoppm',['-r','90','-png',filename,path.join(out,name+'-page')],{timeout:120000});
const pages=fs.readdirSync(out).filter(f=>f.startsWith(name+'-page-')&&f.endsWith('.png'));assert.equal(pages.length,doc.getPageCount());
for(const f of pages){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let headerInk=0,footerInk=0;for(let y=0;y<im.height;y++){if(y>im.height*.21&&y<im.height*.9)continue;for(let x=0;x<im.width;x++){const i=(y*im.width+x)*4;if(im.data[i]<145&&im.data[i+1]<145&&im.data[i+2]<145){if(y<im.height*.21)headerInk++;if(y>im.height*.9)footerInk++;}}}assert(headerInk>150&&footerInk>60,'stationery missing on '+f);let ink=0;for(let i=0;i<im.data.length;i+=4)if(im.data[i]<215||im.data[i+1]<215||im.data[i+2]<215)ink++;assert(ink>im.width*im.height*.005,'blank page '+f);
 // Stationery alone must never make a blank page pass the acceptance gate.
 let bodyInk=0;const y0=Math.ceil(im.height*.16),y1=Math.floor(im.height*.925);
 for(let y=y0;y<y1;y++)for(let x=0;x<im.width;x++){
   const i=(y*im.width+x)*4;if(Math.max(im.data[i],im.data[i+1],im.data[i+2])<150)bodyInk++;
 }
 assert(bodyInk>im.width*(y1-y0)*.0005,'empty report body '+f);}

const advanced=await p.evaluate(()=>{
 const controls=[...document.querySelectorAll('[data-merged-pdf-section]')],initial=controls.map(c=>c.checked);
 const root=document.getElementById('v568ReportStudio'),cmd=k=>root.querySelector('[data-v568-command="'+k+'"]').click(),set=keys=>controls.forEach(c=>c.checked=keys.includes(c.dataset.mergedPdfSection));
 const box=document.createElement('div'),render=()=>{box.innerHTML=buildMergedExecutiveDocBody({pdf:true});return box;};
 document.getElementById('v568Preset').value='gas';cmd('apply');
 const preset=mergedPdfSectionOptions().gas&&mergedPdfSectionOptions().gasChart&&!mergedPdfSectionOptions().prices;
 cmd('save');cmd('none');const none=controls.every(c=>!c.checked);cmd('load');const restored=mergedPdfSectionOptions().gasChart&&!mergedPdfSectionOptions().prices;
 localStorage.removeItem('moit:v568:pdf-preferences');
 cmd('all');const all=controls.every(c=>c.checked);
 let valid=0;for(const c of controls.filter(c=>c.hasAttribute('data-v568-advanced'))){set([c.dataset.mergedPdfSection]);const b=render();if(b.querySelectorAll('.pdf-sec-title').length===1&&b.querySelectorAll('.merged-exec-signatures').length===1&&!b.querySelector('.merged-exec-annex'))valid++;}
 set(['priceCoverage']);const coverage=render().querySelector('.v568-analytics-table tbody').rows;const priceCounts=[...coverage].map(r=>r.cells[1].textContent);
 set(['actionTotals']);const a=render().querySelector('.v568-analytics-table tbody');const actionRows=a.rows.length;
 set(['firmsChart','priceCoverage','gasTrend']);const b=render();const charts=b.querySelectorAll('.v568-chart img').length,table=b.querySelectorAll('.v568-analytics-table').length;
 controls.forEach((c,i)=>c.checked=initial[i]);
 return {preset,none,restored,all,valid,advanced:controls.filter(c=>c.hasAttribute('data-v568-advanced')).length,priceCounts,actionRows,charts,table};
});
assert(advanced.preset&&advanced.none&&advanced.restored&&advanced.all);
assert.equal(advanced.valid,advanced.advanced);assert.equal(advanced.advanced,26);
assert.deepEqual(advanced.priceCounts,['0','2','0','0','0','0','0','0']);
assert.equal(advanced.actionRows,8);assert.equal(advanced.charts,2);assert.equal(advanced.table,3);
// Export an actual advanced report independently of the default legacy output.
await p.evaluate(()=>{document.querySelectorAll('[data-merged-pdf-section]').forEach(c=>c.checked=['coverage','firmsChart','gasTrend','priceCoverage'].includes(c.dataset.mergedPdfSection));openPdfPreview('تقرير التحليل التنفيذي','الفترة التجريبية',buildMergedExecutiveDocBody({pdf:true}),'advanced-v568.pdf');});
await p.waitForFunction(()=>[...document.querySelectorAll('#pdfPreviewPaper .v568-chart img')].length===2&&[...document.querySelectorAll('#pdfPreviewPaper .v568-chart img')].every(i=>i.complete&&i.naturalWidth>0));
assert.equal(await preview.locator('.v568-analytics-table').count(),4);
await preview.locator('.v568-chart img').first().screenshot({path:path.join(out,name+'-advanced-chart.png')});
const [ad]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>downloadCurrentPdf())]);assert.equal(await ad.failure(),null);const af=path.join(out,name+'-advanced.pdf');await ad.saveAs(af);const apdf=await PDFDocument.load(fs.readFileSync(af));assert(apdf.getPageCount()>1);assert(apdf.getPages().every(p=>p.getHeight()>p.getWidth()));
execFileSync('pdftoppm',['-r','90','-png',af,path.join(out,name+'-advanced-page')],{timeout:120000});
for(const f of fs.readdirSync(out).filter(f=>f.startsWith(name+'-advanced-page-')&&f.endsWith('.png'))){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let ink=0;for(let y=Math.ceil(im.height*.16);y<Math.floor(im.height*.925);y++)for(let x=0;x<im.width;x++){const i=(y*im.width+x)*4;if(Math.max(im.data[i],im.data[i+1],im.data[i+2])<150)ink++;}assert(ink>im.width*im.height*.0005,'blank advanced page '+f);}
fs.writeFileSync(path.join(out,name+'-advanced-results.json'),JSON.stringify({...advanced,pages:apdf.getPageCount()},null,2));console.log('PASS '+name+' advanced selection, 26 sections and actual PDF '+apdf.getPageCount()+' pages');

assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,name+'-results.json'),JSON.stringify({...result,pages:pages.length,orientations},null,2));console.log('PASS '+name+' actual merged PDF: '+pages.length+' pages, 89 prices, eight directorates and eight action types');await ctx.close();
}finally{await browser.close();}}
})().catch(e=>{console.error(e);process.exitCode=1});