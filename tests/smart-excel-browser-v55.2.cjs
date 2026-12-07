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
   // Test retained, optional redaction helper in isolation (the public district workflow no longer uses it).
   const legacyPage=await ctx.newPage();
   try{await legacyPage.setContent('<!doctype html><html><body></body></html>');await legacyPage.addScriptTag({content:fs.readFileSync(path.join(dist,'ai-client-v54.7.js'),'utf8')});
   // Recognized synthetic form: automatic safe proposal and one-click analysis; no raw transmission.
   await legacyPage.evaluate(()=>{const c=document.createElement('canvas');c.width=941;c.height=1280;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,941,1280);x.fillStyle='#f00';x.fillRect(190,270,640,810);x.fillRect(22,270,86,810);x.fillStyle='#000';for(const a of [15,118,186,302,568,835,903])x.fillRect(a,182,3,985);for(const a of [182,264,1085,1167])x.fillRect(15,a,888,3);window.__safeGasFixture={};window.__safeGasPromise=MoitAi547.prepareGasView554(window.__safeGasFixture,c.toDataURL('image/png')).catch(e=>{window.__legacyError=String(e.stack||e);return null;});});
   const gasDialog=legacyPage.locator('dialog[open]').filter({hasText:'معاينة كشف الغاز للتحليل'});await Promise.race([gasDialog.waitFor({state:'visible'}),legacyPage.waitForFunction(()=>window.__legacyError).then(async()=>{throw Error(await legacyPage.evaluate(()=>window.__legacyError));})]);
   const analyze=gasDialog.getByRole('button',{name:'تحليل الكشف'});assert.equal(await analyze.isEnabled(),true);assert.equal(await gasDialog.locator('details').evaluate(e=>e.open),false);
   await legacyPage.screenshot({path:path.join(out,name+'-gas-redaction.png')});await analyze.click();
   const pixels=await legacyPage.evaluate(async()=>{const safe=await window.__safeGasPromise;const img=new Image();img.src='data:image/png;base64,'+safe.imageBase64;await img.decode();const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const x=cv.getContext('2d');x.drawImage(img,0,0);return {masked:Array.from(x.getImageData(400,500,1,1).data),notes:Array.from(x.getImageData(50,300,1,1).data),qty:Array.from(x.getImageData(150,300,1,1).data),keys:Object.keys(safe).sort()};});
   assert.deepEqual(pixels.masked,[119,119,119,255]);assert.deepEqual(pixels.notes,[119,119,119,255]);assert.deepEqual(pixels.qty,[255,255,255,255]);assert.deepEqual(pixels.keys,['imageBase64','mimeType','ocrRedactionVersion']);assert.deepEqual(posts,[]);
   await legacyPage.evaluate(()=>{delete window.__safeGasFixture;delete window.__safeGasPromise;});
   // Unrecognized image: no automatic authorization or proposal.
   await legacyPage.evaluate(()=>{const c=document.createElement('canvas');c.width=941;c.height=1280;c.getContext('2d').fillRect(0,0,100,100);window.__unknownGas=MoitAi547.prepareGasView554({},c.toDataURL('image/png')).catch(e=>e.code);});
   await gasDialog.waitFor({state:'visible'});assert.equal(await analyze.isDisabled(),true);await gasDialog.getByRole('button',{name:'إلغاء',exact:true}).click();assert.equal(await legacyPage.evaluate(()=>window.__unknownGas),'OCR_REDACTION_REQUIRED');assert.deepEqual(posts,[]);
   }finally{await legacyPage.close();}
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


   // Actual file upload -> real district transport and scheduler client -> intercepted GAS responses.
   // Never bypass the production client, auth adapter or the review handlers.
   const directCtx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
   try{
     const wire=[],dialogMessages=[],errors=[],receipts=new Map();let responseMode='ok',nativeFixture=null;
     const testDir=dirs[2],token='direct-fixture';
     let item=null;
     await directCtx.route('**/*',async route=>{
       const req=route.request(),u=new URL(req.url());
       if(req.method()==='GET'){
         if(u.origin===origin)return route.continue();
         if(u.pathname.endsWith('/pdf.min.js'))return route.fulfill({path:require.resolve('pdfjs-dist/build/pdf.min.js'),contentType:'application/javascript'});
         if(u.pathname.endsWith('/pdf.worker.min.js'))return route.fulfill({path:require.resolve('pdfjs-dist/build/pdf.worker.min.js'),contentType:'application/javascript'});
         return route.abort();
       }
       if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS'}});
       if(req.method()!=='POST'||u.hostname!=='script.google.com')return route.abort();
       const d=JSON.parse(req.postData()||'{}');
       if(!['ai_capabilities_v547','gemini_vision','gemini_brief','ai_status_v547','ai_cancel_v547'].includes(d.action))return route.abort();
       assert.equal(d.sessionToken,token,'real authenticated transport');assert.equal(d.directorate,testDir);
       wire.push({action:d.action,kind:d.ocrDocumentClass,route:d.ocrGasRoute,request:d.aiRequestId,page:d.aiPageId,job:d.aiJobId,batchKind:d.ocrBatchKind});
       let r;
       if(d.action==='ai_capabilities_v547')r={status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicOcrEnabled:true,publicWorkflowPolicy:'DIRECT',gasRedaction:'gas-allowlist-v1',gasDirect:'gas-public-v1',...(responseMode==='native'?{turboBatch:{contract:'moit-v553-batch-1',enabled:true,freeOnly:true,quotaVerified:true,structuredOutput:false,schemaMode:'JSON_MODE_STRICT_VALIDATION',model:'gemini-test',maxPages:4,maxWireBytes:4*1024*1024,maxInputTokens:50000,maxOutputTokens:8192,textBatch:true,visionBatch:true,nativePdf:true}}:{})};
       else if(d.action==='ai_cancel_v547'||d.action==='ai_status_v547'){
         assert.ok(receipts.has(d.aiRequestId),'control request must refer to an existing generation');
         assert.ok(!d.imageBase64&&!d.files&&!d.prompt,'control request must not resend document');
         r=d.action==='ai_cancel_v547'?{status:'success',aiRequestId:d.aiRequestId,state:'NOT_CANCELLED',executionUnknown:true}:{status:'success',aiRequestId:d.aiRequestId,state:'COMPLETED',result:receipts.get(d.aiRequestId)};
       }else if(d.ocrBatchKind==='native-pdf'){
         assert.equal(responseMode,'native');assert.equal(d.action,'gemini_vision');assert.equal(d.ocrBatchContract,'moit-v553-batch-1');assert.equal(d.files.length,1);assert.equal(d.files[0].mimeType,'application/pdf');assert.equal(d.files[0].base64,nativeFixture.toString('base64'),'exact original PDF bytes');
         const manifest=JSON.parse(d.prompt.split('\n=== صفحات PDF أصلية V553_BATCH ===\n')[1]);assert.deepEqual(manifest.map(p=>p.pageNumber),[1,2]);assert.deepEqual(manifest.map(p=>p.pageId),['page-1','page-2']);
         const data={pages:[{pageId:'page-1',state:'complete',result:{items:[{id:item.id,price:37000,conf:'high',sourceName:item.name,sourceUnit:item.unit,row:1}],fx:{}}}]};
         r={status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:JSON.stringify(data),providerCalls:0,model:'gemini-test',ocrQuotaVerified:true,ocrWorkerLimit:3};receipts.set(d.aiRequestId,r);
       }else{
         assert.equal(d.action,'gemini_vision');assert.match(d.imageBase64,/^[A-Za-z0-9+/]+={0,2}$/);assert.ok(d.imageBase64.length>100);
         assert.equal(d.mimeType,'image/jpeg');assert.equal(d.ocrPrivacyConfirmed,true);assert.equal(d.aiPrivacyConfirmed,true);assert.equal(d.aiDataClass,'PUBLIC_REDACTED');assert.match(d.aiRequestId,/^AI-\d{13}-/);
         if(d.ocrDocumentClass==='PUBLIC_GAS'){assert.equal(d.ocrGasRoute,'gas-public-v1');assert.equal(d.ocrPublicSource,true);}
         else assert.equal(d.ocrDocumentClass,'PUBLIC_PRICES');
         const data=d.ocrDocumentClass==='PUBLIC_GAS'?{directorate:testDir,visitDate:'2026-12-04',station:'محطة جعولة',rows:[{agent:'وكيل اختبار أول',qty:100,status:'صرف طبيعي',row:1},{agent:'وكيل اختبار ثاني',qty:70,status:'صرف طبيعي',row:2}]}:{items:[{id:item.id,price:37000,conf:'medium',sourceName:item.name,sourceUnit:item.unit,row:1}],fx:{}};
         r={status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:JSON.stringify(data),providerCalls:0,model:'gemini-test',ocrQuotaVerified:true,ocrWorkerLimit:3};
         if(responseMode==='quota')r={...r,status:'error',code:'QUOTA_DAILY',error:'بلغ حد الحصة اليومية',retrySafe:false,text:undefined};
         receipts.set(d.aiRequestId,r);
       }
       return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(r)});
     });
     const dp=await directCtx.newPage();dp.on('pageerror',e=>errors.push(String(e)));
     dp.on('dialog',d=>{dialogMessages.push(d.message());return d.dismiss()});
     await dp.goto(origin+'/index.html',{waitUntil:'load',timeout:90000});
     await dp.waitForFunction(()=>document.querySelectorAll('.price-input').length===89&&typeof MoitAi547!=='undefined');
     await dp.waitForTimeout(2400);
     item=await dp.evaluate(({dir,token})=>{
       document.getElementById('directorateSelect').value=dir;document.getElementById('visitDateInput').value='2026-12-04';
       moitRememberDirSession(dir,{status:'success',valid:true,sessionToken:token,directorate:dir,expiresAt:Date.now()+600000});
       let tr=document.querySelector('#gasTbody tr');if(!tr){appendGasRow(1);tr=document.querySelector('#gasTbody tr')}
       tr.querySelector('.gas-agent').value='وكيل اختبار أول';tr.querySelector('.gas-qty').value='22';
       const item=getFull81PriceCatalog()[0];document.querySelector('[data-price-id="'+item.id+'"]').value='12000';
       return {id:item.id,name:item.name,unit:OcrP2.catalogUnit(item)};
     },{dir:testDir,token});
     const png=new (require('pngjs').PNG)({width:320,height:420});png.data.fill(255);
     const pngBytes=require('pngjs').PNG.sync.write(png),upload={name:'public-fixture.png',mimeType:'image/png',buffer:pngBytes};
     const {PDFDocument}=require('pdf-lib'),pdf=await PDFDocument.create(),embed=await pdf.embedPng(pngBytes),pg=pdf.addPage([320,420]);pg.drawImage(embed,{x:0,y:0,width:320,height:420});
     const pdfUpload={name:'public-fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())};
     const $=id=>dp.locator('#'+id);
     const clickOpen=async(id,modal)=>{await dp.evaluate(id=>document.getElementById(id).click(),id);await $(modal).waitFor({state:'visible'})};
     const preparedGas=async file=>{await $('dirGasOcrFileInput').setInputFiles(file);await $('dirGasOcrP2Pages').getByRole('button',{name:'معاينة صفحة 1'}).waitFor();};
     const preparedPrice=async file=>{await $('dirPriceOcrFilesInput').setInputFiles(file);};
     const doneGas=()=>dp.waitForFunction(()=>document.querySelectorAll('#dirGasOcrBody [data-p2-gas-qty]').length===2&&!document.getElementById('dirCommitGasOcrBtn').disabled,null,{timeout:30000});
     const donePrice=()=>dp.waitForFunction(()=>document.querySelectorAll('#dirPriceOcrTbody [data-v54-ocr-price]').length===1&&!document.getElementById('dirPriceOcrApplyBtn').disabled,null,{timeout:30000});
     const generation=()=>wire.filter(x=>x.action==='gemini_vision'||x.action==='gemini_brief');

     // Real district JSON-only price review path. No AI transport, explicit selection.
     await clickOpen('openDirPriceOcrBtn','dirPriceOcrModal');
     await $('pricePaddleMode56').check();
     await preparedPrice(upload);
     await dp.waitForFunction(()=>!document.getElementById('pricePaddleJson56').disabled);
     assert.equal(generation().length,0);
     const escapePaddle=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
     const paddleRaw={res:{parsing_res_list:[{block_label:'table',block_content:'<table><tr><td>الصنف</td><td>الوحدة</td><td>السعر الحالي</td></tr><tr><td>'+escapePaddle(item.name)+'</td><td>'+escapePaddle(item.unit)+'</td><td>٣٧٠٠٠</td></tr></table>'}]}};
     await $('pricePaddleJson56').setInputFiles({name:'paddle.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(paddleRaw))});
     await dp.waitForFunction(()=>document.querySelectorAll('#dirPriceOcrTbody [data-v54-ocr-price]').length===1);
     assert.equal(await $('dirPriceOcrTbody').locator('[data-v54-ocr-price]').inputValue(),'37000');
     assert.equal(await $('dirPriceOcrTbody').locator('[data-v54-ocr-check]').isChecked(),false);
     assert.equal(await $('dirPriceOcrApplyBtn').isDisabled(),true);
     await $('dirPriceOcrTbody').locator('[data-v54-ocr-check]').check();
     assert.equal(await $('dirPriceOcrApplyBtn').isEnabled(),true);
     dp.removeAllListeners('dialog');
     dp.once('dialog',d=>{assert.match(d.message(),/طابقت الأسعار/);return d.accept();});
     await $('dirPriceOcrApplyBtn').click();
     dp.on('dialog',d=>{dialogMessages.push(d.message());return d.dismiss()});
     assert.equal(await dp.locator('[data-price-id="'+item.id+'"]').inputValue(),'37000');
     assert.equal(generation().length,0);
     await dp.evaluate(id=>{document.querySelector('[data-price-id="'+id+'"]').value='12000';},item.id);
     await clickOpen('openDirPriceOcrBtn','dirPriceOcrModal');
     await $('pricePaddleMode56').uncheck();
     await $('dirPriceOcrCancelBtn').click();

     // Real report JSON path: explicit field, no cloud, no auto-selection.
     await clickOpen('openDirFullReportBtn','dirFullReportModal');
     await $('reportPaddleMode56').check();
     await $('dirFullReportFile').setInputFiles(upload);
     await dp.waitForFunction(()=>!document.getElementById('reportPaddleJson56').disabled);
     const reportRaw={res:{parsing_res_list:[{block_label:'table',block_content:'<table><tr><td>البيان</td><td>العدد</td></tr><tr><td>عدد المنشآت المخالفة</td><td>٧</td></tr></table>'}]}};
     await $('reportPaddleJson56').setInputFiles({name:'paddle-report.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(reportRaw))});
     const reportRow=dp.locator('[data-report-review-row="n:violatingFirms"]');
     await reportRow.waitFor({state:'visible'});
     assert.equal(await reportRow.locator('input[type=checkbox]').isChecked(),false);
     assert.equal(await $('dirFullReportApply').isDisabled(),true);
     assert.equal(await $('dirFullReportRun').isDisabled(),true);
     assert.equal(generation().length,0);
     await $('dirFullReportCancel').click();

     // Real district gas JSON: exact source cells and zero retained, no cloud or automatic selection.
     await clickOpen('dirOpenGasOcrBtn','dirGasOcrModal');
     await $('dirGasPaddleMode56').check();
     await $('dirGasOcrFileInput').setInputFiles(upload);
     await dp.waitForFunction(()=>!document.getElementById('dirGasPaddleJson56').disabled);
     const paddleGas={res:{parsing_res_list:[{block_label:'text',block_content:'محطة (روان)'},{block_label:'table',block_content:'<table><tr><td>اسم الوكيل</td><td>العنوان</td><td>الجوال</td><td>الكمية</td><td>الحالة</td></tr><tr><td>وكيل اختبار مستقل</td><td>موقع اختبار</td><td>٧٠٠٠٠٠٠٠٠</td><td>٠</td><td>موقف</td></tr><tr><td colspan="3">الإجمالي</td><td>٠</td><td></td></tr></table>'}]}};
     await $('dirGasPaddleJson56').setInputFiles({name:'paddle-gas.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(paddleGas))});
     await $('dirGasOcrBody').locator('[data-p2-gas-qty]').waitFor();
     assert.equal(await $('dirGasOcrBody').locator('[data-p2-gas-qty]').inputValue(),'0');
     assert.equal(await $('dirGasOcrBody').locator('[data-p2-gas-edit-phone]').inputValue(),'٧٠٠٠٠٠٠٠٠');
     assert.equal(await $('dirGasOcrBody').locator('[data-p2-gas-select]').isChecked(),false);
     assert.equal(await $('dirCommitGasOcrBtn').isDisabled(),true);
     await $('dirGasOcrBody').locator('[data-p2-gas-select]').check();
     assert.equal(await $('dirCommitGasOcrBtn').isEnabled(),true);
     assert.equal(generation().length,0);
     await $('dirCancelGasOcrBtn').click();
     await clickOpen('dirOpenGasOcrBtn','dirGasOcrModal');
     await $('dirGasPaddleMode56').uncheck();
     await $('dirCancelGasOcrBtn').click();

     await clickOpen('dirOpenGasOcrBtn','dirGasOcrModal');assert.equal(generation().length,0);await preparedGas(upload);await doneGas();assert.equal(generation().length,1,'selection automatically starts exactly one gas request');
     assert.equal(await $('dirGasOcrBody').locator('[data-p2-gas-select]:checked').count(),2);
     // At narrow phone widths every field is in the same scroll surface, with a wrapped full-name mirror.
     for(const dark of [false,true])for(const width of [320,360,390,540,768,1024,1440]){
       await dp.evaluate(d=>document.body.classList.toggle('dark-mode',d),dark);
       await dp.setViewportSize({width,height:844});
       const layout=await dp.evaluate(()=>{const wrap=document.querySelector('.moit-gas-review-list'),body=document.getElementById('dirGasOcrBody'),rect=wrap.getBoundingClientRect();return {width:rect.width,scroll:wrap.scrollWidth,client:wrap.clientWidth,fields:[...body.querySelectorAll('[data-p2-gas-agent],[data-p2-gas-qty],[data-p2-gas-status]')].every(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=rect.left-1&&r.right<=rect.right+1}),grid:getComputedStyle(body.querySelector('tr')).display};});
       assert.ok(layout.fields&&layout.scroll<=layout.client+1,'gas review fields fit '+width+'px: '+JSON.stringify(layout));
       assert.equal(layout.grid,width<=820?'grid':'table-row');
       await dp.locator('#dirGasOcrBody tr').first().scrollIntoViewIfNeeded();
       await dp.screenshot({path:path.join(out,name+'-v553-gas-'+width+'-'+(dark?'dark':'light')+'.png')});
     }
     await dp.evaluate(()=>document.body.classList.remove('dark-mode'));
     await dp.setViewportSize({width:390,height:844});
     const agentInput=dp.locator('[data-p2-gas-agent="1"]'),longName='وكيل اختبار ثاني اسم عربي طويل جداً للتحقق من وضوح الاسم الكامل في شاشة الهاتف';
     await agentInput.fill(longName);
     assert.equal(await dp.locator('[data-p2-gas-name-display="1"]').innerText(),longName);
     assert.ok(await dp.locator('[data-p2-gas-name-display="1"]').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
     await agentInput.fill('وكيل اختبار ثاني');await agentInput.blur();
     
     assert.equal(await dp.locator('dialog[open]').count(),0);assert.equal(await $('gasTbody').locator('.gas-qty').first().inputValue(),'22','not applied before approval');
     await dp.locator('[data-p2-gas-edit-phone="1"]').fill('770000001');await dp.locator('[data-p2-gas-edit-location="1"]').fill('عنوان اختبار');await dp.locator('[data-p2-gas-edit-notes="1"]').fill('مراجعة اختبار');
     await dp.locator('[data-p2-gas-qty="1"]').fill('80');assert.match(await $('dirGasOcrTotalPill').innerText(),/180/);await $('dirCommitGasOcrBtn').click();await $('dirGasOcrModal').waitFor({state:'hidden'});
     const gas=await dp.evaluate(()=>Array.from(document.querySelectorAll('#gasTbody tr')).map(r=>({name:r.querySelector('.gas-agent')?.value,qty:r.querySelector('.gas-qty')?.value})));
     assert.deepEqual(gas.filter(r=>r.name==='وكيل اختبار أول'),[{name:'وكيل اختبار أول',qty:'100'}]);assert.deepEqual(gas.filter(r=>r.name==='وكيل اختبار ثاني'),[{name:'وكيل اختبار ثاني',qty:'80'}]);
     assert.equal(await $('gasTbody').locator('tr').filter({has:dp.locator('.gas-agent')}).count()>0,true);
     const edited=await dp.evaluate(()=>{const tr=[...document.querySelectorAll('#gasTbody tr')].find(r=>r.querySelector('.gas-agent')?.value==='وكيل اختبار ثاني');return {phone:tr.querySelector('.gas-phone').value,loc:tr.querySelector('.gas-loc').value,notes:tr.querySelector('.gas-notes').value};});
     assert.deepEqual(edited,{phone:'770000001',loc:'عنوان اختبار',notes:'مراجعة اختبار'});
     // Real scanned PDF preparation and review: no writes until explicit approval; cancel preserves draft.
     await clickOpen('dirOpenGasOcrBtn','dirGasOcrModal');await preparedGas(pdfUpload);await doneGas();assert.equal(generation().length,2,'scanned PDF automatically starts one gas request');await $('dirCancelGasOcrBtn').click();assert.equal(await $('gasTbody').locator('.gas-qty').first().inputValue(),'100');
     await clickOpen('openDirPriceOcrBtn','dirPriceOcrModal');await preparedPrice(upload);await donePrice();assert.equal(generation().length,3,'selection automatically starts exactly one price request');
     const target=dp.locator('[data-price-id="'+item.id+'"]');assert.equal(await target.inputValue(),'12000','price unchanged before approval');

     for(const dark of [false,true])for(const width of [320,360,390,540,768,1024,1440]){
       await dp.setViewportSize({width,height:844});
       await dp.evaluate(d=>document.body.classList.toggle('dark-mode',d),dark);
       const layout=await dp.evaluate(()=>{const wrap=document.querySelector('.moit-price-review-list'),body=document.getElementById('dirPriceOcrTbody'),rect=wrap.getBoundingClientRect();return {scroll:wrap.scrollWidth,client:wrap.clientWidth,fields:[...body.querySelectorAll('[data-v54-ocr-price],[data-v54-ocr-check]')].every(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=rect.left-1&&r.right<=rect.right+1}),grid:getComputedStyle(body.querySelector('tr')).display,rtl:getComputedStyle(body.closest('table')).direction};});
       assert.ok(layout.fields&&layout.scroll<=layout.client+1,'price review fields fit '+width+'px: '+JSON.stringify(layout));
       assert.equal(layout.grid,width<=820?'grid':'table-row');assert.equal(layout.rtl,'rtl');
       assert.equal(await $('dirPriceOcrTbody').locator('[data-v54-ocr-price]').isEditable(),true);
       await dp.locator('#dirPriceOcrTbody tr').first().scrollIntoViewIfNeeded();
       await dp.screenshot({path:path.join(out,name+'-v553-price-'+width+'-'+(dark?'dark':'light')+'.png')});
     }
     await dp.evaluate(()=>document.body.classList.remove('dark-mode'));
     await dp.setViewportSize({width:390,height:844});
     assert.match(await $('dirPriceOcrGateReason').innerText(),/جاهزة للمراجعة/);
     await $('dirPriceOcrTbody').locator('[data-v54-ocr-price]').fill('39000');assert.equal(await $('dirPriceOcrTbody').locator('[data-v54-ocr-check]').isChecked(),true);
     await $('dirPriceOcrApplyBtn').click();await $('dirPriceOcrModal').waitFor({state:'hidden'});assert.equal(await target.inputValue(),'39000');
     await clickOpen('openDirPriceOcrBtn','dirPriceOcrModal');await preparedPrice(pdfUpload);await donePrice();assert.equal(generation().length,4,'scanned PDF automatically starts one price request');await $('dirPriceOcrCancelBtn').click();assert.equal(await target.inputValue(),'39000');
     // Explicit provider refusal: no auto re-generation, no approval, clear terminal state.
     responseMode='quota';await clickOpen('dirOpenGasOcrBtn','dirGasOcrModal');const before=generation().length;await preparedGas(upload);await dp.waitForFunction(()=>!document.getElementById('dirRunGasOcrBtn').disabled&&document.getElementById('dirGasOcrStatus').textContent.includes('QUOTA_DAILY'));
     assert.equal(generation().length,before+1);assert.equal(await $('dirCommitGasOcrBtn').isDisabled(),true);assert.equal(await $('gasTbody').locator('.gas-qty').first().inputValue(),'100');await $('dirCancelGasOcrBtn').click();
     assert.deepEqual(generation().map(x=>x.kind),['PUBLIC_GAS','PUBLIC_GAS','PUBLIC_PRICES','PUBLIC_PRICES','PUBLIC_GAS']);
     assert.equal(new Set(generation().map(x=>x.request)).size,5);assert.ok(generation().every(x=>x.job&&x.page));
     assert.deepEqual(wire.filter(x=>x.action==='ai_cancel_v547').map(x=>x.request),[],'definitive quota refusal requires neither cancellation nor regeneration');assert.equal(wire.filter(x=>x.action==='ai_status_v547').length,0,'no status polling for a definite reply');
     // Real multi-page scanned PDF, verified native capability, partial reply, then enhanced singleton recovery.
     const grid=new (require('pngjs').PNG)({width:600,height:800});grid.data.fill(255);
     for(let y=70;y<=730;y+=55)for(let dy=0;dy<6;dy++)for(let x=20;x<580;x++){const k=((y+dy)*600+x)*4;grid.data[k]=grid.data[k+1]=grid.data[k+2]=0;}
     const gridBytes=require('pngjs').PNG.sync.write(grid),nativeDoc=await PDFDocument.create(),gridImg=await nativeDoc.embedPng(gridBytes);
     for(let i=0;i<2;i++){const np=nativeDoc.addPage([600,800]);np.drawImage(gridImg,{x:0,y:0,width:600,height:800});}
     nativeFixture=Buffer.from(await nativeDoc.save());assert.ok(nativeFixture.length<60000);
     responseMode='native';await dp.evaluate(()=>ai547Clients.clear());
     const nativeBefore=generation().length;await clickOpen('openDirPriceOcrBtn','dirPriceOcrModal');
     await preparedPrice({name:'public-native-fixture.pdf',mimeType:'application/pdf',buffer:nativeFixture});
     await dp.waitForFunction(()=>!document.getElementById('dirPriceOcrRunBtn').disabled&&document.getElementById('dirPriceOcrStatus').textContent.includes('نتيجة جزئية'),null,{timeout:30000});
     assert.equal(generation().length,nativeBefore+1);assert.equal(generation().at(-1).batchKind,'native-pdf');assert.equal(await $('dirPriceOcrApplyBtn').isDisabled(),true);assert.equal(await target.inputValue(),'39000');
     await $('dirPriceOcrRunBtn').click();await donePrice();
     assert.equal(generation().length,nativeBefore+2);assert.equal(generation().at(-1).page,'page-2');assert.equal(generation().at(-1).batchKind,undefined);
     assert.equal(await target.inputValue(),'39000');await dp.screenshot({path:path.join(out,name+'-v553-native-recovery.png')});
     await $('dirPriceOcrCancelBtn').click();assert.equal(await target.inputValue(),'39000');
     console.log(name+' real two-page native PDF and enhanced singleton recovery: PASS (intercepted GAS only)');
     assert.deepEqual(dialogMessages,[]);assert.deepEqual(errors,[]);
     console.log(name+' real transport gas/price image/PDF upload/edit/approve/quota: PASS (intercepted GAS only, zero provider calls)');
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
