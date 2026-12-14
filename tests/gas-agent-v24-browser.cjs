'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium,firefox}=require('playwright'),{PDFDocument}=require('pdf-lib'),{PNG}=require('pngjs'),XLSX=require('xlsx-js-style');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out=path.resolve('gas-v24-evidence');fs.mkdirSync(out,{recursive:true});
const deps={'html2canvas.min.js':require.resolve('html2canvas/dist/html2canvas.min.js'),'jspdf.umd.min.js':require.resolve('jspdf/dist/jspdf.umd.min.js'),'xlsx.bundle.js':require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),'chart.umd.min.js':path.join(path.dirname(require.resolve('chart.js')),'chart.umd.js')};
const district='المعلا',a='أحمد سالم اختبار',b='محمد صالح اختبار',sh='معرض تجريبي الشركة';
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
 let providerCalls=0;
 await ctx.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),f=deps[u.pathname.split('/').pop()];
  if(req.method()==='GET'&&f&&['cdn.jsdelivr.net','cdnjs.cloudflare.com'].includes(u.hostname))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(f)});
  if(req.method()==='POST'&&u.hostname==='script.google.com'){let body={};try{body=JSON.parse(req.postData()||'{}')}catch{}if(/gemini|provider|ai_generate/i.test(String(body.action||'')))providerCalls++;if(body.action==='agent_registry_read')return route.fulfill({json:{status:'success',...registry}});}
  return fixture(route);
 });
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.type()==='confirm'&&d.message().includes('DOCX')?d.accept():d.dismiss());
 await p.goto(origin+'/ops.html',{waitUntil:'load'});await p.locator('#opsEntryPinInput').fill('2468');await p.locator('#opsEntryUnlockBtn').click();await p.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled);
 const model=await p.evaluate(({registry,report})=>{
  allReports=[normalizeReport(report)];v54SetAgentRegistry(registry,++v54RegistryReadSeq);
  switchTab('reports');switchSubReport('gas_analytics');
  for(const id of ['gasRepFrom','gasRepTo','gasRepDirFilter','gasRepStatusFilter','gasRepSearchInput'])document.getElementById(id).value='';
  renderGasAnalyticsPanel();const d=computeGasAnalyticsData();
  return {count:d.registryCount,filtered:d.filteredRegistryCount,ledger:d.agentLedger.map(x=>({name:x.name,qty:x.totalCyl})),active:d.gasDetails.active,stopped:d.gasDetails.stopped,dispatches:d.totDispatches,declared:d.totCyl,recon:d.reconciliation.period,unknown:d.gasDetails.unidentified,card:document.getElementById('gasKpiDbCount').textContent,dbRows:document.querySelectorAll('#gasMasterDbBody tr').length,ledgerRows:document.querySelectorAll('#gasAgentLedgerBody tr').length};
 },{registry,report});
 assert.equal(model.count,4);assert.equal(model.card,'4');assert.equal(model.dbRows,4);assert.equal(model.ledgerRows,3);assert.equal(model.active,2);assert.equal(model.stopped,1);assert.equal(model.dispatches,7);assert.equal(model.declared,305);
 assert.equal(model.recon.rawTotal,301);assert.equal(model.recon.declaredDifference,4);assert.equal(model.recon.balanced,true);assert.deepEqual(model.recon.amounts,{matched:278,unresolved:16,nonAgent:7});assert.equal(model.ledger.find(x=>x.name===a).qty,250);
 assert(!(await p.locator('#gasAgentLedgerBody').innerText()).includes('غير مسمى'));
 assert(!(await p.locator('#gasMasterDbBody').innerText()).includes('مرشح غير معتمد'));
 const filter=await p.evaluate(({district,a})=>{document.getElementById('gasRepDirFilter').value=district;document.getElementById('gasRepSearchInput').value=a;renderGasAnalyticsPanel();const x=computeGasAnalyticsData();document.getElementById('gasRepDirFilter').value='';document.getElementById('gasRepSearchInput').value='';renderGasAnalyticsPanel();return {count:x.registryCount,filtered:x.filteredRegistryCount,ledger:x.agentLedger.length,total:x.totCyl};},{district,a});
 assert.deepEqual(filter,{count:4,filtered:1,ledger:1,total:305});
 const widths=[];for(const w of [360,390,768,1366,1920]){await p.setViewportSize({width:w,height:900});await p.locator('#gasKpiDbCount').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,name+'-'+w+'.png')});const g=await p.locator('#subrep-gas_analytics').evaluate(e=>({width:e.getBoundingClientRect().width,rtl:getComputedStyle(e).direction,tableScroll:e.querySelector('#gasMasterDbBody').closest('table').parentElement.scrollWidth>=e.querySelector('#gasMasterDbBody').closest('table').parentElement.clientWidth}));assert(g.width<=w+2&&g.rtl==='rtl'&&g.tableScroll);widths.push({w,...g});}
 await p.setViewportSize({width:1366,height:900});
 const [xd]=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.locator('#gasRepExcelBtn').click()]);assert.equal(await xd.failure(),null);const xp=path.join(out,name+'-gas.xlsx');await xd.saveAs(xp);
 const wb=XLSX.readFile(xp),ledger=cells(wb,'كشف_صرف_الوكلاء'),db=cells(wb,'قاعدة_بيانات_الوكلاء'),recon=cells(wb,'مصالحة_كميات_الغاز'),kpis=cells(wb,'مؤشرات_الغاز');
 assert.equal(ledger.find(r=>r[1]===a)[6],250);assert.equal(db.filter(r=>r[2]===a).length,2);assert.equal(typeof db.find(r=>r[2]===a&&r[1]===district)[4],'string');assert.equal(recon.find(r=>r[0]==='إجمالي الفترة')[4],301);assert.equal(kpis.find(r=>r[0]==='إجمالي السجل المركزي')[1],4);
 const [wd]=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.locator('#gasRepWordBtn').click()]);assert.equal(await wd.failure(),null);const wp=path.join(out,name+'-gas.docx');await wd.saveAs(wp);
 const xml=execFileSync('unzip',['-p',wp,'word/document.xml'],{encoding:'utf8'});assert(xml.includes(a)&&xml.includes('250')&&xml.includes('301')&&xml.includes('السجل المركزي المعتمد'));
 await p.locator('#gasRepPdfBtn').click();const preview=p.locator('#pdfPreviewPaper');await preview.waitFor({state:'visible',timeout:90000});
 const previewText=await preview.innerText();assert(previewText.includes(a)&&previewText.includes('250')&&previewText.includes('301')&&previewText.includes('السجل المركزي المعتمد'));
 await preview.screenshot({path:path.join(out,name+'-pdf-preview.png')});
 const [pd]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>downloadCurrentPdf())]);assert.equal(await pd.failure(),null);const pp=path.join(out,name+'-gas.pdf');await pd.saveAs(pp);
 const pdf=await PDFDocument.load(fs.readFileSync(pp));assert(pdf.getPageCount()>0);execFileSync('pdftoppm',['-r','90','-png',pp,path.join(out,name+'-page')],{timeout:120000});
 const pages=fs.readdirSync(out).filter(x=>x.startsWith(name+'-page-')&&x.endsWith('.png'));assert.equal(pages.length,pdf.getPageCount());for(const f of pages){const im=PNG.sync.read(fs.readFileSync(path.join(out,f)));let ink=0;for(let y=Math.ceil(im.height*.17);y<Math.floor(im.height*.91);y++)for(let x=0;x<im.width;x++){const k=(y*im.width+x)*4;if(Math.max(im.data[k],im.data[k+1],im.data[k+2])<150)ink++;}assert(ink>im.width*im.height*.0005,'empty body '+f);}
 assert.equal(providerCalls,0);assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,name+'-results.json'),JSON.stringify({model,filter,widths,pages:pages.length,providerCalls,errors},null,2));console.log('PASS '+name+' gas dashboard / real PDF, DOCX, XLSX / '+pages.length+' PDF pages');
 await ctx.close();
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
