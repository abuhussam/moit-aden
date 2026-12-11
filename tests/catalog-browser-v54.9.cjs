'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright'),XLSX=require('xlsx-js-style'),MoitAnalytics=require('../analytics-v54.js');
// Compare semantic price states, not the presentation difference between input and blur/restore.
const canonicalPrices=prices=>Object.fromEntries(Object.entries(prices).map(([id,v])=>[id,MoitAnalytics.number(v)]));
const dist=path.resolve(__dirname,'../hosting-dist'),allowed=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||!allowed.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,n)));});
const p95=a=>a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1];
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let count=0;const ok=(x,l)=>{assert.ok(x,l);count++};
 const changed=['f4','f5','f6','m11','m12','r11','r12','o11','o12','o13','o14','f13','f14','f15','s13'];
 const results=[];
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();
  try{
  for(const [width,height] of [[360,800],[390,844],[768,1024],[1440,900]]){
   const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true,serviceWorkers:'block'});
   const errors=[];await ctx.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();return route.abort();});
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
   try{
    await page.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
    await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof window.collectFullFormState==='function'&&moitQueueLoaded&&!window.__moitOutboxCorrupt);
    const ids=await page.evaluate(()=>Array.from(document.querySelectorAll('.price-input'),e=>e.dataset.priceId));
    ok(ids.length===89&&new Set(ids).size===89&&!ids.includes('s7')&&!ids.includes('s8'),'active form identities');
    const orderGroups=[["o11","o1","o2","o12","o3","o4","o13","o5","o6","o7","o8","o14","o9","o10"],["pf6","pf5","pf4","pf3","pf2","pf1"]];
    for(const group of orderGroups){assert.deepEqual(ids.filter(id=>group.includes(id)),group,'district descending package order');count++;}
    for(const [key,n] of [['flour',15],['rice',12],['sugar',11],['oil',14]])ok((await page.locator('#'+key+'CatalogCount').innerText()).trim()===n+' صنفاً','actual category badge '+key);
    ok(await page.evaluate(changed=>changed.every(id=>document.querySelector('[data-price-id="'+id+'"]').value===''),changed),'unobserved catalog prices start empty');
    ok(await page.locator('#kpiPricedCount').innerText()==='0','zero is not observation');
    const fixture=await page.evaluate(changed=>{
      const st=collectFullFormState();st.directorate='المعلا';st.visitDate='2026-12-02';st.notes='fixture unaffected';
      delete st.reportExtra.priceCatalogRevision;
      st.prices={f2:'45000',s9:'12000',r1:'30000',o1:'12000',m11:'93000',m12:'91000',f4:'90000',f5:'80000',f6:'70000',s7:'60000',s8:'50000',o11:'99999'};
      window.applyFullFormState(st);
      const restored=collectFullFormState();
      return {restored,legacy:st,allReset:changed.every(id=>restored.prices[id]==='')};
    },changed);
    ok(fixture.allReset&&fixture.restored.notes==='fixture unaffected','old changed prices cleared but other fields preserved');
    ok(fixture.restored.prices.f2==='45,000'&&fixture.restored.prices.s9==='12,000'&&fixture.restored.prices.r1==='30,000','unaffected prices preserved');
    ok(fixture.restored.reportExtra.priceCatalogRevision==='v54.9','new draft provenance');
    const timings=await page.evaluate(async changed=>{
      const price=[],save=[],fill=[];
      const inputs=Array.from(document.querySelectorAll('.price-input'));
      for(let n=0;n<30;n++){const e=inputs[n%inputs.length],t=performance.now();e.value=String(1500+n);e.dispatchEvent(new Event('input',{bubbles:true}));price.push(performance.now()-t);const a=performance.now();const durable=JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2'));if(Number(String(durable.prices[e.dataset.priceId]).replaceAll(',',''))!==1500+n)throw Error('edit not durable');save.push(performance.now()-a);}
      const st=collectFullFormState();for(let n=0;n<30;n++){const t=performance.now();applyFullFormState(st);fill.push(performance.now()-t);}
      for(const [n,id] of changed.entries()){const e=document.querySelector('[data-price-id="'+id+'"]');e.value=String(5000+n);e.dispatchEvent(new Event('input',{bubbles:true}));}
      return {price,save,fill,final:collectFullFormState()};
    },changed);
    ok(p95(timings.price)<100&&p95(timings.fill)<1000&&p95(timings.save)<500,'local edit/save/restore P95 limits');
    results.push({browser:name,width,priceP95:p95(timings.price),readbackP95:p95(timings.save),fillP95:p95(timings.fill)});
    await page.reload({waitUntil:'load',timeout:60000});await page.waitForFunction(()=>moitQueueLoaded&&document.querySelectorAll('.price-input').length===89);
    const restored=await page.evaluate(()=>collectFullFormState());
    ok(changed.every((id,n)=>Number(String(restored.prices[id]).replaceAll(',',''))===5000+n),'current edited prices survive reload');
    if(width===390){
     await page.evaluate(()=>{for(const [n,e] of [...document.querySelectorAll('.price-input')].entries()){e.value=String(20000+n);e.dispatchEvent(new Event('input',{bubbles:true}));}});
     const snapshot=await page.evaluate(()=>collectFullFormState());
     const download=async id=>{const pending=page.waitForEvent('download',{timeout:60000});await page.locator('#'+id).evaluate(e=>e.click());const d=await pending;return fs.readFileSync(await d.path());};
     const excel=await download('exportExcelBtn');const wb=XLSX.read(excel,{type:'buffer'});
     const rows=wb.SheetNames.flatMap(n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:''}));
     const json=rows.find(r=>r[0]==='MOIT_ADEN_STATE_JSON');
     ok(json&&Object.keys(JSON.parse(json[1]).prices).length===89&&JSON.parse(json[1]).prices.o14===snapshot.prices.o14,'actual Excel state contains all 89');
     const csv=(await download('exportCsvBtn')).toString('utf8');
     ok(csv.includes('الفخامة')&&csv.includes('1.5 لتر')&&csv.includes('الرعاية')&&csv.includes('دقيق مصري'),'actual CSV includes names and sizes');
     await page.locator('#shareWhatsappBtn').evaluate(e=>e.click());
     const wa=await page.locator('#waReportPreviewBox').inputValue();
     ok(wa.includes('الفخامة 1.5 لتر')&&wa.includes('دقيق مصري')&&wa.includes('الرعاية'),'WhatsApp observed new items');
     const word=(await download('exportWordBtn')).toString('utf8');
     ok(word.includes('الفخامة')&&word.includes('1.5 لتر')&&word.includes('الرعاية')&&word.includes('دقيق مصري'),'actual Word includes new fields');
     const compact=XLSX.utils.book_new();
     XLSX.utils.book_append_sheet(compact,XLSX.utils.aoa_to_sheet([[1,'الفخامة','1.5 لتر',7200,'',2,'الربان','40 كجم',38000],[3,'الفخامة','',99001],[4,'الربان','25 كجم',99002],[5,'الفخامة','5 لتر',-99003],[6,'ألبان','2500 جرام',99004],['m11','','','',99005],['s7','','','',99006]]),'Prices');
     await page.locator('#importExcelInput').setInputFiles({name:'catalog-fallback.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:XLSX.write(compact,{bookType:'xlsx',type:'buffer'})});
     await page.waitForFunction(()=>Number(document.querySelector('[data-price-id="o14"]').value.replaceAll(',',''))===7200&&Number(document.querySelector('[data-price-id="r11"]').value.replaceAll(',',''))===38000&&!document.getElementById('importExcelInput').value);
     const imported=await page.evaluate(()=>collectFullFormState());
     const expected=canonicalPrices({...snapshot.prices,o14:7200,r11:38000});
     // Negative control: the comparison must reject a changed sibling even if formatting differs.
     assert.notDeepEqual(canonicalPrices({...snapshot.prices,o14:7200,r11:38000,o7:7200}),expected);count++;
     assert.deepEqual(canonicalPrices(imported.prices),expected,'fallback import changes exactly the two matched packages; all other 87 prices preserved');count++;
     ok(imported.notes===snapshot.notes&&imported.reportExtra.priceCatalogRevision==='v54.9','fallback preserves notes and catalog provenance');
     const durable=await page.evaluate(()=>JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')));
     assert.deepEqual(canonicalPrices(durable.prices),expected,'asynchronous import is persisted before success');count++;
     await page.reload({waitUntil:'load',timeout:60000});
     await page.waitForFunction(()=>moitQueueLoaded&&document.querySelectorAll('.price-input').length===89);
     const afterImportReload=await page.evaluate(()=>collectFullFormState());
     assert.deepEqual(canonicalPrices(afterImportReload.prices),expected,'all 89 prices survive reload after import');count++;
    }
    ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'district no viewport overflow');
    await page.goto(origin+'/ops.html',{waitUntil:'load',timeout:60000});
    await page.waitForFunction(()=>typeof ALL_ITEMS!=='undefined'&&ALL_ITEMS.length===89&&typeof MoitHybrid==='object');
    const ops=await page.evaluate(()=>{
      const d='المعلا',d2='البريقة',dt='2026-12-02';
      const raw={directorate:d,visitDate:dt,reportId:'fixture-old',revision:1,prices:{m11:99999,f4:99999,s7:90000,s8:80000,s9:12000,r1:30000}};
      const old=normalizeReport(raw),a=normalizeReport({...raw,reportId:'fixture-a',prices:{o11:40000,m11:20000,o14:0},extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9'})}),b=normalizeReport({...raw,directorate:d2,reportId:'fixture-b',prices:{o11:50000,m11:22000,o14:3500},extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9'})});
      const prices=computeConsolidatedPrices([a,b]),lookup=Object.fromEntries(prices.map(x=>[x.id,x]));
      filteredOvReports=[a,b];document.getElementById('ovPriceCatFilter').value='all';document.getElementById('ovPriceSearch').value='';renderOverviewPricesTable();
      const rows=document.querySelectorAll('#ovPricesTableBody tr').length,overviewMissing=[...document.querySelectorAll('#ovPricesTableBody tr')].filter(tr=>tr.cells[7]?.textContent.trim()==='غير مرصود').length;
      const prior=allReports;let merged,archiveRows,archiveMissing;
      try{
       allReports=[a,b];
       document.getElementById('mergedDateFrom').value=dt;document.getElementById('mergedDateTo').value=dt;
       const m=computeMergedExecutiveData();merged={full:m.prices.length,observed:m.observedPrices.length,spread:m.topSpread.map(p=>p.id)};
       openReportViewer(0);archiveRows=document.querySelectorAll('#rvContent tbody tr').length;archiveMissing=[...document.querySelectorAll('#rvContent tbody tr')].filter(tr=>tr.cells[4]?.textContent.trim()==='غير مرصود').length;
      }finally{allReports=prior;}
      return {old:old.prices,rows,overviewMissing,merged,archiveRows,archiveMissing,ids:ALL_ITEMS.map(x=>x.id),oil:lookup.o11,small:lookup.o14,milk:lookup.m11,raw:raw.prices,coverage:MoitAnalytics.coverage([a,b],ALL_ITEMS,ADEN_8_DIRS,()=>false)};
    });
    ok(ops.rows===89&&ops.ids.slice().sort().join(',')===ids.slice().sort().join(','),'ops real price table and district catalog parity');
    for(const group of orderGroups){assert.deepEqual(ops.ids.filter(id=>group.includes(id)),group,'ops descending package order');count++;}
    ok(!('m11' in ops.old)&&!('f4'in ops.old)&&!('s7'in ops.old)&&ops.old.s9===12000&&ops.raw.m11===99999,'old reused values not relabeled or mutated');
    ok(ops.oil.avg===45000&&ops.oil.spreadPct===25&&ops.small.avg===3500&&ops.small.count===1&&ops.milk.avg===21000,'exact averages, spread and zero omitted');
    ok(Math.abs(ops.coverage.itemPct-3/89*100)<1e-10,'coverage uses 89');
    ok(ops.overviewMissing===86,'overview unobserved state explicit');
    ok(ops.merged.full===89&&ops.merged.observed===3&&ops.merged.spread.length===2&&ops.merged.spread.includes('o11')&&ops.merged.spread.includes('m11'),'executive complete rows vs observed rankings');
    ok(ops.archiveRows===89&&ops.archiveMissing===87,'archive viewer complete rows, zero not observed');
    ok(errors.length===0,'no page errors '+name+' '+width+' '+errors.join(';'));
    console.log('CATALOG_BROWSER_PASS',name,width);
   }finally{await ctx.close();}
  }
  }finally{await browser.close();}
 }
 fs.writeFileSync('v549-browser-results.json',JSON.stringify({assertions:count,measurements:results,scope:'real Chromium/Firefox browser; fixture data only; no Google writes'},null,2));
 console.log('CATALOG_BROWSER_ASSERTIONS='+count);
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
