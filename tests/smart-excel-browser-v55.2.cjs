'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright'),XLSX=require('xlsx-js-style');
const dist=path.resolve('hosting-dist'),out=path.resolve('v552-excel-acceptance');fs.mkdirSync(out,{recursive:true});
const files=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1);if(req.method!=='GET'||!files.has(n)){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream'});res.end(fs.readFileSync(path.join(dist,n)));});
const crypto=require('node:crypto');
const built=fs.readFileSync(path.join(dist,'index.html'),'utf8');
const embedded=built.match(/<script id="moit-xlsx-writer-verified" type="application\/x-moit-library" data-version="1\.2\.0" data-sha256="([a-f0-9]{64})">([A-Za-z0-9+/=]+)<\/script>/);
assert.ok(embedded,'verified embedded writer');assert.equal(crypto.createHash('sha256').update(Buffer.from(embedded[2],'base64')).digest('hex'),embedded[1]);
assert.equal(crypto.createHash('sha256').update(built).digest('hex'),JSON.parse(fs.readFileSync(path.join(dist,'moit-build.json'),'utf8')).files['index.html']);
const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
const makeBytes=(w,options={})=>XLSX.write(w,{bookType:'xlsx',type:'buffer',compression:true,...options});
const independentResave=(b,districtIndex)=>{const p=require('node:child_process').spawnSync('python3',['-c',`import sys,io,openpyxl
w=openpyxl.load_workbook(io.BytesIO(sys.stdin.buffer.read()))
assert w.sheetnames == ['أسعار السلع','_MOIT_META'], 'original workbook sheet names'
assert w['_MOIT_META'].sheet_state == 'hidden', 'original metadata sheet hidden'
s=w['أسعار السلع']
assert s.column_dimensions['E'].hidden, 'original stable-ID column hidden'
for row in range(4,93):
    assert s.cell(row,4).value in (None,''), 'original price cells must be blank'
    assert s.cell(row,5).value, 'original stable ID missing'
    s.cell(row,4).value=20000+int(sys.argv[1])*10000+(row-4)*7+0.25
out=io.BytesIO(); w.save(out); sys.stdout.buffer.write(out.getvalue())`,String(districtIndex)],{input:b,maxBuffer:4*1024*1024});assert.equal(p.status,0,String(p.stderr||p.error));return p.stdout;};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const results=[];
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();try{
   const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,serviceWorkers:'block'});
   const posts=[],xlsxCdn=[];await ctx.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(q.method()!=='GET'){let action='unknown';try{action=JSON.parse(q.postData()||'{}').action||'unknown';}catch(_){}posts.push(action);return r.abort();}if(u.origin===origin)return r.continue();if(u.pathname.endsWith('/xlsx.bundle.js')){xlsxCdn.push(u.pathname);return r.abort();}return r.abort();});
   const page=await ctx.newPage(),pageErrors=[];page.on('pageerror',e=>pageErrors.push(String(e)));
   await page.goto(origin+'/index.html',{waitUntil:'load',timeout:90000});
   await page.waitForFunction(()=>window.MoitSmartExcelPriceEngine&&document.querySelectorAll('.price-input').length===89&&window.XLSX);
   // Existing startup read_data timers are scheduled at 1200/1800 ms. Drain them before
   // authenticating the fixture so their requests cannot overlap an Excel transaction.
   await page.waitForTimeout(2400);
   assert.deepEqual(posts,[],'startup without a session must not contact GAS');
   // Review button acceptance with real DOM, Blob and browser download; synthetic document state only.
   for(const action of ['gemini_vision','gemini_brief']){
     const before=posts.length;
     await page.evaluate(action=>{
       const payload={action,prompt:'synthetic public document',sessionToken:'SECRET_FIXTURE',...(action==='gemini_vision'?{mimeType:'image/png',imageBase64:'iVBORw0KGgo='}:{fastJson:true,ocrDocumentVersion:'v54.2-p2'})};
       const approvalRequest=MoitAi547.reviewRequest(payload,'المعلا');if(!approvalRequest)throw Error('REVIEW_FIXTURE');
       const pg={name:'synthetic-review.pdf',kb:1};
       const modal=document.getElementById('dirPriceOcrModal');modal.classList.remove('hidden');modal.classList.add('flex');
       OcrP3Monitor.render('dirPriceOcrP3Monitor',{jobId:'review-test',workerLimit:1,pages:[{page:pg,id:'page-1',state:'waiting',code:'OCR_APPROVAL_REQUIRED',approvalRequest}]},[pg],'review-test');
     },action);
     const reviewButton=page.locator('#dirPriceOcrP3Monitor').getByRole('button',{name:'تنزيل طلب المراجعة المحلي'});
     await reviewButton.waitFor({state:'visible'});
     const [d]=await Promise.all([page.waitForEvent('download',{timeout:30000}),reviewButton.click()]);
     assert.equal(await d.failure(),null);const record=JSON.parse(fs.readFileSync(await d.path(),'utf8'));
     assert.equal(record.contract,'MOIT_V552_PUBLIC_OCR_1');assert.equal(record.scope,'المعلا');assert.equal(record.prompt,'synthetic public document');
     assert.equal(record.action||'gemini_vision',action);assert.equal(record.files.length,action==='gemini_vision'?1:0);assert.ok(!JSON.stringify(record).includes('SECRET_FIXTURE'));assert.ok(!Object.hasOwn(record,'approvedUse'));
     assert.equal(posts.length,before,'review download must not contact GAS');
     await page.screenshot({path:path.join(out,name+'-ocr-review-'+action+'.png')});
     await page.evaluate(()=>{OcrP3Monitor.clear('dirPriceOcrP3Monitor');const modal=document.getElementById('dirPriceOcrModal');modal.classList.add('hidden');modal.classList.remove('flex');});
   }
   // Recognized synthetic form: automatic safe proposal and one-click analysis; no raw transmission.
   await page.evaluate(()=>{const c=document.createElement('canvas');c.width=941;c.height=1280;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,941,1280);x.fillStyle='#f00';x.fillRect(190,270,640,810);x.fillRect(22,270,86,810);x.fillStyle='#000';for(const a of [15,118,186,302,568,835,903])x.fillRect(a,182,3,985);for(const a of [182,264,1085,1167])x.fillRect(15,a,888,3);window.__safeGasFixture={};window.__safeGasPromise=MoitAi547.prepareGasView554(window.__safeGasFixture,c.toDataURL('image/png'));});
   const gasDialog=page.getByRole('dialog').filter({hasText:'معاينة كشف الغاز للتحليل'});await gasDialog.waitFor({state:'visible'});
   const analyze=gasDialog.getByRole('button',{name:'تحليل الكشف'});assert.equal(await analyze.isEnabled(),true);assert.equal(await gasDialog.locator('details').evaluate(e=>e.open),false);
   await page.screenshot({path:path.join(out,name+'-gas-redaction.png')});await analyze.click();
   const pixels=await page.evaluate(async()=>{const safe=await window.__safeGasPromise;const img=new Image();img.src='data:image/png;base64,'+safe.imageBase64;await img.decode();const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const x=cv.getContext('2d');x.drawImage(img,0,0);return {masked:Array.from(x.getImageData(400,500,1,1).data),notes:Array.from(x.getImageData(50,300,1,1).data),qty:Array.from(x.getImageData(150,300,1,1).data),keys:Object.keys(safe).sort()};});
   assert.deepEqual(pixels.masked,[119,119,119,255]);assert.deepEqual(pixels.notes,[119,119,119,255]);assert.deepEqual(pixels.qty,[255,255,255,255]);assert.deepEqual(pixels.keys,['imageBase64','mimeType','ocrRedactionVersion']);assert.deepEqual(posts,[]);
   await page.evaluate(()=>{delete window.__safeGasFixture;delete window.__safeGasPromise;});
   // Unrecognized image: no automatic authorization or proposal.
   await page.evaluate(()=>{const c=document.createElement('canvas');c.width=941;c.height=1280;c.getContext('2d').fillRect(0,0,100,100);window.__unknownGas=MoitAi547.prepareGasView554({},c.toDataURL('image/png')).catch(e=>e.code);});
   await gasDialog.waitFor({state:'visible'});assert.equal(await analyze.isDisabled(),true);await gasDialog.getByRole('button',{name:'إلغاء',exact:true}).click();assert.equal(await page.evaluate(()=>window.__unknownGas),'OCR_REDACTION_REQUIRED');assert.deepEqual(posts,[]);
   // The new upload path must never use the legacy SheetJS parser, even for valid files.
   await page.evaluate(()=>{window.XLSX.read=()=>{throw Error('LEGACY_XLSX_READER_FORBIDDEN')};});
   const seed=async dir=>page.evaluate(dir=>{
     const d=document.getElementById('directorateSelect');d.value=dir;document.getElementById('visitDateInput').value='2026-12-04';
     if(d.value!==dir)throw Error('FIXTURE_SCOPE');
     moitRememberDirSession(dir,{status:'success',valid:true,sessionToken:'synthetic-'+dir,directorate:dir,expiresAt:Date.now()+600000});
     for(const p of document.querySelectorAll('.price-input'))p.value='';
     document.getElementById('notesTextarea').value='حقل غير سعري ثابت';
     return {items:getAllCommoditiesCatalog().map(x=>({id:x.id,name:x.name,unit:x.unit})),report:collectFullFormState()};
   },dir);
   // Unified import shell: use real open/close handlers and check all three layouts without any provider calls.
   for(const [open,modal,close] of [['openDirPriceOcrBtn','dirPriceOcrModal','dirPriceOcrCancelBtn'],['dirOpenGasOcrBtn','dirGasOcrModal','dirCancelGasOcrBtn'],['openDirFullReportBtn','dirFullReportModal','dirFullReportCancel']]){
     const before=posts.length;await page.evaluate(id=>document.getElementById(id).click(),open);
     const shell=page.locator('#'+modal);await shell.waitFor({state:'visible'});assert.equal(await shell.locator('.moit-import-steps li').count(),4);assert.equal(await shell.getAttribute('data-import-step'),'1');assert.equal(await shell.locator('[aria-current="step"]').count(),1);
     assert.ok(await shell.evaluate(e=>e.firstElementChild.getBoundingClientRect().width<=innerWidth),'modal fits viewport');
     if(modal==='dirGasOcrModal'){assert.equal(await shell.locator('#dirGasOcrLocal553').count(),0);assert.equal(await shell.locator('#dirGasOcrFileInput').evaluate(e=>e.multiple),true);}
     await page.screenshot({path:path.join(out,name+'-unified-'+modal+'.png')});await page.locator('#'+close).click();await shell.waitFor({state:'hidden'});assert.equal(posts.length,before,'open/close must not call GAS');
   }

   // Actual image upload -> Gemini transport stub -> review edit -> explicit approval.
   // Separate browser context keeps the original regression fixtures unchanged.
   const directCtx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
   try{
     await directCtx.route('**/*',route=>{const req=route.request();return req.method()==='GET'&&new URL(req.url()).origin===origin?route.continue():route.abort();});
     const dp=await directCtx.newPage(),dialogMessages=[];
     dp.on('dialog',d=>{dialogMessages.push(d.message());return d.dismiss()});
     await dp.goto(origin+'/index.html',{waitUntil:'load',timeout:90000});
     await dp.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
     await dp.waitForTimeout(2400);
     const itemId=await dp.evaluate(dir=>{
       document.getElementById('directorateSelect').value=dir;
       document.getElementById('visitDateInput').value='2026-12-04';
       moitRememberDirSession(dir,{status:'success',valid:true,sessionToken:'direct-fixture',directorate:dir,expiresAt:Date.now()+600000});
       let tr=document.querySelector('#gasTbody tr');if(!tr){appendGasRow(1);tr=document.querySelector('#gasTbody tr')}
       tr.querySelector('.gas-agent').value='وكيل اختبار أول';tr.querySelector('.gas-qty').value='22';
       const item=getFull81PriceCatalog()[0];document.querySelector('[data-price-id="'+item.id+'"]').value='12000';
       window.__directCalls=[];
       moitOcrPost542=async(url,payload)=>{
         if(!payload.imageBase64||payload.action!=='gemini_vision')throw Error('FIXTURE_MISSING_IMAGE');
         window.__directCalls.push({kind:payload.ocrDocumentClass,route:payload.ocrGasRoute||'',publicSource:payload.ocrPublicSource===true});
         if(payload.ocrDocumentClass==='PUBLIC_GAS')return {directorate:dir,visitDate:'2026-12-04',station:'محطة جعولة',rows:[{agent:'وكيل اختبار أول',qty:100,status:'صرف طبيعي',row:1},{agent:'وكيل اختبار ثاني',qty:70,status:'صرف طبيعي',row:2}]};
         return {items:[{id:item.id,price:37000,conf:'medium',sourceName:item.name,sourceUnit:item.unit||'1 كجم',row:1}],fx:{}};
       };
       return item.id;
     },dirs[2]);
     const png=new (require('pngjs').PNG)({width:320,height:420});png.data.fill(255);
     const upload={name:'public-fixture.png',mimeType:'image/png',buffer:require('pngjs').PNG.sync.write(png)};
     await dp.locator('#dirOpenGasOcrBtn').click();
     await dp.locator('#dirGasOcrFileInput').setInputFiles(upload);
     await dp.waitForFunction(()=>_gasPreparedPages.length===1&&!document.getElementById('dirRunGasOcrBtn').disabled);
     await dp.locator('#dirRunGasOcrBtn').click();
     await dp.waitForFunction(()=>document.querySelectorAll('#dirGasOcrBody [data-p2-gas-qty]').length===2&&!document.getElementById('dirCommitGasOcrBtn').disabled,null,{timeout:30000});
     assert.equal(await dp.locator('#dirGasOcrBody [data-p2-gas-select]:checked').count(),2);
     assert.equal(await dp.getByRole('dialog').filter({hasText:'معاينة كشف الغاز للتحليل'}).count(),0);
     assert.equal(await dp.locator('#gasTbody .gas-qty').first().inputValue(),'22','not applied before approval');
     await dp.locator('[data-p2-gas-qty="1"]').fill('80');
     await dp.locator('#dirCommitGasOcrBtn').click();
     await dp.locator('#dirGasOcrModal').waitFor({state:'hidden'});
     const gas=await dp.evaluate(()=>Array.from(document.querySelectorAll('#gasTbody tr')).map(r=>({name:r.querySelector('.gas-agent')?.value,qty:r.querySelector('.gas-qty')?.value})));
     assert.deepEqual(gas.filter(r=>r.name==='وكيل اختبار أول'),[{name:'وكيل اختبار أول',qty:'100'}]);
     assert.deepEqual(gas.filter(r=>r.name==='وكيل اختبار ثاني'),[{name:'وكيل اختبار ثاني',qty:'80'}]);
     await dp.locator('#openDirPriceOcrBtn').click();
     await dp.locator('#dirPriceOcrFilesInput').setInputFiles(upload);
     await dp.waitForFunction(()=>_priceOcrPreparedFiles.length===1&&!document.getElementById('dirPriceOcrRunBtn').disabled);
     await dp.locator('#dirPriceOcrRunBtn').click();
     await dp.waitForFunction(()=>document.querySelectorAll('#dirPriceOcrTbody [data-v54-ocr-price]').length===1&&!document.getElementById('dirPriceOcrApplyBtn').disabled,null,{timeout:30000});
     const target=dp.locator('[data-price-id="'+itemId+'"]');
     assert.equal(await target.inputValue(),'12000','price unchanged before approval');
     await dp.locator('#dirPriceOcrTbody [data-v54-ocr-price]').fill('39000');
     assert.equal(await dp.locator('#dirPriceOcrTbody [data-v54-ocr-check]').isChecked(),true);
     await dp.locator('#dirPriceOcrApplyBtn').click();
     await dp.locator('#dirPriceOcrModal').waitFor({state:'hidden'});
     assert.equal(await target.inputValue(),'39000');
     assert.deepEqual(await dp.evaluate(()=>window.__directCalls),[{kind:'PUBLIC_GAS',route:'gas-public-v1',publicSource:true},{kind:'PUBLIC_PRICES',route:'',publicSource:false}]);
     assert.deepEqual(dialogMessages,[]);
     console.log(name+' direct gas and price upload/edit/approve: PASS (mock gateway, no provider calls)');
   }finally{await directCtx.close();}

   // Real report-review controls on a narrow mobile viewport, no GAS or Gemini.
   // Only document preparation is injected; the production handlers and local parser are unmodified.
   await seed(dirs[0]);await page.waitForTimeout(900);
   const reportPosts=posts.length;
   const reportId=await page.evaluate(()=>{
     const item=getFull81PriceCatalog()[0];const cells=(...a)=>a.map((s,i)=>({s,x:600-i*100}));
     const png='data:image/png;base64,iVBORw0KGgo=';
     const common={dataUrl:png,previewUrl:png,mime:'image/png',base64:'iVBORw0KGgo='};
     window.__reportPrepTestOriginal=preparePriceOcrFile;window.__reportPostTestOriginal=moitOcrPost542;window.__reportClientTestOriginal=ai547Client;window.__reportMockCalls=0;
     ai547Client=()=>({capabilities:async()=>false});
     moitOcrPost542=async()=>{window.__reportMockCalls++;if(window.__reportMockCalls===1)return {kind:'data',meta:{},fields:[{key:'price:'+item.id,value:37000,source:'synthetic visible row',sourceName:item.name,sourceUnit:item.unit||'1 كجم'}],logs:[],seizures:[]};throw Object.assign(Error('rate'),{code:'RATE_LIMIT'});};
     preparePriceOcrFile=async()=>[{...common,fromPdf:true,hasRaster:false,rotated:false,textRows:[cells('اسم الصنف','الوزن','السعر الحالي'),cells(item.name,item.unit||'1 كجم','37000')]},{...common,fromPdf:false,hasRaster:true}];
     return item.id;
   });
   const dialogHandler=d=>d.accept();page.on('dialog',dialogHandler);
   try{
     await page.locator('#openDirFullReportBtn').click();
     assert.equal(await page.locator('#dirFullReportModal .moit-import-steps li').count(),4);
     assert.equal(await page.locator('#dirFullReportScopeConfirm').count(),0);
     await page.locator('#dirFullReportFile').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('synthetic')});
     assert.equal(await page.locator('#dirFullReportCloud').count(),0);
     assert.equal(await page.locator('#dirFullReportPreferGemini').count(),0);
     await page.locator('#dirFullReportRun').click();
     await page.waitForFunction(()=>document.getElementById('dirFullReportGateReason').textContent.includes('بقي 1 صفحة'));
     assert.equal(await page.locator('#dirFullReportApply').isDisabled(),true);
     assert.equal(await page.locator('#dirFullReportProgress').getAttribute('max'),'2');
     assert.equal(await page.locator('#dirFullReportProgress').getAttribute('value'),'1');
     await page.locator('#dirFullReportPartial').check();
     const review=page.locator('[data-report-review-row="n:price:'+reportId+'"]');
     await review.locator('input[type="text"]').fill('37000.25');
     await review.getByRole('button',{name:'تثبيت التصحيح'}).click();
     assert.match(await review.innerText(),/تصحيح يدوي/);
     assert.equal(await page.locator('#dirFullReportSelectAll').isDisabled(),true);
     await review.locator('input[type="checkbox"]').check();
     assert.equal(await page.locator('#dirFullReportApply').isEnabled(),true);
     await page.screenshot({path:path.join(out,name+'-report-partial-review.png')});
     await page.locator('#dirFullReportApply').click();
     await page.waitForFunction(()=>document.getElementById('dirFullReportStatus').textContent.includes('الدمج جزئي'));
     assert.equal(await page.evaluate(id=>parseNumStrict(document.querySelector('[data-price-id="'+id+'"]').value).value,reportId),37000.25);
     assert.equal(await page.locator('#dirFullReportApply').isDisabled(),true);
     assert.equal(await page.locator('#dirFullReportRun').isEnabled(),true);
     assert.equal(await page.evaluate(id=>parseNumStrict(JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')).prices[id]).value,reportId),37000.25,'partial corrected price persisted');
     const manual=page.locator('#dirFullReportPages > div').nth(1).locator('details').filter({hasText:'إدخال بنود من الصفحة يدويًا'});
     await manual.locator('summary').click();
     await manual.getByLabel('مديرية المصدر').fill('كريتر');
     await manual.getByLabel('تاريخ المصدر').fill('2026-12-04');
     await manual.getByLabel('البند من الصفحة').selectOption('firmsCovered');
     await manual.getByLabel('قيمة البند').fill('9');
     await manual.getByRole('button',{name:'حفظ البنود اليدوية للمراجعة'}).click();
     const mr=page.locator('[data-report-review-row="n:firmsCovered"]');
     await mr.locator('input[type="checkbox"]').check();
     assert.equal(await page.locator('#dirFullReportApply').isEnabled(),true);
     await page.screenshot({path:path.join(out,name+'-report-manual-fallback.png')});
     await page.locator('#dirFullReportApply').click();
     await page.waitForFunction(()=>document.getElementById('dirFullReportStatus').textContent.includes('الدمج جزئي'));
     assert.equal(await page.locator('#summaryFirmsCovered').inputValue(),'9');
     assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')).firmsCovered),'9','manual fallback persists in actual draft');
     assert.equal(await page.locator('#dirFullReportRun').isEnabled(),true);
     assert.equal(posts.length,reportPosts,'mocked Gemini review must not contact GAS');assert.equal(await page.evaluate(()=>window.__reportMockCalls),2,'both pages routed to Gemini mock');
     await page.locator('#dirFullReportCancel').click();
     console.log('PASS '+name+' real report partial review, manual correction, no cloud calls');
   }finally{page.off('dialog',dialogHandler);await page.evaluate(()=>{preparePriceOcrFile=window.__reportPrepTestOriginal;moitOcrPost542=window.__reportPostTestOriginal;ai547Client=window.__reportClientTestOriginal;delete window.__reportPrepTestOriginal;delete window.__reportPostTestOriginal;delete window.__reportClientTestOriginal;delete window.__reportMockCalls;});}
   const download=async()=>{const [d]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.locator('#v552PriceTemplateBtn').click()]);assert.equal(await d.failure(),null);const b=fs.readFileSync(await d.path());await page.waitForFunction(()=>!MoitVisual551.busy());return b;};
   const choose=async (b,duringPicker)=>{await page.evaluate(()=>{document.getElementById('v552PriceStatus').textContent='';});const [f]=await Promise.all([page.waitForEvent('filechooser',{timeout:30000}),page.locator('#v552PriceImportBtn').click()]);if(duringPicker)await duringPicker();await f.setFiles({name:'fixture.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:b});await page.waitForFunction(()=>!MoitVisual551.busy()&&document.getElementById('v552PriceStatus').textContent.length>0);};
   const get=()=>page.evaluate(()=>({state:collectFullFormState(),count:document.getElementById('kpiPricedCount').textContent,draft:JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')||'null'),text:document.getElementById('v552PriceStatus').textContent}));
   for(const [j,dir] of dirs.entries()){
     const fixture=await seed(dir);
     // Session-ready schedules the existing outbox check; the test has no pending reports.
     await page.waitForTimeout(900);
     const preExcelPosts=posts.length,b=await download(),w=XLSX.read(b,{type:'buffer'}),ws=w.Sheets['أسعار السلع'];
     assert.equal(w.SheetNames.length,2);assert.equal(XLSX.utils.decode_range(ws['!ref']).e.r,91);
     for(const [i,p] of fixture.items.entries()){const row=i+4;assert.equal(ws['E'+row].v,p.id);assert.equal(ws['B'+row].v,p.name);assert.equal(ws['C'+row].v,p.unit);assert.ok(ws['D'+row]?.v==null||ws['D'+row].v==='');ws['D'+row]={t:'n',v:20000+j*10000+i*7+0.25};}
     const filled=makeBytes(w);if(j===0){fs.writeFileSync(path.join(out,name+'-ui-empty.xlsx'),b);fs.writeFileSync(path.join(out,name+'-ui-filled.xlsx'),filled);}
     if(j===dirs.length-1){await ctx.setOffline(true);await page.evaluate(()=>{window.XLSX=undefined;});const local=await download();const localWb=XLSX.read(local,{type:'buffer'});assert.equal(localWb.Sheets['_MOIT_META'].B2.v,dir,'writer can be loaded entirely offline from verified HTML');await page.evaluate(()=>{window.XLSX.read=()=>{throw Error('LEGACY_XLSX_READER_FORBIDDEN')};});}
     await choose(filled);const actual=await get();
     assert.match(actual.text,/تم استيراد أسعار 89 صنفًا/);
     assert.equal(actual.count,'89');assert.equal(actual.state.directorate,dir);assert.equal(actual.state.visitDate,'2026-12-04');
     for(const [i,p] of fixture.items.entries()){const v=20000+j*10000+i*7+0.25;assert.equal(Number(actual.state.prices[p.id]),v,p.id);assert.equal(Number(actual.draft.prices[p.id]),v,p.id+' draft');}
     for(const k of ['gasRows','violations','actions','logRows','seizRows','poultryWeights','poultryStatus','notes','usdSell','usdBuy','sarSell','sarBuy'])assert.deepEqual(actual.state[k],fixture.report[k],k+' unchanged');
     assert.deepEqual(posts.slice(preExcelPosts),[],'no server POST during template or import ('+name+' / '+dir+')');
     await choose(filled);assert.match((await get()).text,/تم استيراد أسعار 0 صنفًا/);
     if(j===dirs.length-1){
       const stable=actual.state.prices,id=fixture.items[0].id;
       const clone=()=>XLSX.read(filled,{type:'buffer'}),cell=w=>w.Sheets['أسعار السلع'];
       const reject=async(w,pattern)=>{await choose(Buffer.isBuffer(w)?w:makeBytes(w));const q=await get();assert.match(q.text,pattern);assert.deepEqual(q.state.prices,stable);};
       const wrong=clone();wrong.Sheets['_MOIT_META'].B2={t:'s',v:dirs[0]};await reject(wrong,/مديرية أخرى/);
       const date=clone();date.Sheets['_MOIT_META'].B3={t:'s',v:'2026-12-03'};await reject(date,/تاريخ النموذج مختلف/);
       const forged=clone();cell(forged).E4={t:'s',v:'forged-id'};await reject(forged,/معرف صنف مجهول/);
       const dup=clone();for(const col of ['B','C','E'])cell(dup)[col+'5']={...cell(dup)[col+'4']};await reject(dup,/معرف صنف مجهول/);
       const formula=clone();cell(formula).D4={t:'n',v:2,f:'1+1'};await reject(formula,/صيغ أو روابط أو محتوى غير مسموح/);
       const malformed=clone();cell(malformed).D4={t:'s',v:'غير رقمي'};await reject(malformed,/لم يُستورد أي سعر/);
       const decimals=clone();cell(decimals).D4={t:'s',v:'1.234567890123456789'};await reject(decimals,/لم يُستورد أي سعر/);
       const sparse=clone();delete cell(sparse).D4;cell(sparse).D5={t:'n',v:0};await choose(makeBytes(sparse));assert.match((await get()).text,/تم استيراد أسعار 0 صنفًا/);assert.deepEqual((await get()).state.prices,stable);
       // Exercise an independent spreadsheet writer, including inline strings and absolute worksheet relationships.
       const independent=independentResave(b,j);fs.writeFileSync(path.join(out,name+'-independent-resaved.xlsx'),independent);
       await choose(independent);assert.match((await get()).text,/تم استيراد أسعار 0 صنفًا/);assert.deepEqual((await get()).state.prices,stable);
       // Exercise sharedStrings XML used by spreadsheet applications.
       await choose(makeBytes(clone(),{bookSST:true}));assert.match((await get()).text,/تم استيراد أسعار 0 صنفًا/);assert.deepEqual((await get()).state.prices,stable);
       // Damage an actual uncompressed entry without recomputing the ZIP CRC.
       const crc=makeBytes(clone(),{compression:false});const pos=crc.indexOf(Buffer.from(String(stable[id])));assert.ok(pos>=0,'fixture price in uncompressed OOXML');crc[pos]=crc[pos]===57?56:57;
       await reject(crc,/بيانات الملف تالفة/);
       // The same document with a different valid price must require explicit conflict review.
       const conflict=clone();cell(conflict).D4={t:'n',v:43210.25};
       await choose(makeBytes(conflict),()=>page.evaluate(()=>{document.getElementById('visitDateInput').value='2026-12-05';}));
       assert.match((await get()).text,/تغيرت المديرية أو التاريخ/);assert.deepEqual((await get()).state.prices,stable);
       await page.evaluate(()=>{document.getElementById('visitDateInput').value='2026-12-04';});
       await choose(makeBytes(conflict));assert.match((await get()).text,/يوجد 1 سعرًا/);assert.deepEqual((await get()).state.prices,stable);
       await page.evaluate(dir=>moitClearDirSession(dir,moitDirSession(dir)),dir);
       await page.locator('#v552PriceConfirm').click();assert.match((await get()).text,/جلسة مديرية صالحة/);assert.deepEqual((await get()).state.prices,stable);
       await page.evaluate(dir=>moitRememberDirSession(dir,{status:'success',valid:true,sessionToken:'synthetic-reauth',directorate:dir,expiresAt:Date.now()+600000}),dir);
       await choose(makeBytes(conflict));await page.evaluate(id=>{const el=document.querySelector('[data-price-id="'+id+'"]');el.value='54321.25';el.dispatchEvent(new Event('input',{bubbles:true}));},id);
       await page.locator('#v552PriceConfirm').click();assert.match((await get()).text,/تغيرت الأسعار أثناء قراءة الملف/);assert.equal((await get()).state.prices[id],'54321.25');
       assert.deepEqual(posts.slice(preExcelPosts),[],'all valid and invalid Excel operations remain local');
       await ctx.setOffline(false);
       console.log('PASS '+name+' secure OOXML shared strings, CRC, formulas, scope, conflicts, expired sessions and concurrent edits; legacy XLSX.read disabled');
     }
     results.push({browser:name,directorate:dir,prices:89,status:'PASS',offline:j===dirs.length-1});
   }
   for(const [w,h] of [[360,640],[390,844],[768,1024],[1440,900]]){await page.setViewportSize({width:w,height:h});const g=await page.evaluate(()=>{const x=document.getElementById('v552PriceTemplateBtn').getBoundingClientRect(),y=document.getElementById('v552PriceImportBtn').getBoundingClientRect();return {x:x.left,y:y.left,right:Math.max(x.right,y.right),width:document.documentElement.clientWidth};});assert.ok(g.x>=0&&g.y>=0&&g.right<=g.width+2,JSON.stringify(g));}
   await page.setViewportSize({width:390,height:844});await page.locator('#v552PriceTemplateBtn').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,name+'-editor.png')});
   assert.deepEqual(xlsxCdn,[],'verified editor never requests XLSX writer CDN');
   const saved=await get();await page.reload({waitUntil:'load'});await page.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
   const restored=await get();assert.equal(restored.state.directorate,saved.state.directorate);assert.equal(restored.state.visitDate,saved.state.visitDate);assert.equal(restored.count,'89');
   // Existing form intentionally formats restored prices with thousands separators.
   // Compare strict parsed numbers (and every stable ID), not presentation strings.
   const roundTrip=await page.evaluate(prices=>{const current=collectFullFormState().prices;return Object.keys(current).length===Object.keys(prices).length&&Object.entries(prices).every(([id,v])=>{const a=parseNumStrict(v,{nonNegative:true}),b=parseNumStrict(current[id],{nonNegative:true});return a.ok&&b.ok&&a.value!==null&&a.value===b.value;});},saved.state.prices);
   assert.equal(roundTrip,true,'all 89 numeric values restored exactly after actual reload');
   assert.deepEqual(pageErrors,[]);console.log('PASS '+name+' actual district UI 8 scopes, 712 unique-price checks, repeat import and warm offline import');
   await ctx.close();
  }finally{await browser.close();}
 }}finally{await new Promise(r=>server.close(r));}
 fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify({status:'PASS',results,scope:'Synthetic authenticated sessions; real UI and file downloads, warm offline; secure reader tested without legacy XLSX.read; no actual GAS or Gemini'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
