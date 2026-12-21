'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium,firefox}=require('playwright'),XLSX=require('xlsx-js-style'),{PDFDocument}=require('pdf-lib');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out='v342-evidence';fs.mkdirSync(out,{recursive:true});
const deps={'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const b=await engine.launch();try{
 const context=await b.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',acceptDownloads:true});let posts=0;
 await context.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());if(q.method()!=='GET'){posts++;return route.abort();}const local=deps[u.pathname.split('/').pop()];if(local)return route.fulfill({path:local,contentType:'application/javascript'});return fixture(route);});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>{errors.push(String(e));console.error('V342_PAGE_ERROR',String(e));});p.on('dialog',d=>d.dismiss());await p.goto(origin+'/ops.html',{waitUntil:'load',timeout:90000});await p.waitForFunction(()=>typeof V342Tracking!=='undefined'&&window.XLSX&&window.jspdf&&window.html2canvas);
 const result=await p.evaluate(()=>{
 const a='2025-01-01',b='2025-01-02',mk=(d,date,timestamp,i)=>normalizeReport({directorate:d,visitDate:date,timestamp,reportId:'fixture-'+i,revision:1,prices:{},extraDataJson:'{}'});
 allReports=[mk('المعلا',a,a+'T19:00:01Z',1),mk('التواهي',a,a+'T10:00:00Z',2),mk('صيرة',a,'',3),mk('المعلا',b,b+'T22:10:00Z',4)];
 window.__moitOpsToken='v342-fixture';hideOpsLockOverlay();window.__OPS_SYNC_META={days:'all',complete:true};refreshAllViews();gxCoverageState('success');
 const by=id=>document.getElementById(id),set=(id,value)=>{by(id).value=value;by(id).dispatchEvent(new Event('change'))};
 const general=by('ovPeriodSelect').value;set('v342Day',a);set('v342DailySort','asc');
 const first=[...by('gxDirDailyGrid').children].map(x=>x.textContent),cards=by('gxDirDailyGrid').children.length,missing=by('gxDirDailyGrid').querySelectorAll('[data-state=missing]').length,stamp=gxCoverageAt.getTime();
 set('v342Day',b);const next=by('gxDirDailyGrid').textContent;set('v342Day',a);const preserved=general===by('ovPeriodSelect').value&&stamp===gxCoverageAt.getTime();
 const timings=[];for(let i=0;i<40;i++){const t=performance.now();set('v342Day',i%2?a:b);timings.push(performance.now()-t);}set('v342Day',a);
 by('gxDirDailyGrid').querySelector('button').click();const archive=[by('arcDirFilter').value,by('arcDateFrom').value,by('arcDateTo').value,by('arcTableBody').textContent];
 by('arcTableBody').querySelector('button').click();
 return {first,cards,missing,next,preserved,archive,timings};
 });
 assert.equal(result.cards,8);assert.equal(result.missing,5);assert.match(result.first[0],/التواهي.*01:00/);assert.match(result.first[1],/المعلا.*10:00/);assert.match(result.next,/اليوم التالي/);assert.equal(result.preserved,true);assert.deepEqual(result.archive.slice(0,3),['التواهي','2025-01-01','2025-01-01']);await p.waitForFunction(()=>!document.getElementById('reportViewerModal').classList.contains('hidden')&&document.getElementById('rvSub').textContent.includes('وقت الإرسال المسجّل'));result.viewer=await p.locator('#rvSub').textContent();assert.match(result.viewer,/01:00:00/);
 // Close report modal by existing controls; programmatic navigation mirrors existing tab handlers.
 await p.waitForFunction(()=>!window.MoitVisual551.busy());await p.locator('#rvCloseBtn').click();await p.evaluate(()=>switchTab('overview'));
 assert.equal(await p.locator('#v342Day').inputValue(),'2025-01-01');
 const perf=await p.evaluate(()=>{switchTab('reports');switchSubReport('tracking342');const by=id=>document.getElementById(id);by('v342From').value='2025-01-01';by('v342To').value='2025-01-02';by('v342Dir').value='المعلا';let m=v342Performance();const before=m.values[0];by('v342Policy').checked=true;by('v342Deadline').value='22:00';document.querySelectorAll('#v342Weekdays input').forEach(x=>x.checked=true);m=v342Performance();return {before,after:m.values[0],details:m.details,note:m.description};});
 assert.equal(perf.before.at(-1),'غير قابل للحساب');assert.equal(perf.after.at(-1),'0.0٪');assert.equal(perf.details.length,2);assert.match(perf.details[1][3],/اليوم التالي/);assert.match(perf.details[0][2],/متأخر/);
 console.log('V342 viewer and performance assertions PASS '+name);const excel=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.evaluate(()=>document.getElementById('v342Excel').click())]);assert.equal(await excel[0].failure(),null);const xb=fs.readFileSync(await excel[0].path());fs.writeFileSync(path.join(out,name+'.xlsx'),xb);const wb=XLSX.read(xb,{type:'buffer'});const rr=XLSX.utils.sheet_to_json(wb.Sheets['التوقيتات'],{header:1});assert.equal(rr.length,6);assert.match(JSON.stringify(rr),/اليوم التالي/);console.log('V342 actual Excel PASS '+name);
 await p.evaluate(()=>document.getElementById('v342Pdf').click());await p.waitForFunction(()=>document.querySelector('#pdfPreviewPaper table.rep'));assert.match(await p.locator('#pdfPreviewPaper').textContent(),/متابعة أداء المديريات/);const dl=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>document.getElementById('pdfDownloadBtn').click())]);assert.equal(await dl[0].failure(),null);const pb=fs.readFileSync(await dl[0].path());const pdf=await PDFDocument.load(pb);assert.ok(pdf.getPageCount()>0);fs.writeFileSync(path.join(out,name+'.pdf'),pb);
 await p.evaluate(()=>{const m=document.getElementById('pdfPreviewModal');m.classList.add('hidden');m.classList.remove('flex');});await p.screenshot({path:path.join(out,name+'-desktop.png')});await p.setViewportSize({width:390,height:844});await p.screenshot({path:path.join(out,name+'-mobile.png')});console.log('V342 actual PDF PASS '+name+' pages='+pdf.getPageCount());
 const checks=await p.evaluate(()=>{const by=id=>document.getElementById(id);let c=by('v342Heat');const overflow=c.scrollWidth>=c.clientWidth;window.__OPS_SYNC_META={days:'7',truncated:true};gxCoverageState('success');switchTab('overview');const partial=by('gxDirDailyGrid').querySelectorAll('[data-state=missing]').length;gxCoverageState('error');const stale=by('gxCoverage').dataset.state;showOpsLockOverlay();return {overflow,partial,stale,locked:by('gxDirDailyGrid').querySelectorAll('[data-state=reported]').length,cleared:by('v342Heat').children.length};});
 assert.equal(checks.partial,0);assert.equal(checks.stale,'stale');assert.equal(checks.locked,0);assert.equal(checks.cleared,0);assert.deepEqual(errors,[]);assert.equal(posts,0,'tracking must not issue requests');
 fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({result,perf,checks,posts,errors,pdfPages:pdf.getPageCount()},null,2));console.log('V342_BROWSER_PASS '+name);
 }finally{await b.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
