'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{chromium,firefox}=require('playwright'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out=path.resolve('v343-evidence/v344-adaptive');fs.mkdirSync(out,{recursive:true});
const deps={'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
const base=execFileSync('git',['show','8a2280a0ae74641692f3efd2c85092fe2820e4f9:ops.html'],{encoding:'utf8',maxBuffer:10000000});
const from=base.indexOf('    function v549PdfSlices('),to=base.indexOf('    async function downloadCurrentPdf()',from);assert(from>0&&to>from);const original=base.slice(from,to);
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();try{
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce'});
 const errors=[],warnings=[],requests=[];
 await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url()),local=deps[u.pathname.split('/').pop()];
 if(q.method()==='GET'&&local)return route.fulfill({path:local,contentType:'application/javascript'});
 if(q.method()!=='GET'){if(u.hostname==='script.google.com'){requests.push(q.postDataJSON()?.action);return fixture(route);}return route.abort();}
 if(u.hostname.endsWith('.googleusercontent.com'))return route.abort();return fixture(route);});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());p.on('console',m=>{if(m.text().includes('MERGED_MIXED_PDF'))warnings.push(m.text());});
 await p.goto(origin+'/ops.html',{waitUntil:'load',timeout:90000});await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled&&window.jspdf&&window.html2canvas);
 const setup=await p.evaluate(()=>{
 v345SetLayout('mixed');
 const day=i=>new Date(Date.UTC(2026,10,24+i)).toISOString().slice(0,10),dirs=ADEN_8_DIRS,actions=Object.fromEntries(Array.from({length:8},(_,i)=>['a'+(i+1),i+1]));
 const reports=[];
 for(let i=0;i<125;i++){
 const date=day(Math.floor(i/5)),dir=dirs[(i+Math.floor(i/5))%8],gasRows=i%11===0?Array.from({length:20},(_,j)=>({agent:'وكيل تجريبي '+j,loc:'حي اختبار '+j,phone:'',qty:100,status:'صرف طبيعي',notes:'ملاحظة اختبار'})):[];
 reports.push({directorate:dir,visitDate:date,timestamp:date+'T10:00:00Z',reportId:'V344-'+i,revision:1,payloadHash:'V344-H-'+i,prices:Object.fromEntries(ALL_ITEMS.map((x,j)=>[x.id,1000+j*120+i*10])),gasRows,gasTotal:gasRows.length*100,gasStation:'محطة اختبار',actTotal:36,violTotal:4,violatingFirms:4,firmsCovered:10,usdSell:1570,sarSell:413,visitAreas:Array.from({length:5},(_,j)=>'منطقة اختبار '+i+'-'+j).join('، '),notes:'ملاحظة ميدانية '+i,extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9',actions,seizRows:i%4===0?[{item:'سلعة اختبار '+i,size:'كرتون',qty:i,action:i%8===0?'تحريز':'إتلاف',date,firm:'منشأة اختبار '+i}]:[]})});
 }
 allReports=opsNormalizeCloudReports(reports);window.__OPS_SYNC_META={days:'all',scope:'all',complete:true};gxCoverageState('success');refreshAllViews();switchTab('reports');switchSubReport('merged_exec');
 const by=id=>document.getElementById(id);by('mergedDateFrom').value=day(18);by('mergedDateTo').value=day(24);by('mergedPriceDate').value='';by('v568HideEmpty').checked=false;
 window.v344TestControls=()=>[...document.querySelectorAll('[data-merged-pdf-section]')];
 window.v344TestSelect=keys=>{for(const c of v344TestControls())c.checked=keys===null||keys.includes(c.dataset.mergedPdfSection);generateLocalMergedNarrative(true);};
 window.v344TestHost=async(part)=>{
 const w=part.wide?1122:794,g=mergedStationeryGeometry(part.wide?297:210,part.wide?210:297),host=document.createElement('div');
 host.style.cssText='position:fixed;left:-9999px;top:0;width:'+w+'px;background:#fff;padding:12px 20px 12px;direction:ltr;';
 host.innerHTML='<div class="pdf-doc" dir="rtl" style="direction:rtl;width:100%;">'+part.html+'</div>';document.body.appendChild(host);
 try{await document.fonts.ready;await Promise.all([...host.querySelectorAll('img')].map(i=>i.decode()));return {host,capacity:Math.floor(host.offsetWidth*g.bodyH/g.bodyW)};}catch(e){host.remove();throw e;}
 };
 window.v344TestHeads=host=>{const origin=host.getBoundingClientRect().top,heads=[];for(const table of host.querySelectorAll('table.rep')){const h=table.tHead;if(!h||table.rows.length<=h.rows.length)continue;const r=h.getBoundingClientRect(),t=table.getBoundingClientRect(),top=Math.round(r.top-origin),bottom=Math.round(r.bottom-origin),end=Math.round(t.bottom-origin);if(bottom>top&&end>bottom)heads.push({id:heads.length,top,height:bottom-top,end});}return heads;};
 window.v344TestPlan=async(keys)=>{
 v344TestSelect(keys);const body=buildMergedExecutiveDocBody({pdf:true});openPdfPreview('تقرير اختبار V344','فترة اختبار',body,'v344-test.pdf');
 const parts=mergedPdfParts(currentPdfHtml),result=[];
 for(const part of parts){const {host,capacity}=await v344TestHost(part);
 try{
 const text=host.textContent,images=[...host.querySelectorAll('img')].map(x=>x.src);
 const adjustments=v344PreparePdfLayout(host,capacity),headings=v344TestHeads(host),slices=v549PdfSlices(host,capacity,headings),origin=host.getBoundingClientRect().top;
 const normalRows=[...host.querySelectorAll('table.rep tr')].filter(x=>{const r=x.getBoundingClientRect();return r.height<=capacity-(x.closest('table').tHead?.getBoundingClientRect().height||0)-2;});
 const intact=normalRows.every(row=>{const r=row.getBoundingClientRect();return slices.some(s=>Math.round(r.top-origin)>=s.start&&Math.round(r.bottom-origin)<=s.end);});
 const sig=host.querySelector('.merged-exec-signatures');const sr=sig?.getBoundingClientRect(),signatureIntact=!sig||slices.some(s=>Math.round(sr.top-origin)>=s.start&&Math.round(sr.bottom-origin)<=s.end);
 result.push({wide:part.wide,capacity,pages:slices.length,adjustments,contiguous:slices[0].start===0&&slices.every((s,i)=>s.end>s.start&&s.end-s.start+(s.header?.height||0)<=capacity&&(!i||s.start===slices[i-1].end)),intact,signatureIntact,unchanged:text===host.textContent&&JSON.stringify(images)===JSON.stringify([...host.querySelectorAll('img')].map(x=>x.src)),priceRows:host.querySelector('table.pr-print')?.tBodies[0].rows.length||0});
 }finally{host.remove();}
 }
 document.getElementById('pdfPreviewModal').classList.add('hidden');document.getElementById('pdfPreviewModal').classList.remove('flex');return result;
 };
 return {reports:allReports.length,period:computeMergedExecutiveData().reps.length,controls:v344TestControls().map(x=>x.dataset.mergedPdfSection)};
 });
 assert.equal(setup.reports,125);assert.equal(setup.controls.length,36);assert(setup.period>=30);
 const repro=await p.evaluate(async old=>{
 const chart=v568Chart(ADEN_8_DIRS.map((d,i)=>({label:d,values:[i+1,2,3,4]})),['إجراء 1','إجراء 2','إجراء 3','إجراء 4']);
 const {host,capacity}=await v344TestHost({wide:true,html:'<section class="merged-exec-main">'+chart+'</section>'});
 try{const before=host.querySelector('img').getBoundingClientRect().height;let baselineError='';
 try{new Function('return ('+old+')')()(host,capacity,[]);}catch(e){baselineError=e.message;}
 const adjustments=v344PreparePdfLayout(host,capacity),after=host.querySelector('img').getBoundingClientRect().height,plan=v549PdfSlices(host,capacity,[]);
 return {before,after,capacity,baselineError,adjustments,plan};}finally{host.remove();}
 },original);
 assert(repro.before>repro.capacity,'fixture must genuinely exceed landscape capacity');assert.equal(repro.baselineError,'PDF_ROW_EXCEEDS_PAGE');assert(repro.adjustments.length===1&&repro.after<repro.capacity&&repro.plan.length>0);
 console.log('V344_BASELINE_REPRO_FIXED',name,JSON.stringify(repro));
 const geometry=await p.evaluate(async()=>{
 const str='بيان تفصيلي طويل يحافظ على جميع الكلمات دون قص أو اختزال. '.repeat(220);
 const text='<p style="font-size:14px;line-height:2">'+str+'</p><table class="rep" style="table-layout:fixed;width:100%"><thead><tr><th>البيان</th><th>المرجع</th></tr></thead><tbody><tr><td style="font-size:14px;line-height:2;vertical-align:top">'+str+'</td><td style="vertical-align:top">نهاية الصف</td></tr></tbody></table>';
 const {host,capacity}=await v344TestHost({wide:true,html:'<section class="merged-exec-main">'+text+'</section>'});
 try{const source=host.textContent,heads=v344TestHeads(host),slices=v549PdfSlices(host,capacity,heads),origin=host.getBoundingClientRect().top;const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT);let n,count=0,uncovered=0;while((n=walker.nextNode())){if(!n.nodeValue.trim())continue;const range=document.createRange();range.selectNodeContents(n);for(const r of range.getClientRects()){if(!r.width||!r.height)continue;count++;if(!slices.some(s=>Math.floor(r.top-origin)>=s.start&&Math.ceil(r.bottom-origin)<=s.end))uncovered++;}}
 return {pages:slices.length,capacity,lines:count,uncovered,unchanged:source===host.textContent,contiguous:slices.every((s,i)=>s.end>s.start&&s.end-s.start+(s.header?.height||0)<=capacity&&(!i||s.start===slices[i-1].end))};
 }finally{host.remove();}
 });
 assert(geometry.pages>3&&geometry.lines>100&&geometry.uncovered===0&&geometry.unchanged&&geometry.contiguous,'oversized text must be preserved across measured line boundaries');
 const plans={};const verify=parts=>{assert(parts.length>0);for(const x of parts)assert(x.contiguous&&x.intact&&x.signatureIntact&&x.unchanged,JSON.stringify(x));};
 for(const key of setup.controls){const plan=await p.evaluate(k=>v344TestPlan([k]),key);verify(plan);plans[key]=plan;}
 const full=await p.evaluate(()=>v344TestPlan(null));verify(full);assert(full[0].wide&&full.at(-1).wide===false&&full.at(-1).priceRows===89);
 const dl=async(tag,keys)=>{
 await p.evaluate(keys=>{v344TestSelect(keys);openPdfPreview('اختبار التقرير الكامل','فترة اختبار',buildMergedExecutiveDocBody({pdf:true}),'v344-test.pdf');},keys);
 const [d]=await Promise.all([p.waitForEvent('download',{timeout:600000}),p.evaluate(()=>downloadCurrentPdf())]);assert.equal(await d.failure(),null);
 const file=path.join(out,name+'-'+tag+'.pdf');await d.saveAs(file);const doc=await PDFDocument.load(fs.readFileSync(file));
 const orientations=doc.getPages().map(p=>{assert(Math.abs(Math.min(p.getWidth(),p.getHeight())-595.28)<1&&Math.abs(Math.max(p.getWidth(),p.getHeight())-841.89)<1);return p.getWidth()>p.getHeight()?'L':'P';}).join('');
 assert.match(orientations,/^L+P+$/);assert(doc.getPageCount()>10&&doc.getPageCount()<=150);
 execFileSync('pdftoppm',['-r','48','-png',file,path.join(out,name+'-'+tag+'-page')],{timeout:180000});
 const rasters=fs.readdirSync(out).filter(f=>f.startsWith(name+'-'+tag+'-page-')&&f.endsWith('.png'));assert.equal(rasters.length,doc.getPageCount());for(const f of rasters){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let ink=0;for(let y=Math.ceil(im.height*.2);y<im.height*.89;y++)for(let x=0;x<im.width;x++){const i=(y*im.width+x)*4;if(Math.max(im.data[i],im.data[i+1],im.data[i+2])<150)ink++;}assert(ink>im.width*im.height*.0004,'blank body '+f);}
 await p.evaluate(()=>{document.getElementById('pdfPreviewModal').classList.add('hidden');document.getElementById('pdfPreviewModal').classList.remove('flex');});
 console.log('V344_ACTUAL_PDF_PASS',name,tag,doc.getPageCount(),orientations);return {pages:doc.getPageCount(),orientations,bytes:fs.statSync(file).size};
 };
 const weekly=await dl('weekly-all-36',null);
 await p.evaluate(()=>{document.getElementById('mergedDateFrom').value='2026-11-24';document.getElementById('mergedDateTo').value='2026-12-23';});
 const monthly=await dl('monthly-long',['kpis','narrative','districts','actions','actionMix','seizureSummary','seizureDetails','gas','prices']);
 const ui=await p.evaluate(()=>{switchTab('overview');document.getElementById('v343OverviewBody').querySelector('[data-v343-drill="seizure"]').click();const was=v343Drill;document.querySelector('.tab-btn[data-tab="aggregator"]').click();const cleared=!v343Drill&&document.getElementById('v343Kind').value==='all';const panel=document.getElementById('v343AggPanel');panel.open=true;v343RenderAgg();const th=panel.querySelector('.v343-table th');return {was,cleared,coverage:panel.textContent.split('تقارير بها تفاصيل:').length-1,header:getComputedStyle(th).backgroundColor,border:getComputedStyle(th).borderTopWidth};});
 assert(ui.was&&ui.cleared&&ui.coverage===1&&ui.header==='rgb(16, 42, 78)'&&ui.border==='1px');
 await p.locator('#v343AggPanel').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,name+'-seizure-desktop.png')});await p.setViewportSize({width:390,height:844});await p.screenshot({path:path.join(out,name+'-seizure-mobile.png')});
 assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);assert(!requests.some(a=>['report_upsert','write_data','delete_report'].includes(a)));
 fs.writeFileSync(path.join(out,name+'-results.json'),JSON.stringify({setup,repro,geometry,plans,full,weekly,monthly,ui,errors,warnings,requests},null,2));console.log('V344_ADAPTIVE_PASS',name);
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
