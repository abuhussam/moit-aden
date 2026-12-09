// v54.5 deterministic acceptance; no live API requests.
const fs=require('node:fs'),path=require('node:path');
async function acceptance(html,ops){
 const checks=[],ok=(v,k)=>{if(!v)throw Error("FAIL: "+k);checks.push(k)};
 const segment=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a+start.length);if(a<0||b<0)throw Error("missing segment "+start);return html.slice(a,b)};
 const adaptive=new Function(segment("    const MoitAdaptive55=(()=>{","    // END V55_ADAPTIVE_RETRY")+";return MoitAdaptive55")();
 const reply=(code,extra={})=>({status:"error",schedulerVersion:"v54.2-p1",aiRequestId:"req",aiJobId:"job",aiPageId:"page",code,...extra});
 const delay=(c,extra)=>adaptive.responseDelay(reply(c,extra),c,"req","job","page");
 for(const [code,extra,expected,label] of [
 ["RATE_LIMIT",{retrySafe:true},65000,"confirmed temporary rate limit"],["AI_RPM_LIMIT",{},65000,"minute limit"],["AI_TPM_LIMIT",{retryAfterMs:90000},90000,"honor longer delay"],
 ["RATE_LIMIT",{},null,"ambiguous rate limit"],["QUOTA_DAILY",{retrySafe:true},null,"daily quota"],["AI_RPD_LIMIT",{retrySafe:true},null,"daily requests"],["QUOTA_EXCEEDED",{retrySafe:true},null,"unknown quota"],
 ["INCOMPLETE_RESPONSE",{},5000,"terminal incomplete response"],["INCOMPLETE_RESPONSE",{retrySafe:false},null,"unsafe response"],["RATE_LIMIT",{retrySafe:true,retryAfterMs:121000},null,"never shorten long cooldown"],
 ["AI_QUEUE_BUSY",{retrySafe:true,retryAfterMs:1000},15000,"safe admission retry"],["RATE_LIMIT",{retrySafe:true,aiRequestId:"bad"},null,"wrong request"],["RATE_LIMIT",{retrySafe:true,aiJobId:"bad"},null,"wrong job"],["RATE_LIMIT",{retrySafe:true,aiPageId:"bad"},null,"wrong page"],["RATE_LIMIT",{retrySafe:true,status:"success"},null,"nonterminal status"]])ok(delay(code,extra)===expected,label);
 for(const c of ["OCR_TIMEOUT","NETWORK_OR_RESPONSE_ERROR","INVALID_RESPONSE","REQUEST_MISMATCH","AI_IN_PROGRESS","NO_HEALTHY_KEY","AUTH_ERROR"])ok(delay(c,{retrySafe:true})===null,"never retry "+c);
 const wp=(id,code,ms)=>({id,state:"waiting",code,autoRetryMs:ms});
 let plan=adaptive.plan([wp("p1","INCOMPLETE_RESPONSE",5000),wp("p2","AI_RPM_LIMIT",65000),{id:"done",state:"done"}]);
 ok(plan.delay===65000&&plan.ids.size===2&&!plan.ids.has("done"),"eligible pages only");
 ok(adaptive.plan([wp("p1","INCOMPLETE_RESPONSE",5000),wp("p2","QUOTA_DAILY",null)])===null,"daily failure veto");
 ok(adaptive.plan([wp("p1","INCOMPLETE_RESPONSE",5000),wp("p2","RATE_LIMIT",null)])===null,"ambiguous limit veto");
 let now=0,ticks=0;ok(await adaptive.wait({ids:new Set(["p1"]),delay:5000},()=>true,()=>ticks++,async ms=>{now+=ms},()=>now)&&now===5000&&ticks===5,"bounded countdown");
 now=0;ok(!await adaptive.wait({ids:new Set(["p1"]),delay:5000},()=>now<2000,()=>{},async ms=>{now+=ms},()=>now)&&now===2000,"cancel countdown");
 let waits=[],clock=0,cancelOnWait=false,live=true;
 const fastAdaptive={...adaptive,wait:async(p,current,notify)=>{waits.push(p.delay);if(cancelOnWait){live=false;return false;}return adaptive.wait(p,current,notify,async ms=>{clock+=ms},()=>clock)}};
 const err=(code,ms)=>Object.assign(Error(code),{code,...(ms==null?{}:{autoRetryMs:ms})});
 const E=new Function("MoitAdaptive55","moitUUID","moitOcrError542",segment("    function parseNumStrict(","    function parseNum(val)")+"\n"+segment("    const OcrP2 = (() => {","    function promptPage542")+";return OcrP2")(fastAdaptive,()=>"mock-id",err);
 const page=i=>({fromPdf:false,pageNum:i,base64:"AA",extractedText:"",mime:"image/jpeg"});
 const cat=[{id:"f1",name:"قمح",unit:"50 كجم"}],price={items:[{id:"f1",price:37000,conf:"high",note:"",sourceName:"قمح",sourceUnit:"50 كجم"}],fx:{}};
 const create=(mode="prices")=>{const j=E.create([page(1),page(2),page(3)],JSON.stringify(["url","dir","session","date"]),mode);j.workerLimit=1;return j};
 let job=create(),calls=[];
 await E.run(job,{catalog:cat,current:()=>live,cloud:()=>true,send:async p=>{calls.push(p.id);if(p.id==="page-2"&&calls.filter(x=>x===p.id).length===1)throw err("AI_RPM_LIMIT",65000);return price}});
 ok(calls.join(",")==="page-1,page-2,page-2,page-3"&&job.pages.every(p=>p.state==="done"),"real OCR engine resumes unfinished pages only");
 ok(waits.length===1&&waits[0]===65000&&job.workerLimit===1,"one cooldown; conservative workers");E.setCapacity(job,5);ok(job.workerLimit===1,"throttled job cannot be raised by capacity callback");
 job=create();calls=[];waits=[];await E.run(job,{catalog:cat,current:()=>true,cloud:()=>true,send:async p=>{calls.push(p.id);throw err("AI_RPM_LIMIT",65000)}});ok(waits.length===1&&calls.length===2&&job.pages.every(p=>p.state==="waiting"),"persistent limit stops after one retry wave");
 job=create();calls=[];waits=[];await E.run(job,{catalog:cat,current:()=>true,cloud:()=>true,send:async p=>{calls.push(p.id);throw err("QUOTA_DAILY")}});ok(calls.length===1&&!waits.length&&job.pages.every(p=>p.state==="waiting"),"daily limit halts new requests");
 job=create();calls=[];waits=[];await E.run(job,{catalog:cat,current:()=>true,cloud:()=>true,send:async p=>{calls.push(p.id);if(p.id==="page-1")throw err("OCR_TIMEOUT");return price}});ok(calls.filter(x=>x==="page-1").length===1&&!waits.length,"timeout never replayed");
 job=create();calls=[];waits=[];await E.run(job,{catalog:cat,current:()=>true,cloud:()=>false,send:async p=>{calls.push(p.id);return price}});ok(!calls.length&&!waits.length,"permission gate remains closed");
 job=create();calls=[];waits=[];cancelOnWait=true;live=true;let cancelled=false;try{await E.run(job,{catalog:cat,current:()=>live,cloud:()=>true,send:async p=>{calls.push(p.id);throw err("AI_RPM_LIMIT",65000)}})}catch(e){cancelled=e.code==="CANCELLED"}ok(cancelled&&calls.length===1,"scope cancellation during cooldown");cancelOnWait=false;live=true;
 const receiptSrc=html.split("\n").find(l=>l.startsWith("function moitReceiptOK("));
 const evidenceSrc=segment("      function districtPdfOriginalOrientationSafe(","      async function captureDistrictPdfPage(");
 const projectionSrc=segment("      // Read-only report projection:","      function buildFourA4PagesArray(");
 const pdfSrc=evidenceSrc+"\n"+segment("      // BEGIN V55_COMMITTED_PDF","      // Print button & Official A4 Print Preview Modal");
 const {districtPdfOriginalOrientationSafe:orientation,districtPdfIndependentEvidence:independent,districtPdfGasRows:gasRows,districtPdfEvidenceSize:size}=new Function("MoitClosure","MoitAnalytics",segment("    function parseNumStrict(","    function parseNum(val)")+"\n"+evidenceSrc+"\n"+projectionSrc+"\nreturn {districtPdfOriginalOrientationSafe,districtPdfIndependentEvidence,districtPdfGasRows,districtPdfEvidenceSize}")(require('../closure-v54.js'),require('../analytics-v54.js'));
 const blank={agent:'',loc:'',phone:'',qty:'',status:'صرف طبيعي',notes:''};
 ok(gasRows([blank]).length===0,"report-only blank gas row excluded");
 for(const fields of [{agent:'وكيل',qty:0},{phone:'0770000000'},{notes:'جزئي'},{status:'موقف'},{qty:50}])ok(gasRows([{...blank,...fields}]).length===1,"partial or explicit gas field preserved: "+Object.keys(fields)[0]);
 for(const fields of [{qty:0},{qty:'٠'},{recordId:'actual'}])ok(gasRows([{...blank,...fields}]).length===0,"anonymous default or technical metadata excluded: "+Object.keys(fields)[0]);
 for(const [w,h] of [[1200,1800],[1800,1200],[100,100],[1,10000],[10000,1]]){const x=size(w,h);ok(x.width<=724.00001&&x.height<=620.00001&&Math.abs((x.width/x.height)/(w/h)-1)<1e-10,"evidence aspect ratio "+w+"x"+h)}
 let invalidSize=false;try{size(0,5)}catch(_){invalidSize=true}ok(invalidSize,"invalid evidence dimensions rejected");
 const encoded=(bytes,kind='jpeg')=>'data:image/'+kind+';base64,'+Buffer.from(bytes).toString('base64');
 const jpeg=o=>encoded([255,216,255,225,0,34,69,120,105,102,0,0,73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,o,0,0,0,0,0,0,0,255,218]);
 ok(orientation(encoded([255,216,255,218]),'JPEG'),"plain JPEG eligible");
 ok(orientation(jpeg(1),'JPEG'),"EXIF identity orientation eligible");
 for(let o=2;o<=8;o++)ok(!orientation(jpeg(o),'JPEG'),"EXIF orientation "+o+" keeps browser raster");
 ok(!orientation(encoded([255,216,255,225,0,3,0,255,218]),'JPEG'),"ambiguous APP1 not directly embedded");
 ok(!orientation(encoded([255,216,255,225,0,99,0,255,218]),'JPEG'),"truncated metadata not directly embedded");
 ok(!orientation(encoded([0,0]),'JPEG'),"invalid JPEG signature not directly embedded");
 const png=exif=>encoded(Buffer.from('\x89PNG\r\n\x1a\n'+(exif?'\x00\x00\x00\x00eXIf\x00\x00\x00\x00':'')+'\x00\x00\x00\x00IEND\x00\x00\x00\x00','latin1'),'png');
 ok(orientation(png(false),'PNG'),"plain PNG orientation eligible");
 ok(!orientation(png(true),'PNG'),"PNG orientation metadata keeps browser raster");
 ok(!orientation('data:image/png;base64,AA==','PNG'),"invalid PNG not directly embedded");
 const fixtureSrc=jpeg(1),img={naturalWidth:100,naturalHeight:200,getAttribute:()=>fixtureSrc,closest:()=>({classList:['pdf-evidence-card','pdf-evidence-ref-0-0']}),getBoundingClientRect:()=>({left:20,top:30,width:100,height:200})};
 const paper={getBoundingClientRect:()=>({left:0,top:0,width:794,height:1122}),querySelectorAll:()=>[img]};
 const planned=independent(paper,{getImageProperties:()=>({width:100,height:200})});
 ok(planned.length===1&&planned[0].src===fixtureSrc&&planned[0].ref==='pdf-evidence-ref-0-0'&&Math.abs(planned[0].w/planned[0].h-0.5)<1e-10,"independent source and physical ratio preserved");
 ok(independent(paper,{getImageProperties:()=>({width:200,height:100})}).length===0,"orientation dimensions mismatch retains raster");
 ok(independent(paper,{}).length===0,"legacy PDF constructor falls back safely");
 const payload={action:"report_upsert",operationId:"op-1",baseRevision:3,directorate:"صيرة (كريتر)",visitDate:"2026-12-01",usdSell:1582,usdBuy:null,sarSell:413,sarBuy:410,gasTotal:null,violationsTotal:2,actionsTotal:1,violatingFirms:1,firmsCovered:8,prices:{f1:37000,f2:0},gasRows:[],logRows:[{firm:"متجر",type:"مخالفة",photos:["data:image/jpeg;base64,AA=="]}],extraData:{violations:{v1:"2"},actions:{a1:"1"},seizRows:[{item:"زيت",qty:"1"}],poultryStatus:{x:"متوفر"}}};
 const receipt={status:"success",state:"COMMITTED",operationId:"op-1",directorate:payload.directorate,visitDate:payload.visitDate,reportId:"report-id",revision:4,payloadHash:"a".repeat(64),auditLogged:true,evidenceFailedCount:0};
 function harness({noEngine=false,failRender=false,failSave=false,failMount=false,fallback=false}={}){
   let dir="rtl",mounted=[],saved=[],renders=[],pages=0,fail=failRender,mountFail=failMount,saveFail=failSave;
   const root={getAttribute:()=>dir,setAttribute:(_,v)=>{dir=v}};
   const body={appendChild:n=>{if(mountFail)throw Error("mount");mounted.push(n);n.parentNode=body},removeChild:n=>{mounted=mounted.filter(x=>x!==n);n.parentNode=null}};
   const doc={documentElement:root,body,getElementById:id=>id==="directorateSelect"?{value:"مديرية مختلفة"}:id==="visitDateInput"?{value:"2099-01-01"}:null,createElement:()=>({style:{},setAttribute(){},click(){if(saveFail)throw Error("save");saved.push(this.download)},remove(){this.parentNode?.removeChild(this)},get firstElementChild(){return {html:this.innerHTML}}})};
   class PDF{constructor(){pages++;this.n=1;this.internal={pageSize:{getWidth:()=>210,getHeight:()=>297}}}addPage(){pages++;this.n++}addImage(){}getNumberOfPages(){return this.n}output(){const x=new Uint8Array(120);x.set([37,80,68,70,45]);return x.buffer}async save(name){if(saveFail)throw Error("save");saved.push(name)}}
   const win={addEventListener(){},...(noEngine||fallback?{}:{jspdf:{jsPDF:PDF}})};
   const canvas=async el=>{renders.push(el.html);if(fail)throw Error("render");return {width:1588,height:2244,toDataURL:()=>"data:image/jpeg;base64,AA=="}};
   const hp=fallback?()=>({set(){return this},from(c,kind){if(kind!=="canvas")throw Error("unsafe fallback");return this},toPdf(){return this},async get(key){if(key!=="pdf")throw Error("wrong key");return new PDF()}}):undefined;
   const createFrame=()=>{if(mountFail)throw Error("mount");const host={children:[],replaceChildren(...v){this.children=v}};mounted.push(host);return {host,dispose(){mounted=mounted.filter(x=>x!==host)}}};
   const builder=(snapshot,host)=>{renders.push({snapshot});const v=["page 1","page 2","evidence"];host.replaceChildren(...v.map(html=>({html})));return v};
   const api=new Function("window","document","MoitClosure","MoitAnalytics","html2canvas","html2pdf","getLocalTodayIso","showToast","buildMeasuredDistrictPages","createDistrictPdfFrame","captureDistrictPdfPage",receiptSrc+"\n"+pdfSrc+"\nreturn {committedPdfSnapshot,downloadCommittedPdf,exportA4PdfFile};")(win,doc,{safeReportHtml:x=>x},require("../analytics-v54.js"),noEngine?undefined:canvas,hp,()=>"fallback",()=>{},builder,createFrame,canvas);
   return {api,dir:()=>dir,mounted:()=>mounted.length,saved,renders,pages:()=>pages,repair:()=>{fail=false;saveFail=false;mountFail=false}};
 }
 let h=harness(),snap=h.api.committedPdfSnapshot(receipt,payload);
 ok(snap.state.directorate===payload.directorate&&snap.state.visitDate===payload.visitDate&&snap.state.prices.f1==="37000","PDF uses committed scope and values");
 ok(snap.state.prices.f2==="0"&&snap.state.usdBuy===""&&snap.totals.gasTotal==="غير مرصود","preserve zero and missing");
 ok(snap.state.logRows[0].photos[0]===payload.logRows[0].photos[0]&&snap.state.seizRows[0].item==="زيت","evidence and seizure data retained");
 snap.state.logRows[0].firm="modified";ok(payload.logRows[0].firm==="متجر","snapshot isolated");
 for(const x of [{state:"PARTIAL_COMMIT"},{auditLogged:false},{evidenceFailedCount:1},{revision:99},{operationId:"wrong"},{payloadHash:"bad"},{directorate:"other"},{visitDate:"wrong"}])ok(h.api.committedPdfSnapshot({...receipt,...x},payload)===null,"reject receipt "+Object.keys(x)[0]);
 ok(await h.api.downloadCommittedPdf({...receipt,state:"PARTIAL_COMMIT"},payload)==="unverified"&&!h.saved.length,"no download for unverified send");
 ok(await h.api.downloadCommittedPdf(receipt,payload)==="download_requested"&&h.saved.length===1&&h.pages()===3,"all pages render once after commit");
 ok(h.saved[0].includes("صيرة_كريتر_2026-12-01.pdf")&&!h.saved[0].includes("2099"),"filename derives from committed report");
 ok(h.dir()==="rtl"&&h.mounted()===0,"restore RTL and cleanup");
 ok(await h.api.downloadCommittedPdf(receipt,payload)==="already_requested"&&h.saved.length===1,"same-operation download deduplication");
 for(const option of ["failRender","failSave","failMount"]){h=harness({[option]:true});ok(await h.api.downloadCommittedPdf(receipt,payload)==="failed"&&!h.saved.length&&h.dir()==="rtl"&&h.mounted()===0,option+" leaves committed report intact");h.repair();ok(await h.api.downloadCommittedPdf(receipt,payload)==="download_requested"&&h.saved.length===1,option+" releases lock; local retry succeeds")}
 h=harness({noEngine:true});ok(await h.api.downloadCommittedPdf(receipt,payload)==="failed"&&!h.saved.length,"missing engine not false success");
 h=harness({fallback:true});ok(await h.api.downloadCommittedPdf(receipt,payload)==="download_requested"&&h.saved.length===1,"validated raster-only html2pdf fallback");
 h=harness();const concurrent=await Promise.all([h.api.downloadCommittedPdf(receipt,payload),h.api.downloadCommittedPdf(receipt,payload)]);ok(concurrent.includes("download_requested")&&h.saved.length===1,"concurrent PDF deduplication");
 const archiveSrc=segment("      function archivedDistrictPdfSnapshot(","      // END V5472_PAGINATION");
 const archive=new Function("MoitClosure","MoitAnalytics",archiveSrc+"\nreturn archivedDistrictPdfSnapshot")({safeImageSrc:x=>typeof x==="string"&&x.startsWith("data:image/")?x:""},require("../analytics-v54.js"));
 const record={directorate:"المعلا",visitDate:"2026-11-29",reportId:"r1",revision:2,gasTotal:0,violTotal:null,actTotal:0,prices:'{"f1":0,"f2":null}',gasRows:'[{"agent":"A","qty":0}]',extraDataJson:'{"violations":{"v1":0},"actions":{},"seizRows":[{"qty":0}]}'};
 const ev=[{directorate:record.directorate,visitDate:record.visitDate,reportId:"r1",reportRevision:2,firm:"valid",photo1:"https://drive.google.com/file/d/fixture/view"},{directorate:record.directorate,visitDate:record.visitDate,reportId:"r1",reportRevision:1,firm:"old"},{directorate:"different",visitDate:record.visitDate,firm:"wrong"}];
 const old=archive(record,ev);
 ok(old.archive&&old.state.visitDate===record.visitDate&&old.state.prices.f1==="0"&&old.state.prices.f2==="","archive preserves scope/zero/missing");
 ok(old.state.logRows.length===1&&old.state.logRows[0].firm==="valid"&&old.state.logRows[0].photos.length===0&&old.state.archiveNotice.includes("Google Drive"),"archive matches evidence scope and discloses inaccessible image bytes");
 ok(old.totals.gasTotal==="0"&&old.totals.violTotal==="غير مرصود"&&old.totals.actTotal==="0"&&old.state.seizRows[0].qty===0,"archive preserves saved totals and zero quantities");
 ok(archive({...record,extraDataJson:"{}"},[]).state.archiveNotice.includes("غير متاحة"),"legacy archive disclosure");
 for(const invalid of [{prices:"bad json"},{extraDataJson:"[]"},{gasRows:"{}"},{visitDate:"invalid"}]){let rejected=false;try{archive({...record,...invalid},ev)}catch(_){rejected=true}ok(rejected,"reject malformed historical "+Object.keys(invalid)[0])}
 old.state.gasRows[0].qty=999;ok(JSON.parse(record.gasRows)[0].qty===0,"archive snapshot independent of source");
 // Reproduce the production lexical boundary, not flattened functions.
 const bridgeSrc=segment("      // BEGIN V5473_HISTORY_BRIDGE","      // END V5473_HISTORY_BRIDGE");
 const historySrc=segment("        wrap.querySelectorAll('[data-pdf-cloud-idx]').forEach(btn=>{","        wrap.querySelectorAll('[data-fill-cloud-idx]')");
 const bridgeHarness=new Function("document","moitDirSession","showToast","archivedDistrictPdfSnapshot", "let districtHistoryPdfExport=null;let calls=[];let busy=false; (function initApp(){let pdfExportInFlight=false;const exportA4PdfFile=async(btn,snapshot)=>{calls.push({btn,snapshot});return true}; busy=v=>{pdfExportInFlight=v};"+bridgeSrc+"})(); return {run:(...args)=>districtHistoryPdfExport(...args),calls,setBusy:v=>busy(v)};");
 let scopeDir=record.directorate,scopeToken="token",messages=[];
 const bridge=bridgeHarness({getElementById:()=>({value:scopeDir})},()=>scopeToken,m=>messages.push(m),archive);
 const scope={directorate:record.directorate,token:"token"},button={disabled:false};
 ok(await bridge.run(button,record,ev,scope)===true&&bridge.calls.length===1&&bridge.calls[0].snapshot.archive,"history bridge invokes private exporter across lexical boundary");
 scopeToken="expired";ok(await bridge.run(button,record,ev,scope)===false&&bridge.calls.length===1&&messages.at(-1).includes("الجلسة"),"history bridge rejects stale session");
 scopeToken="token";scopeDir="different";ok(await bridge.run(button,record,ev,scope)===false&&bridge.calls.length===1,"history bridge rejects different district");
 scopeDir=record.directorate;bridge.setBusy(true);ok(await bridge.run(button,record,ev,scope)===false&&bridge.calls.length===1,"history bridge honors shared private PDF lock");
 bridge.setBusy(false);ok(await bridge.run(button,{...record,prices:"bad json"},ev,scope)===false&&bridge.calls.length===1,"history bridge rejects malformed saved record");
 ok(historySrc.includes("await districtHistoryPdfExport(")&&!["pdfExportInFlight","archivedDistrictPdfSnapshot","exportA4PdfFile"].some(x=>historySrc.includes(x)),"history event handler does not access private PDF symbols");
 const direct=segment("      document.getElementById('sendToGsBtn').addEventListener('click', async () => {","      // EXCEL (.XLSX) EXPORT");
 ok(direct.indexOf("if (!moitReceiptOK(jr,payload))")>=0&&direct.indexOf("if (!moitReceiptOK(jr,payload))")<direct.indexOf("await downloadCommittedPdf(jr,pdfPayload)"),"direct PDF behind verified receipt");
 ok(direct.includes("if(verifiedReceipt)")&&direct.indexOf("if(verifiedReceipt)")<direct.indexOf("recordOutboxFailure(payload.operationId"),"post-commit local failure not upload failure");
 const outbox=segment("    async function processOfflineOutbox(","        const attempted=new Set");
 ok(outbox.indexOf("moitReceiptOK(resJson,outboxPayload)")>=0&&outbox.indexOf("moitReceiptOK(resJson,outboxPayload)")<outbox.indexOf("window.moitDownloadCommittedPdf?.(resJson,outboxPayload)"),"outbox uses exact committed payload");
 ok(!html.includes("savePdfBtn")&&html.includes('id="downloadPdfFromPrintModalBtn"')&&html.includes('id="retryCommittedPdfBtn"'),"standalone PDF removed; print/recovery retained");
 ok(html.includes("analysisDate===(document.getElementById('visitDateInput')?.value||'')"),"date-bound OCR scope");
 ok(html.includes("firmMismatch")&&ops.includes("نسبة النجاح من الطلبات المكتملة")&&ops.includes("الحصة الفعلية المتبقية لدى Google"),"reconciliation and health metrics");
 for(const h of [html,ops])for(const m of h.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);ok(true,"all inline scripts compile");
 return {passed:checks.length,checks};
}
const root=path.join(__dirname,'..');acceptance(fs.readFileSync(path.join(root,'index.html'),'utf8'),fs.readFileSync(path.join(root,'ops.html'),'utf8')).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
