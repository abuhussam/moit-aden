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
 return normalizeReport({directorate,visitDate:n===0?'2026-12-06':'2026-12-07',reportId:'MERGED-'+n,revision:1,prices,extraDataJson:JSON.stringify(extra),actTotal:acts[n],violTotal:viols[n],usdSell:1488.05,sarSell:503.5,firmsCovered:5,gasTotal:100});
 });
 document.getElementById('mergedDateFrom').value='2026-12-06';document.getElementById('mergedDateTo').value='2026-12-10';
 switchTab('reports');switchSubReport('merged_exec');generateLocalMergedNarrative(true);
 const d=computeMergedExecutiveData(),word=buildMergedExecutiveDocBody(),pdf=buildMergedExecutiveDocBody({pdf:true});
 const box=document.createElement('div');box.innerHTML=pdf;
 const firstRow=box.querySelector('.v549-item-'+first),secondRow=box.querySelector('.v549-item-'+second),thirdRow=box.querySelector('.v549-item-'+third);
 const actions=Array.from(box.querySelectorAll('.merged-actions-matrix tbody tr')).map(r=>Array.from(r.cells).map(c=>c.textContent));
 return {firstGap:firstRow.cells[6].textContent,firstPct:firstRow.cells[7].textContent,secondGap:secondRow.cells[6].textContent,thirdGap:thirdRow.cells[6].textContent,prices:box.querySelectorAll('.v549-catalog tbody tr').length,actions,fxInPdf:/متوسط الصرف|بمتوسط صرف|1,488.05|503.5/.test(box.textContent),wordFx:word.includes('متوسط الصرف (بيع)'),globalSpread:d.snapshot.prices[0].spread,chart:box.querySelector('.merged-enforcement-chart img').getAttribute('src').startsWith('data:image/png;base64,'),sum:d.totActs,viol:d.totViols};
});
assert.equal(result.firstGap,'3,700');assert.match(result.firstPct,/10\.60%.*أيام مختلفة/);assert.equal(result.secondGap,'0');assert.equal(result.thirdGap,'—');assert.equal(result.prices,89);assert.equal(result.actions.length,9);
assert.equal(result.actions[0][1],'2');assert.equal(result.actions[1][2],'5');assert.equal(result.actions[6][1],'0');assert.equal(result.actions[7][1],'—');assert.equal(result.actions[8][9],'38');assert.equal(result.sum,38);assert.equal(result.viol,24);
assert(!result.fxInPdf);assert(result.wordFx);assert.equal(result.globalSpread,null);assert(result.chart);
await p.locator('#mergedExportPdfBtn').click();await p.waitForFunction(()=>document.getElementById('pdfPreviewPaper').querySelector('.merged-enforcement-chart img')?.complete);
const preview=p.locator('#pdfPreviewPaper');assert.equal(await preview.locator('.v549-catalog tbody tr').count(),89);assert.equal(await preview.locator('.merged-actions-matrix tbody tr').count(),9);assert(!/متوسط الصرف|بمتوسط صرف/.test(await preview.innerText()));
await preview.locator('.merged-actions-matrix').screenshot({path:path.join(out,name+'-actions.png')});
await preview.locator('.merged-enforcement-chart img').screenshot({path:path.join(out,name+'-chart.png')});
const [download]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>downloadCurrentPdf())]);assert.equal(await download.failure(),null);
const filename=path.join(out,name+'-merged.pdf');await download.saveAs(filename);const doc=await PDFDocument.load(fs.readFileSync(filename));assert(doc.getPageCount()>=3);assert(doc.getPages().every(p=>Math.abs(p.getWidth()-595.28)<1&&Math.abs(p.getHeight()-841.89)<1));
execFileSync('pdftoppm',['-r','90','-png',filename,path.join(out,name+'-page')],{timeout:120000});
const pages=fs.readdirSync(out).filter(f=>f.startsWith(name+'-page-')&&f.endsWith('.png'));assert.equal(pages.length,doc.getPageCount());
for(const f of pages){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let ink=0;for(let i=0;i<im.data.length;i+=4)if(im.data[i]<215||im.data[i+1]<215||im.data[i+2]<215)ink++;assert(ink>im.width*im.height*.005,'blank page '+f);}
assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,name+'-results.json'),JSON.stringify({...result,pages:pages.length},null,2));console.log('PASS '+name+' actual merged PDF: '+pages.length+' pages, 89 prices, eight directorates and eight action types');await ctx.close();
}finally{await browser.close();}}
})().catch(e=>{console.error(e);process.exitCode=1});