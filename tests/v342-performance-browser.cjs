'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium,firefox}=require('playwright');
const out='v342-evidence';fs.mkdirSync(out,{recursive:true});
const candidate=path.resolve('hosting-dist'),baseline=path.resolve(process.env.V342_BASE_DIST);
const deps={'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
const origin='http://localhost:17842';
async function sample(browser,dist,isNew){
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block'});let requests=0;const errors=[];
 try{
 await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());if(u.origin===origin&&q.method()==='GET'){const file=path.join(dist,path.basename(u.pathname));return fs.existsSync(file)?route.fulfill({path:file}):route.abort();}
 const local=deps[u.pathname.split('/').pop()];if(q.method()==='GET'&&local)return route.fulfill({path:local,contentType:'application/javascript'});
 if(q.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();requests++;return route.abort();});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());await p.goto(origin+'/ops.html',{waitUntil:'load',timeout:90000});await p.waitForFunction(()=>typeof normalizeReport==='function'&&window.XLSX);
 const before=requests;
 const result=await p.evaluate(isNew=>{
 const by=id=>document.getElementById(id),date=i=>daysAgoIso(i);
 allReports=Array.from({length:90},(_,i)=>ADEN_8_DIRS.map((d,j)=>normalizeReport({directorate:d,visitDate:date(i),timestamp:date(i)+'T'+String(8+j).padStart(2,'0')+':00:00Z',reportId:'synthetic-'+i+'-'+j,revision:1,prices:{},extraDataJson:'{}'}))).flat();
 window.__moitOpsToken='benchmark-local';hideOpsLockOverlay();window.__OPS_SYNC_META={days:'all',complete:true};if(isNew)by('v342Day').value=todayIso();
 const measure=fn=>{for(let i=0;i<5;i++)fn();const arr=[];for(let i=0;i<30;i++){const t=performance.now();fn();arr.push(performance.now()-t);}arr.sort((a,b)=>a-b);return {samples:arr.length,p50:arr[14],p95:arr[28]};};
 const dashboard=measure(()=>gxCoverageState('success'));
 by('arcDirFilter').value='all';by('arcDateFrom').value='';by('arcDateTo').value='';by('arcSearchInput').value='';switchTab('archive');
 const archive=measure(()=>renderArchive());
 const nav=[...document.querySelectorAll('#mainTabsTrack [data-tab]')].map(n=>[n.dataset.tab,n.textContent.replace(/\s+/g,' ').trim().replace(/(?:10|11) تقارير/,'عدد التقارير'),n.className]);
 const subtabs=[...document.querySelectorAll('#reportsSubtabsTrack [data-subrep]')].map(n=>[n.dataset.subrep,n.textContent.trim(),n.className]);
 let sort=null,analysis=null,pagination=null;
 if(isNew){by('v342ArcSort').value='asc';sort=measure(()=>renderArchive());const table=by('arcTableBody');const page1=table.rows.length,first=table.rows[0].cells[2].textContent,last=table.rows[49].cells[2].textContent;by('arcNextPageBtn').click();const second=table.rows[0].cells[2].textContent;pagination={page1,first,last,second,expectedFirst:fmtDateDMY(date(89)),expectedLast:fmtDateDMY(date(83)),expectedSecond:fmtDateDMY(date(83)),page:arcCurrentPage};by('v342ArcSort').value='';switchTab('reports');switchSubReport('tracking342');by('v342From').value=date(29);by('v342To').value=date(0);analysis=measure(()=>v342Performance());}
 return {dashboard,archive,sort,analysis,pagination,nav,subtabs,reports:allReports.length};
 },isNew);
 result.network=requests-before;result.errors=errors;return result;
 }finally{await ctx.close();}
}
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const b=await engine.launch();try{
 const before=await sample(b,baseline,false),after=await sample(b,candidate,true);
 const summary={browser:name,before,after};fs.writeFileSync(path.join(out,name+'-benchmark.json'),JSON.stringify(summary,null,2));console.log('V342 BENCHMARK '+name+' '+JSON.stringify({before:{dashboard:before.dashboard,archive:before.archive,network:before.network},after:{dashboard:after.dashboard,archive:after.archive,sort:after.sort,analysis:after.analysis,network:after.network}}));
 assert.equal(before.reports,720);assert.equal(after.reports,720);assert.deepEqual(after.nav,before.nav);assert.deepEqual(after.subtabs.slice(0,-1),before.subtabs);assert.equal(after.subtabs.at(-1)[0],'tracking342');assert.equal(after.network,0);assert.equal(before.network,0);
 assert.deepEqual(after.errors,[]);assert.deepEqual(before.errors,[]);
 const x=after.pagination;assert.equal(x.page1,50);assert.equal(x.page,2);assert.equal(x.first,x.expectedFirst);assert.equal(x.last,x.expectedLast);assert.equal(x.second,x.expectedSecond);
 // Existing views: budget the small additional formatting/rendering overhead against identical synthetic records.
 for(const k of ['dashboard','archive']){assert.ok(after[k].p95<=Math.max(40,before[k].p95+25),k+' unreasonable regression');}
 assert.ok(after.sort.p95<150,'archive sort exceeds interactive budget');assert.ok(after.analysis.p95<250,'30-day analysis exceeds interactive budget');
 }finally{await b.close();}}})().catch(e=>{console.error(e);process.exitCode=1});
