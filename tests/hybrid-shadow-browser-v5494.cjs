'use strict';
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {PDFDocument,StandardFonts}=require('pdf-lib'),{chromium,firefox}=require('playwright');
async function main(){
 const script=fs.readFileSync('ai-client-v54.7.js'),pdfjs=fs.readFileSync(require.resolve('pdfjs-dist/build/pdf.min.js')),worker=fs.readFileSync(require.resolve('pdfjs-dist/build/pdf.worker.min.js'));
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
 for(let i=1;i<=2;i++){const p=pdf.addPage([500,500]);p.drawText('Unknown template '+i,{x:60,y:430,size:12,font});p.drawText('14500',{x:60,y:390,size:12,font});}
 const bytes=Buffer.from(await pdf.save());
 const html=Buffer.from('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><input id="directorateSelect" value="المعلا"><input id="visitDateInput" value="2026-12-03"><div id="dirFullReportModal"><input id="dirFullReportFile" type="file" multiple><button id="dirFullReportRun">Run</button><button id="dirFullReportApply" disabled>Apply</button></div><script src="/pdf.min.js"></script><script>pdfjsLib.GlobalWorkerOptions.workerSrc="/pdf.worker.min.js";window.getFull81PriceCatalog=()=>[{id:"o11",name:"زيت ماليزي",unit:"20 لتر"}]</script><script src="/ai-client-v54.7.js"></script></html>');
 const files={'/':html,'/pdf.min.js':pdfjs,'/pdf.worker.min.js':worker,'/ai-client-v54.7.js':script};
 const server=http.createServer((req,res)=>{const b=files[req.url];if(req.method!=='GET'||!b){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':req.url==='/'?'text/html; charset=utf-8':'application/javascript'});res.end(b);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let checks=0,posts=0,foreign=0;const results=[],ok=(v,m)=>{assert.ok(v,m);checks++};
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();
  try{
   const context=await browser.newContext();await context.route('**/*',route=>{const q=route.request(),u=new URL(q.url());if(q.method()!=='GET'){posts++;return route.abort();}if(u.origin!==origin&&u.protocol!=='blob:'){foreign++;return route.abort();}return route.continue();});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(origin);ok(await page.locator('#moitV5494ShadowRun').count()===0,name+' default off');
   await page.addInitScript(()=>{window.__MOIT_V5494_LAB__=true;});await page.reload();
   ok(await page.locator('#moitV5494ShadowRun').count()===1,name+' explicit local flag');
   await page.locator('#dirFullReportFile').setInputFiles({name:'synthetic-two-page.pdf',mimeType:'application/pdf',buffer:bytes});
   await page.locator('#moitV5494ShadowRun').click();
   await page.waitForFunction(()=>document.getElementById('moitV5494ShadowPanel').textContent.includes('تمت مراجعة 2 صفحة'),{},{timeout:30000});
   const text=await page.locator('#moitV5494ShadowPanel').innerText();ok(text.includes('0 مرشحاً')&&text.includes('لا توجد نتائج معتمدة للدمج'),name+' unsupported actual PDF not guessed');
   ok(await page.locator('#dirFullReportApply').isDisabled(),name+' no apply');
   await page.locator('#moitV5494ShadowRun').click();
   await page.waitForFunction(()=>document.getElementById('moitV5494ShadowPanel').textContent.includes('الذاكرة المؤقتة لهذه النافذة: 2'),{},{timeout:30000});
   ok(await page.locator('#dirFullReportApply').isDisabled(),name+' cached raw reads still not applyable');
   const v=await page.evaluate(()=>{
    const E=window.MoitVerified5494,items=[],rows=[['مديرية: المعلا'],['التاريخ: 2026-12-03'],['الصنف','العبوة','السعر السابق','السعر الحالي'],['زيت ماليزي','20 لتر','33000','35000']];
    rows.forEach((r,i)=>r.forEach((s,j)=>items.push({str:s,height:12,transform:[12,0,0,12,400-j*100,450-i*24]})));
    const textRows=E.nativeRows(items,{transform:[1,0,0,-1,0,500]});
    const p={fromPdf:true,fileHash:'a'.repeat(64),pageNum:1,textRows,hasRaster:false,rotated:false},scope={dir:'المعلا',date:'2026-12-03'};
    const out=E.analyzeDocument([p,p],getFull81PriceCatalog(),scope);
    return {value:out.pages[0].candidates[0]?.value,grade:out.pages[0].candidates[0]?.verificationState,duplicate:out.pages[1].state,pageCount:out.pageCount,bulk:out.bulkAllowed};
   });
   ok(v.value===35000&&v.grade==='B'&&v.duplicate==='DUPLICATE'&&v.pageCount===2&&!v.bulk,name+' actual browser candidate from synthetic native text geometry');
   await page.locator('#visitDateInput').fill('2026-12-04');await page.locator('#visitDateInput').dispatchEvent('change');
   ok(await page.locator('#moitV5494ShadowPanel').isHidden(),name+' scope change clears preview');
   ok(errors.length===0,name+' no JS errors: '+errors.join(';'));results.push({browser:name,actualPdfPages:2,syntheticGeometryCandidate:v.value,certifiedFields:0});
   await context.close();
  }finally{await browser.close();}
 }
 ok(posts===0&&foreign===0,'no POST or external requests');console.log(JSON.stringify({checks,realProviderCalls:0,results,scope:'real browser + generated PDF with unknown template; no field accuracy benchmark'}));
 }finally{server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
