'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium,firefox}=require('playwright'),XLSX=require('xlsx-js-style');
const {fixture,origin}=require('./protected-navigation-browser.cjs');const out='v343-evidence';fs.mkdirSync(out,{recursive:true});
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const browser=await engine.launch();try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});const errors=[],posts=[];let upsert=null;
 await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());if(q.method()==='POST'&&u.hostname==='script.google.com'){const b=q.postDataJSON();posts.push(b.action);if(b.action==='report_head')return route.fulfill({json:{status:'success',directorate:b.directorate,visitDate:b.visitDate,found:false,revision:0}});if(b.action==='report_upsert'){upsert=b;return route.fulfill({json:{status:'error',code:'ISOLATED_FIXTURE_NO_WRITE'}});}return route.fulfill({json:{status:'error',code:'READ_ONLY_FIXTURE'}});}if(q.method()!=='GET'||u.hostname.endsWith('.googleusercontent.com'))return route.abort();if(u.pathname.endsWith('/xlsx.bundle.js'))return route.fulfill({path:require.resolve('xlsx-js-style/dist/xlsx.bundle.js'),contentType:'application/javascript'});return fixture(route);});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.type()==='prompt'?d.accept('fixture'):d.accept());await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'load',timeout:90000});await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&window.MoitAnalytics?.seizureProjection&&typeof districtReportReviewSave==='function'&&window.XLSX);
 const expected=await p.evaluate(async()=>{
 const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2025-01-02';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));
 const st=collectFullFormState(),row={item:'DISTRICT-001',size:'كرتون ونصف',firm:'منشأة اختبار',qty:'0',action:'تحريز',date:'2025-01-01'};
 st.seizRows=[row,{...row,item:'DISTRICT-002',qty:'1.5',action:'إتلاف'},{item:'',size:'كجم',qty:'',firm:'',action:'تحريز',date:''},{...row,item:'DISTRICT-UNKNOWN',action:'إجراء تاريخي',date:''},{action:'تحريز',date:'2025-01-02'}];
 applyFullFormState(st);const r=[...document.querySelectorAll('#seizTbody tr')];r[1].querySelector('.seiz-qty').value='2.5';r[1].querySelector('.seiz-qty').dispatchEvent(new Event('input',{bubbles:true}));
 const s=collectFullFormState(),rows=s.seizRows.filter(MoitAnalytics.seizureProjection.meaningful);
 if(!await districtReportReviewSave())throw Error('DURABLE_SAVE_FAILED');return rows;
 });
 assert.equal(expected.length,4);assert.equal(expected[0].qty,'0');assert.equal(expected[1].qty,'2.5');assert.equal(expected[2].size,'كجم');assert.equal(expected[2].date,'');assert.equal(expected[3].action,'إجراء تاريخي');
 await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelector('#seizTbody .seiz-item')?.value==='DISTRICT-001');
 const actual=await p.evaluate(()=>collectFullFormState().seizRows.filter(MoitAnalytics.seizureProjection.meaningful));assert.deepEqual(actual,expected);
 const wb=await p.evaluate(()=>{const w=buildExcelWorkbook();return {sheet:w.SheetNames[0],data:XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{header:1}),backup:JSON.parse(w.Sheets['_بيانات_الاستيراد'].B1.v).seizRows.filter(MoitAnalytics.seizureProjection.meaningful)};});
 assert.deepEqual(wb.backup,expected);assert(wb.data.some(r=>r.includes('DISTRICT-001')&&r.includes(0)));assert(wb.data.some(r=>r.includes('DISTRICT-002')&&r.includes(2.5)));assert(wb.data.some(r=>r.includes('كجم')&&r.includes('تحريز')));
 await p.waitForFunction(()=>!moitEvidenceScanning&&!moitEvidenceOutstanding()&&moitQueueLoaded);
 await Promise.all([p.waitForRequest(r=>r.method()==='POST'&&r.postDataJSON()?.action==='report_upsert',{timeout:90000}),p.evaluate(()=>{const d=document.getElementById('directorateSelect').value;moitRememberDirSession(d,{status:'success',valid:true,directorate:d,sessionToken:'v343-district-fixture'});document.getElementById('sendToGsBtn').click();})]);
 await p.waitForFunction(()=>!window.__moitDirectSubmitBusy,null,{timeout:90000});assert(upsert,'actual isolated report_upsert request not emitted');assert.deepEqual(upsert.extraData.seizRows,expected);assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,name+'-district.json'),JSON.stringify({rows:expected,posts,isolatedRequest:true,errors},null,2));console.log('V343_DISTRICT_PASS',name);
 }finally{await browser.close();}}})().catch(e=>{console.error(e);process.exitCode=1;});
