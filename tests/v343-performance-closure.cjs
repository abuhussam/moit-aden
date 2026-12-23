'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium,firefox}=require('playwright');
const out='v343-evidence';fs.mkdirSync(out,{recursive:true});
const origin='http://localhost:17843',deps={'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
async function sample(browser,dist,candidate){
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',reducedMotion:'reduce'}),errors=[],requests=[];
 try{
 await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());if(q.method()==='GET'&&u.origin===origin){const file=path.join(dist,path.basename(u.pathname));return fs.existsSync(file)?route.fulfill({path:file}):route.abort();}const local=deps[u.pathname.split('/').pop()];if(q.method()==='GET'&&local)return route.fulfill({path:local,contentType:'application/javascript'});if(q.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();requests.push({method:q.method(),host:u.hostname});return route.abort();});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());await p.goto(origin+'/ops.html',{waitUntil:'load',timeout:90000});await p.waitForFunction(()=>typeof normalizeReport==='function'&&window.XLSX);
 const result=await p.evaluate(candidate=>{
 const by=id=>document.getElementById(id),date=i=>daysAgoIso(i),row={item:'سلعة اختبار',size:'كرتون ونصف',firm:'منشأة اختبار',qty:1.5,action:'تحريز'};
 allReports=Array.from({length:90},(_,i)=>ADEN_8_DIRS.map((d,j)=>normalizeReport({_source:'cloud',directorate:d,visitDate:date(i),timestamp:date(i)+'T09:00:00Z',reportId:'fixture-'+i+'-'+j,revision:1,prices:{f1:10000+i},extraDataJson:JSON.stringify({seizRows:Array.from({length:7},(_,k)=>({...row,item:'سلعة '+k,date:date(i),action:k%2?'إتلاف':'تحريز'})),actions:{a5:1,a6:1}})}))).flat();
 window.__moitOpsToken='v343-performance';hideOpsLockOverlay();window.__OPS_SYNC_META={days:'all',complete:true};gxCoverageState('success');
 const measure=fn=>{for(let i=0;i<5;i++)fn(i);const a=[];for(let i=0;i<30;i++){const t=performance.now();fn(i);a.push(performance.now()-t);}a.sort((a,b)=>a-b);return {samples:a.length,median:(a[14]+a[15])/2,p95:a[28]};};
 by('ovPeriodSelect').value='month';switchTab('overview');const overview=measure(()=>renderOverview());
 let invalidation=null;
 if(candidate){
  const body=by('ovPricesTableBody'),before=body.firstElementChild,chart=charts.ovDirs,card=by('v343OverviewBody').firstElementChild;
  renderOverview();const reused=before===body.firstElementChild&&chart===charts.ovDirs&&card===by('v343OverviewBody').firstElementChild;
  const r=allReports[0],price=r.prices.f1,oldFirms=r.firmsCovered,oldNumeric=r._numericStates;
  const text=body.textContent;r.prices.f1=price+99999;r.firmsCovered=12345;
  // A missing-field observation must be explicitly observed before changing it.
  const oldMissing=r.missingFields;r.missingFields=(oldMissing||[]).filter(k=>k!=='firmsCovered');r._numericStates={...oldNumeric,firmsCovered:{state:'observed',value:12345}};
  renderOverview();const changed=body.firstElementChild!==before&&body.textContent!==text&&charts.ovDirs!==chart;
  r.prices.f1=price;r.firmsCovered=oldFirms;r._numericStates=oldNumeric;r.missingFields=oldMissing;renderOverview();
  const restored=body.textContent===text;
  const search=by('ovPriceSearch');search.value='V343-NO-SUCH-COMMODITY';renderOverviewPricesTable();const filtered=body.textContent.includes('لا توجد نتائج مطابقة');search.value='';renderOverviewPricesTable();
  invalidation={reused,changed,restored,filtered,filterRestored:body.textContent===text};
 }

 switchTab('aggregator');aggActivePeriod='all';aggSpecificDate='';const aggregator=measure(()=>renderAggregatorTab());
 switchTab('archive');by('arcDateFrom').value='';by('arcDateTo').value='';by('arcDirFilter').value='all';by('arcSearchInput').value='';const archive=measure(()=>renderArchive());
 const filter=measure(i=>{by('arcDateFrom').value=date(i%30);renderArchive();});
 let projection=null,details=null,cold=null,rows=null,layout=null;
 if(candidate){v343Clear();const t=performance.now(),s=v343Snapshot(allReports);cold=performance.now()-t;rows=s.rows.length;switchTab('aggregator');by('v343AggPanel').open=true;projection=measure(i=>v343Snapshot(allReports,{from:date(i%30),to:date(0)}));details=measure(i=>{by('v343Kind').value=i%2?'seizure':'destruction';v343Page=i%3;v343RenderAgg();});layout={rows:by('v343AggDetails').querySelectorAll('tbody tr').length,total:v343AggSnapshot().rows.length};}
 return {overview,aggregator,archive,filter,projection,details,cold,rows,layout,invalidation,reports:allReports.length};
 },candidate);
 if(candidate){result.rtl=[];for(const width of [320,390,768,1366]){await p.setViewportSize({width,height:900});const shape=await p.evaluate(()=>{const e=document.getElementById('v343AggPanel'),r=e.getBoundingClientRect(),buttons=[...e.querySelectorAll('button')].filter(b=>!b.hidden);return {width:innerWidth,rtl:getComputedStyle(e).direction==='rtl',panel:r.width>0,controls:buttons.every(b=>{const t=b.getBoundingClientRect();return t.width>0&&t.left>=r.left-1&&t.right<=r.right+1;}),tableRows:document.querySelectorAll('#v343AggDetails tbody tr').length};});result.rtl.push(shape);await p.screenshot({path:path.join(out,'perf-'+browser.browserType().name()+'-'+width+'.png')});}}
 result.errors=errors;result.requests=requests;return result;
 }finally{await ctx.close();}
}
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const browser=await engine.launch();try{const before=await sample(browser,path.resolve(process.env.V343_BASE_DIST),false),after=await sample(browser,path.resolve('hosting-dist'),true);fs.writeFileSync(path.join(out,name+'-performance.json'),JSON.stringify({before,after},null,2));console.log('V343 PERF '+name+' '+JSON.stringify({before,after}));assert.equal(before.reports,720);assert.equal(after.reports,720);assert.equal(after.rows,5040);assert.deepEqual(after.invalidation,{reused:true,changed:true,restored:true,filtered:true,filterRestored:true});assert.equal(after.layout.total,5040);assert(after.layout.rows<=50);for(const k of ['overview','aggregator','archive','filter'])assert(after[k].p95<=Math.max(40,before[k].p95+25),k+' p95 regression');assert(after.cold<=500,'cold projection');assert(after.projection.p95<=100,'warm projection');assert(after.details.p95<=100,'warm details');assert(after.rtl.every(r=>r.rtl&&r.panel&&r.controls));assert.deepEqual(before.errors,[]);assert.deepEqual(after.errors,[]);}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exitCode=1;});
