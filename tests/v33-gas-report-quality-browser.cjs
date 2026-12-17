'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium,firefox}=require('playwright'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs'),XLSX=require('xlsx-js-style');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out=path.resolve('gas-v33-quality-evidence');fs.mkdirSync(out,{recursive:true});
const deps={'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
const district='المعلا',a='أحمد سالم اختبار',b='محمد صالح اختبار',sh='معرض الشركة';
const registry={enabled:true,centralWriteContract:'gas-agent-v2',rows:[
 {agentId:'A1',directorate:district,name:a,addr:'العنوان المركزي',phone:'770000001',phone2:'770000002',type:'agent',status:'ACTIVE',revision:2},
 {agentId:'A2',directorate:district,name:b,addr:'',phone:'',type:'agent',status:'INACTIVE',revision:1},
 {agentId:'A3',directorate:'التواهي',name:a,addr:'',phone:'',type:'agent',status:'ACTIVE',revision:1},
 {agentId:'S1',directorate:district,name:sh,addr:'',phone:'',type:'showroom',status:'ACTIVE',revision:1}
]};
const report={directorate:district,visitDate:'2026-12-01',reportId:'FIXTURE-24',revision:1,gasTotal:305,gasRows:[
 {agentId:'A1',agent:a,loc:'عنوان قديم أ',qty:100,status:'صرف طبيعي'},
 {agent:a,loc:'عنوان قديم ب',qty:150,status:'صرف طبيعي'},
 {agent:b,qty:20,status:'صرف طبيعي'},{agent:b,qty:0,status:'موقف'},
 {qty:5,status:'صرف طبيعي'},{agent:'مخصص المديرية',qty:7,status:'تغطية مربع وكيل'},
 {agent:sh,qty:8,status:'معرض الشركة'},{agent:'مرشح غير معتمد تجريبي',qty:11,status:'صرف طبيعي'},
 {qty:0,status:'صرف طبيعي'},{qty:'',status:'صرف طبيعي'}
]};
const cells=(wb,n)=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:null});
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const browser=await engine.launch();try{
 const ctx=await browser.newContext({viewport:{width:1366,height:900},serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce'});
 let providerCalls=0,registryAvailable=false,registryReads=0,scopeRead=false,scopeReads=0,registryPartial=false,registryDelay=0;
 await ctx.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),f=deps[u.pathname.split('/').pop()];
  if(req.method()==='GET'&&f&&['cdn.jsdelivr.net','cdnjs.cloudflare.com'].includes(u.hostname))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(f)});
  if(req.method()==='POST'&&u.hostname==='script.google.com'){let body={};try{body=JSON.parse(req.postData()||'{}')}catch{}if(/gemini|provider|ai_generate/i.test(String(body.action||'')))providerCalls++;if(body.action==='read_data'&&scopeRead){scopeReads++;return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',reports:[report],syncMeta:{days:String(body.days),truncated:false,asOf:new Date().toISOString()}}});}if(body.action==='agent_registry_read'){registryReads++;if(registryDelay)await new Promise(r=>setTimeout(r,registryDelay));const bad={agentId:'FIX-BAD',directorate:district,name:'غير مسمى',type:'agent',status:'ACTIVE',revision:1,phone:'771111111',addr:'FIX-PRIVATE'};return route.fulfill({json:registryAvailable?{status:'success',...registry,rows:registryPartial?[...registry.rows,bad]:registry.rows}:{status:'error',code:'FIXTURE_UNAVAILABLE'}});}}
  return fixture(route);
 });
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.type()==='confirm'&&d.message().includes('DOCX')?d.accept():d.dismiss());
 await p.goto(origin+'/ops.html',{waitUntil:'load'});await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled);
 await p.evaluate(report=>{allReports=[normalizeReport(report)];v54SetAgentRegistry(null);switchTab('reports');switchSubReport('gas_analytics');renderGasAnalyticsPanel();},report);
 await p.waitForFunction(()=>document.getElementById('v33GasRegistryStatus').textContent.includes('تعذر قبول'));
 await p.locator('#gasRepPdfBtn').click();await p.locator('#v33GasExportOptions').waitFor({state:'visible'});
 await p.locator('#v33GasExportOptions button[value=export]').click();
 await p.waitForFunction(()=>!v341ExportFlight&&!window.MoitVisual551.busy()&&!document.getElementById('v341Checking').open);
 assert.equal(await p.locator('#pdfPreviewModal').isVisible(),false,'unverified registry cannot publish a misleading official report');
 registryAvailable=true;registryPartial=true;
 await p.locator('#v33GasRegistryRetry').click();
 await p.waitForFunction(()=>v341DiagnosticSummary()?.state==='PARTIAL'&&document.querySelectorAll('#gasMasterDbBody tr').length===4);
 const isolation=await p.evaluate(()=>({diagnostic:v341DiagnosticSummary(),count:v54GasSnapshot().count,model:computeGasAnalyticsData().registryCount,ledger:computeGasAnalyticsData().agentLedger.length}));
 assert.deepEqual([isolation.diagnostic.receivedRows,isolation.diagnostic.acceptedRows,isolation.diagnostic.quarantinedRows,isolation.count,isolation.model,isolation.ledger],[5,4,1,null,null,0]);
 assert.equal(isolation.diagnostic.reasonCounts.NAME_POLICY_MISMATCH,1);
 assert(!JSON.stringify(isolation).includes('FIX-BAD')&&!JSON.stringify(isolation).includes('771111111')&&!JSON.stringify(isolation).includes('FIX-PRIVATE'));
 await p.locator('#v341DiagnosticsBtn').click();await p.locator('#v341Diagnostics').waitFor({state:'visible'});assert((await p.locator('#v341Diagnostics pre').innerText()).includes('NAME_POLICY_MISMATCH'));await p.locator('#v341Diagnostics button').click();await p.locator('#v341Diagnostics').waitFor({state:'hidden'});
 registryDelay=450;
 await p.locator('#gasRepPdfBtn').click();await p.locator('#v33GasExportOptions').waitFor({state:'visible'});await p.locator('#v33GasExportOptions button[value=export]').click();
 await p.locator('#v341Checking').waitFor({state:'visible'});assert.equal(await p.evaluate(()=>window.MoitVisual551.busy()),false,'generation indicator must not run during preflight');
 await p.locator('#v341Checking button').click();await p.waitForFunction(()=>!v341ExportFlight&&!document.getElementById('v341Checking').open);assert.equal(await p.locator('#pdfPreviewModal').isVisible(),false);
 registryDelay=0;registryPartial=false;
 await p.locator('#v33GasRegistryRetry').click();
 await p.waitForFunction(()=>v54GasSnapshot().ready&&document.getElementById('gasKpiDbCount').textContent==='4');
 const model=await p.evaluate(({report})=>{
  allReports=[normalizeReport(report)];renderGasAnalyticsPanel();const d=computeGasAnalyticsData();
  return {count:d.registryCount,filtered:d.filteredRegistryCount,ledger:d.agentLedger.map(x=>({name:x.name,qty:x.totalCyl})),active:d.gasDetails.active,stopped:d.gasDetails.stopped,dispatches:d.totDispatches,declared:d.totCyl,recon:d.reconciliation.period,unknown:d.gasDetails.unidentified,card:document.getElementById('gasKpiDbCount').textContent,dbRows:document.querySelectorAll('#gasMasterDbBody tr').length,ledgerRows:document.querySelectorAll('#gasAgentLedgerBody tr').length};
 },{report});
 assert.equal(model.count,4);assert.equal(model.card,'4');assert.equal(model.dbRows,4);assert.equal(model.ledgerRows,3);assert.equal(model.active,2);assert.equal(model.stopped,1);assert.equal(model.dispatches,7);assert.equal(model.declared,305);
 assert.equal(model.recon.rawTotal,301);assert.equal(model.recon.declaredDifference,4);assert.deepEqual(model.recon.amounts,{matched:278,unresolved:16,nonAgent:7});assert.equal(model.ledger.find(x=>x.name===a).qty,250);
 assert(registryReads>=2,'registry retried');
 const checks=await p.evaluate(({registry,sh,district})=>{
  const snapshot=MoitAnalytics.gasRegistryV24Snapshot(registry);
  const invalid=MoitAnalytics.gasRegistryV24Snapshot({...registry,rows:registry.rows.map(x=>x.agentId==='S1'?{...x,type:'agent'}:x)});
  return {ready:snapshot.ready,showroom:snapshot.resolve(district,{agent:sh,status:'معرض الشركة'}).agent?.agentId,ordinary:snapshot.resolve(district,{agent:sh,status:'صرف طبيعي'}).agent??null,invalid:invalid.ready};
 },{registry,sh,district});
 assert.deepEqual(checks,{ready:true,showroom:'S1',ordinary:null,invalid:false});

 // Test the four profile choices, persistence, reset, cancel and no export with no sections.
 const dialog=p.locator('#v33GasExportOptions');
 await p.locator('#gasRepExcelBtn').click();await dialog.waitFor({state:'visible'});
 const checked=()=>dialog.locator('input[type=checkbox]:checked').evaluateAll(es=>es.map(e=>e.name));
 for(const [profile,expected] of [['executive',['summary','districts']],['company',['ledger','events','showrooms']],['technical',['summary','reconcile','audit']],['operational',['summary','districts','ledger','events','showrooms']]]){
  await dialog.locator('select[name=profile]').selectOption(profile);assert.deepEqual(await checked(),expected);
 }
 await dialog.locator('select[name=profile]').selectOption('company');await dialog.locator('[data-v34-save]').click();await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
 await p.locator('#gasRepExcelBtn').click();await dialog.waitFor({state:'visible'});assert.deepEqual(await checked(),['ledger','events','showrooms']);
 await dialog.locator('[data-v34-reset]').click();assert.deepEqual(await checked(),['summary','districts','ledger','events','showrooms']);
 await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
 // Real report-only read through the existing wrapper, no report or filter replacement.
 scopeRead=true;
 const isolated=await p.evaluate(async()=>{
  const prev=allReports,meta=window.__OPS_SYNC_META,filters=v34GasFilters();
  const result=await v34LoadReportScope({...filters,f:'',t:''},window.__moitOpsToken);
  return {sameReports:prev===allReports,sameMeta:meta===window.__OPS_SYNC_META,sameFilters:JSON.stringify(filters)===JSON.stringify(v34GasFilters()),count:result.reports.length,coverage:result.coverage.complete};
 });
 scopeRead=false;assert.equal(scopeReads,1);assert.deepEqual(isolated,{sameReports:true,sameMeta:true,sameFilters:true,count:1,coverage:true});
 // Verify the same explicit partial warning reaches all three format-specific renderer calls.
 const exportGuard=await p.evaluate(async()=>{
  const captures=[],saved=[saveStyledWorkbook,downloadWordDoc,openPdfPreview],oldMeta=window.__OPS_SYNC_META,card=document.getElementById('gxCoverage'),oldState=card.dataset.state;
  saveStyledWorkbook=(s)=>captures.push({kind:'excel',value:s[0].scopeNote});
  downloadWordDoc=(t,sub,body)=>captures.push({kind:'word',value:t+' '+sub+' '+body});
  openPdfPreview=(t,sub,body)=>captures.push({kind:'pdf',value:t+' '+sub+' '+body});
  try{
   window.__OPS_SYNC_META={days:'30',truncated:true,asOf:new Date().toISOString()};card.dataset.state='ready';
   await gasExport('excel',{summary:true},window.__moitOpsToken);
   await gasExport('word',{limited:true},window.__moitOpsToken);
   const blocked=captures.length===0;
   for(const k of ['excel','word','pdf'])await gasExport(k,{summary:true,limited:true},window.__moitOpsToken);
   return {blocked,captures:captures.map(x=>({kind:x.kind,warning:x.value.includes('بيانات جزئية / غير معتمدة'),scope:x.value.includes('المطلوب')}))};
  }finally{[saveStyledWorkbook,downloadWordDoc,openPdfPreview]=saved;window.__OPS_SYNC_META=oldMeta;card.dataset.state=oldState;}
 });
 assert(exportGuard.blocked);assert.deepEqual(exportGuard.captures,['excel','word','pdf'].map(kind=>({kind,warning:true,scope:true})));
 await p.evaluate(()=>{window.__OPS_SYNC_META={days:'all',truncated:false,asOf:new Date().toISOString()};document.getElementById('gxCoverage').dataset.state='ready';});
 const opts=await p.evaluate(()=>{
  const d=computeGasAnalyticsData(),base={summary:true,districts:true,ledger:true,events:true,showrooms:true};
  return {official:gasExportHtml(d,base),audit:gasExportHtml(d,{audit:true}),recon:gasExportHtml(d,{reconcile:true})};
 });
 assert(!opts.official.includes('FIXTURE-24')&&!opts.official.includes('UNPROVEN_ZERO')&&!opts.official.includes('مرجع التقرير'));
 assert(opts.audit.includes('FIXTURE-24')&&opts.audit.includes('UNPROVEN_ZERO'));
 assert(!opts.recon.includes('FIXTURE-24')&&!opts.recon.includes('مرجع التقرير'));
 const filter=await p.evaluate(({district,a})=>{document.getElementById('gasRepDirFilter').value=district;document.getElementById('gasRepSearchInput').value=a;renderGasAnalyticsPanel();const x=computeGasAnalyticsData();document.getElementById('gasRepDirFilter').value='';document.getElementById('gasRepSearchInput').value='';renderGasAnalyticsPanel();return {count:x.registryCount,filtered:x.filteredRegistryCount,ledger:x.agentLedger.length,total:x.totCyl};},{district,a});
 assert.deepEqual(filter,{count:4,filtered:1,ledger:1,total:305});
 const widths=[];for(const w of [360,390,768,1366,1920]){await p.setViewportSize({width:w,height:900});await p.locator('#gasKpiDbCount').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,name+'-'+w+'.png')});const g=await p.locator('#subrep-gas_analytics').evaluate(e=>({width:e.getBoundingClientRect().width,rtl:getComputedStyle(e).direction,tableScroll:e.querySelector('#gasMasterDbBody').closest('table').parentElement.scrollWidth>=e.querySelector('#gasMasterDbBody').closest('table').parentElement.clientWidth}));assert(g.width<=w+2&&g.rtl==='rtl'&&g.tableScroll);widths.push({w,...g});}
 await p.setViewportSize({width:1366,height:900});
 async function choose(btn,extra=[]){
  await p.locator(btn).click();const dialog=p.locator('#v33GasExportOptions');await dialog.waitFor({state:'visible'});
  for(const key of ['registry','reconcile','audit'])await dialog.locator('input[name='+key+']').setChecked(extra.includes(key));
  await dialog.locator('button[value=export]').click();
 }
 const [xd]=await Promise.all([p.waitForEvent('download',{timeout:90000}),choose('#gasRepExcelBtn')]);assert.equal(await xd.failure(),null);const xp=path.join(out,name+'-gas.xlsx');await xd.saveAs(xp);
 const wb=XLSX.readFile(xp),ledger=cells(wb,'كشف_صرف_الوكلاء'),kpis=cells(wb,'مؤشرات_الغاز');
 assert.equal(ledger.find(r=>r[1]===a)[6],250);const registryKpi=kpis.find(r=>r[0]==='إجمالي السجل المركزي للوكلاء والمعارض');assert(registryKpi,'missing exact registry KPI label in actual workbook');assert.equal(registryKpi[1],4);
 assert(!wb.SheetNames.includes('جودة_بيانات_الغاز')&&!wb.SheetNames.includes('قاعدة_بيانات_الوكلاء')&&!wb.SheetNames.includes('مراجع_التقارير'));
 await p.waitForFunction(()=>!window.MoitVisual551.busy());
 const [ad]=await Promise.all([p.waitForEvent('download',{timeout:90000}),choose('#gasRepExcelBtn',['audit','registry','reconcile'])]);const ap=path.join(out,name+'-audit.xlsx');await ad.saveAs(ap);
 const audit=XLSX.readFile(ap);assert(cells(audit,'مراجع_التقارير').some(r=>r.includes('FIXTURE-24')));assert(cells(audit,'جودة_بيانات_الغاز').some(r=>r.some(v=>String(v).includes('UNPROVEN_ZERO'))));assert(!cells(audit,'مصالحة_كميات_الغاز')[0].includes('مرجع التقرير'));
 await p.waitForFunction(()=>!window.MoitVisual551.busy());
 const [wd]=await Promise.all([p.waitForEvent('download',{timeout:90000}),choose('#gasRepWordBtn')]);assert.equal(await wd.failure(),null);const wp=path.join(out,name+'-gas.docx');await wd.saveAs(wp);
 const xml=execFileSync('unzip',['-p',wp,'word/document.xml'],{encoding:'utf8'});assert(xml.includes(a)&&xml.includes('250')&&!xml.includes('FIXTURE-24')&&!xml.includes('UNPROVEN_ZERO')&&!xml.includes('مرجع التقرير'));assert(xml.includes('landscape'));
 await p.waitForFunction(()=>!window.MoitVisual551.busy());
 await choose('#gasRepPdfBtn');const preview=p.locator('#pdfPreviewPaper');await preview.waitFor({state:'visible',timeout:90000});
 const previewText=await preview.innerText();assert(previewText.includes(a)&&previewText.includes('250')&&!previewText.includes('FIXTURE-24')&&!previewText.includes('مرجع التقرير'));
 await preview.screenshot({path:path.join(out,name+'-pdf-preview.png')});
 const [pd]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>downloadCurrentPdf())]);assert.equal(await pd.failure(),null);const pp=path.join(out,name+'-gas.pdf');await pd.saveAs(pp);
 const pdf=await PDFDocument.load(fs.readFileSync(pp));assert(pdf.getPageCount()>0);for(const page of pdf.getPages()){assert(page.getWidth()>page.getHeight());assert(Math.abs(page.getWidth()-841.89)<2&&Math.abs(page.getHeight()-595.28)<2,'A4 landscape dimensions');}execFileSync('pdftoppm',['-r','90','-png',pp,path.join(out,name+'-page')],{timeout:120000});
 const pages=fs.readdirSync(out).filter(x=>x.startsWith(name+'-page-')&&x.endsWith('.png'));assert.equal(pages.length,pdf.getPageCount());for(const f of pages){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let ink=0;for(let y=Math.ceil(im.height*.17);y<Math.floor(im.height*.91);y++)for(let x=0;x<im.width;x++){const k=(y*im.width+x)*4;if(Math.max(im.data[k],im.data[k+1],im.data[k+2])<150)ink++;}assert(ink>im.width*im.height*.0005,'empty body '+f);}
 // Real limited exports must carry the warning on every relevant output surface.
 await p.evaluate(()=>{window.__OPS_SYNC_META={days:'30',truncated:true,asOf:new Date().toISOString()};document.getElementById('gxCoverage').dataset.state='ready';});
 const limited={summary:true,districts:true,ledger:true,events:true,showrooms:true,limited:true};
 const direct=kind=>p.evaluate(({kind,limited})=>gasExport(kind,limited,window.__moitOpsToken),{kind,limited});
 const [lx]=await Promise.all([p.waitForEvent('download',{timeout:90000}),direct('excel')]);const lxp=path.join(out,name+'-limited.xlsx');await lx.saveAs(lxp);const lw=XLSX.readFile(lxp);
 for(const sn of lw.SheetNames)assert(String(lw.Sheets[sn].A2.v).includes('بيانات جزئية / غير معتمدة'),'limited sheet warning '+sn);
 const [ld]=await Promise.all([p.waitForEvent('download',{timeout:90000}),direct('word')]);const ldp=path.join(out,name+'-limited.docx');await ld.saveAs(ldp);
 const footer=execFileSync('unzip',['-p',ldp,'word/footer1.xml'],{encoding:'utf8'});assert(footer.includes('بيانات جزئية / غير معتمدة'),'repeated DOCX footer');
 await direct('pdf');assert((await p.locator('#pdfPreviewPaper').innerText()).includes('بيانات جزئية / غير معتمدة'));
 const [lp]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>downloadCurrentPdf())]);const lpp=path.join(out,name+'-limited.pdf');await lp.saveAs(lpp);const lpdf=await PDFDocument.load(fs.readFileSync(lpp));
 execFileSync('pdftoppm',['-r','90','-png',lpp,path.join(out,name+'-limited-page')],{timeout:120000});
 const marks=fs.readdirSync(out).filter(f=>f.startsWith(name+'-limited-page-')&&f.endsWith('.png'));assert.equal(marks.length,lpdf.getPageCount());
 for(const f of marks){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let red=0;for(let y=Math.floor(im.height*.965);y<im.height;y++)for(let x=0;x<Math.floor(im.width*.3);x++){const i=(y*im.width+x)*4;if(im.data[i]>im.data[i+1]+45&&im.data[i]>im.data[i+2]+45&&im.data[i+1]<130)red++;}assert(red>15,'limited page marker missing '+f);}
 assert.equal(providerCalls,0);assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,name+'-results.json'),JSON.stringify({model,filter,widths,pages:pages.length,providerCalls,errors,isolated,exportGuard,profilesVerified:true,registryIsolation:isolation.diagnostic,preflightCancellation:true,limitedPages:lpdf.getPageCount(),limitedWarnings:true},null,2));console.log('PASS '+name+' gas dashboard / real PDF, DOCX, XLSX / '+pages.length+' PDF pages');
 await ctx.close();
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
