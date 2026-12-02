'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright'),XLSX=require('xlsx-js-style'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs'),{execFileSync}=require('node:child_process');
const dist=path.resolve(__dirname,'../hosting-dist'),out=path.resolve('phase2-acceptance');fs.mkdirSync(out,{recursive:true});
const allowed=new Set(fs.readdirSync(dist));
const deps={'/xlsx.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'/canvas.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'/jspdf.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'/chart.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname;const f=deps[n]||(allowed.has(n.slice(1))?path.join(dist,n.slice(1)):null);if(req.method!=='GET'||!f){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'application/javascript':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(f));});
let checks=0;const ok=(x,m)=>{assert.ok(x,m);checks++};
const verify=(rows,expected,label)=>{ok(rows.length===89,label+' row count');for(const [n,r] of rows.entries()){const p=expected[n];ok(r.id===p.id&&r.name===p.name&&r.unit===p.unit,label+' identity '+p.id);ok(r.avg===p.avg&&r.count===p.count&&r.min===p.min&&r.max===p.max&&r.spread===p.spread&&r.pct===p.spreadPct,label+' numeric values '+p.id);}};
async function main(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();try{const ctx=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true,serviceWorkers:'block'});try{
 const errors=[];await ctx.route('**/*',async route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET')return route.abort();if(u.origin===origin)return route.continue();const file=u.pathname.split('/').pop();const map={'xlsx.bundle.js':'/xlsx.js','html2canvas.min.js':'/canvas.js','jspdf.umd.min.js':'/jspdf.js','chart.umd.min.js':'/chart.js'};if(map[file])return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(deps[map[file]])});if(['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();return route.abort();});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.dismiss());
 await page.goto(origin+'/ops.html',{waitUntil:'load',timeout:90000});await page.waitForFunction(()=>typeof ALL_ITEMS!=='undefined'&&ALL_ITEMS.length===89&&window.XLSX&&window.jspdf&&window.Chart&&window.html2canvas);
 const grab=async(fn,label)=>{const ev=page.waitForEvent('download',{timeout:180000});await page.evaluate(fn);const d=await ev;const bytes=fs.readFileSync(await d.path());fs.writeFileSync(path.join(out,name+'-'+label+'-'+d.suggestedFilename().replace(/[^a-zA-Z0-9._-]/g,'_')),bytes);return bytes;};
 for(const mode of ['empty','sparse','complete']){
 const expected=await page.evaluate(mode=>{
 const dt='2026-12-02',a=Object.fromEntries(ALL_ITEMS.map((p,n)=>[p.id,10000+n*100])),b=Object.fromEntries(ALL_ITEMS.map((p,n)=>[p.id,20000+n*100]));
 const mk=(d,prices)=>normalizeReport({directorate:d,visitDate:dt,reportId:d+'-fixture',revision:1,prices,extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9'}),firmsCovered:1,gasTotal:1,violTotal:0,actTotal:0,inspectorName:'=1+1',supplyStatus:'مستقر'});
 allReports=[mk(ADEN_8_DIRS[0],mode==='complete'?a:mode==='sparse'?{o11:40000,o14:0}:{}),mk(ADEN_8_DIRS[1],mode==='complete'?b:mode==='sparse'?{o11:50000,o14:3500}:{})];
 filteredOvReports=allReports.slice();document.getElementById('mergedDateFrom').value=dt;document.getElementById('mergedDateTo').value=dt;aggSpecificDate=dt;document.getElementById('aggPriceSearchInput').value='';renderAggregatorTab();renderOverviewPricesTable();populateComparatorItems();generateLocalMergedNarrative(true);
 const s=v54SelectedSnapshot(filteredOvReports);return s.prices;},mode);
 const expectedN=mode==='complete'?89:mode==='sparse'?2:0;ok(expected.filter(p=>p.count>0).length===expectedN,'fixture '+mode);
 const html=await page.evaluate(()=>[buildOverviewDocBody(false),buildMasterAnalyticalBody(false),buildAggDocBody(false),buildMergedExecutiveDocBody(),buildSingleReportHtml(allReports[0])].map(s=>{const t=document.createElement('template');t.innerHTML=s;return Array.from(t.content.querySelectorAll('.v549-catalog tbody tr')).map(r=>({id:r.className.slice('v549-item-'.length),name:r.cells[1].querySelector('strong').textContent,unit:r.cells[1].childNodes[1].textContent.trim().slice(1,-1),count:Number(r.cells[2].textContent),avg:r.cells[5].textContent}));}));
 for(const rows of html){ok(rows.length===89,'HTML rows '+mode);for(const [n,r] of rows.entries())ok(r.id===expected[n].id&&r.name===expected[n].name&&r.unit===expected[n].unit,'HTML identity '+expected[n].id);}
 for(const rows of html.slice(0,4))for(const [n,r] of rows.entries())ok(r.count===expected[n].count&&(expected[n].avg===null?r.avg==='غير مرصود':Number(r.avg.replaceAll(',',''))===expected[n].avg),'HTML numbers '+expected[n].id);
 const charts=await page.evaluate(()=>({stability:charts.aggStab.data.datasets[0].data,movers:charts.aggMovers.data.datasets[0].data,labels:charts.aggMovers.data.labels,rows:document.querySelectorAll('#aggPricesTbody tr').length}));ok(charts.rows===89&&charts.stability.reduce((a,b)=>a+b,0)===expectedN&&charts.movers.every(v=>Number.isFinite(v)&&v>0),'actual chart data '+mode);
 for(const [label,fn] of [['overview',()=>exportOverviewExcel()],['master',()=>exportMasterExecutiveExcel()],['aggregator',()=>exportAggExcel()],['merged',()=>document.getElementById('mergedExportExcelBtn').click()]]){
 const bytes=await grab(fn,mode+'-'+label);const wb=XLSX.read(bytes,{type:'buffer'}),sheet=wb.SheetNames.map(n=>wb.Sheets[n]).find(s=>XLSX.utils.sheet_to_json(s,{header:1,defval:null})[2]?.includes('معرف الصنف'));ok(!!sheet,'catalog workbook '+label);
 const rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:null}).slice(3);verify(rows.map(r=>({id:r[13],name:r[2],unit:r[3],count:r[4],min:r[5],max:r[7],avg:r[9],spread:r[10],pct:r[11]})),expected,label);
 ok(rows.every((r,n)=>r[12]===(expected[n].count?'مرصود':'غير مرصود')),'Excel states '+label);ok(rows.every(r=>r[9]===null||typeof r[9]==='number'),'numeric Excel cells '+label);
 }
 if(mode==='sparse'){
 const word=await grab(()=>downloadWordDoc('Fixture','Fixture',buildOverviewDocBody(false),'fixture.doc'),'word');const wordRows=await page.evaluate(s=>{const t=document.createElement('template');t.innerHTML=s;return Array.from(t.content.querySelectorAll('.v549-catalog tbody tr')).map(r=>[r.className,r.cells[5].textContent]);},word.toString('utf8'));ok(wordRows.length===89,'downloaded Word all rows');ok(wordRows.filter(x=>x[1]==='غير مرصود').length===87,'downloaded Word missing states');
 await page.evaluate(()=>{window.__moitOpsToken='fixture-local';openPdfPreview('Fixture','Fixture',buildAggDocBody(true),'fixture.pdf');});
 const pdfBytes=await grab(()=>downloadCurrentPdf(),'pdf');const pdf=await PDFDocument.load(pdfBytes);ok(pdf.getPageCount()>=4&&pdf.getPages().every(p=>Math.abs(p.getWidth()-595.28)<1&&Math.abs(p.getHeight()-841.89)<1),'actual operations PDF A4 pages');
 const f=path.join(out,name+'-ops.pdf');fs.writeFileSync(f,pdfBytes);execFileSync('pdftoppm',['-r','48','-png',f,path.join(out,name+'-page')],{timeout:120000});
 const rasters=fs.readdirSync(out).filter(n=>n.startsWith(name+'-page-')&&n.endsWith('.png'));ok(rasters.length===pdf.getPageCount(),'raster page count');for(const file of rasters){const im=PNG.sync.read(fs.readFileSync(path.join(out,file)));let ink=0;for(let n=0;n<im.data.length;n+=4)if(im.data[n]<215||im.data[n+1]<215||im.data[n+2]<215)ink++;ok(ink>im.width*im.height*.005,'nonblank PDF '+file);}
 await page.evaluate(()=>{document.getElementById('pdfPreviewModal').classList.add('hidden');window.__moitOpsToken='';});
 }
 }
 ok(errors.length===0,'browser errors '+name+': '+errors.join(';'));console.log('PHASE2_BROWSER_PASS '+name);
 }finally{await ctx.close();}}finally{await browser.close();}}
 }finally{await new Promise(r=>server.close(r));}}
 main().then(()=>{fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({checks,scope:'real browser downloads and rendered chart data, synthetic reports only; PDF raster nonblank checks'},null,2));console.log('PHASE2_BROWSER_ASSERTIONS='+checks);}).catch(e=>{console.error(e);process.exitCode=1;});
